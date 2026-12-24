import { Account, Application, BoxMap, bytes, Bytes, clone, Global, GlobalState, itxn, loggedAssert, op, uint64 } from '@algorandfoundation/algorand-typescript'
import { abiCall, abimethod, Contract, decodeArc4 } from '@algorandfoundation/algorand-typescript/arc4'
import { btoi } from '@algorandfoundation/algorand-typescript/op'
import { NFDGlobalStateKeysName } from '../../../utils/constants/nfd'
import { getControlledSpendingAccount, rekeyAddress } from "@akita-protocol/plugin/functions"
import { NFDGlobalStateKeyExpirationTime, NFDGlobalStateKeyOwner, NFDGlobalStateKeyParentAppId, NFDGlobalStateKeySaleAmountKey, NFDPluginAutoRenewMbr, NFDPluginAutoRenewWindow, NFDPluginBoxPrefixAutoRenewals, NFDPluginGlobalStateKeyRegistry, NFDPluginMaxForeignLinkMbr, NFDStandardPriceStart, NFDStandardPriceYear } from './constants'
import { errCannotAutoRenew, errNotAnNfd, errNotEnrolled, errNotNfdOwner, errNoSaleAmount, errOpenGrant, errPriceAboveMax, errPriceBelowLeast } from './errors'
import { AutoRenewal, AutoRenewalKey } from './types'
import { AbstractAccountGlobalStateKeysCurrentPlugin } from '../../account/constants'
import { PluginKey } from '../../account/types'
import { grantInfo } from '../../../utils/base-contracts/grant-policy'
import { errGrantContext } from '../../../utils/errors'

// CONTRACT IMPORTS
import type { NFD } from '../../../utils/types/nfd'
import type { NFDRegistry } from '../../../utils/types/nfd-registry'

export class NFDPlugin extends Contract {

  // GLOBAL STATE ---------------------------------------------------------------------------------

  registry = GlobalState<Application>({ key: NFDPluginGlobalStateKeyRegistry })

  // BOXES ----------------------------------------------------------------------------------------

  /**
   * The NFDs a wallet's owner chose to auto-renew, each with the yearly price they accepted, in US
   * cents. Holding an NFD does not show that the wallet wanted it: a root owner can mint a segment
   * straight into any account and then set what its renewal costs. So `autoRenew` runs only on an NFD
   * listed here, and never pays more than `renewalLimit`, whatever bound its caller passes.
   */
  autoRenewals = BoxMap<AutoRenewalKey, AutoRenewal>({ keyPrefix: NFDPluginBoxPrefixAutoRenewals })

  // PRIVATE METHODS ------------------------------------------------------------------------------

  private isNFD(NFDApp: Application): boolean {
    const nfdNameBytes = op.AppGlobal.getExBytes(NFDApp, Bytes(NFDGlobalStateKeysName))[0]

    return abiCall<typeof NFDRegistry.prototype.isValidNfdAppId>({
      appId: this.registry.value,
      args: [String(nfdNameBytes), NFDApp.id]
    }).returnValue
  }

  /**
   * The NFD registry refuses any call that carries a RekeyTo, so a registry call cannot hand the account
   * back itself: a payment of nothing from the account to itself does (audit 12, EXT-06).
   */
  private handBack(sender: Account, rekeyBack: boolean, wallet: Application): void {
    if (rekeyBack) {
      itxn.payment({ sender, receiver: sender, amount: 0, rekeyTo: rekeyAddress(true, wallet) }).submit()
    }
  }

  private assertOwnedBy(appId: Application, sender: Account): void {
    const [ownerBytes, ownerExists] = op.AppGlobal.getExBytes(appId.id, Bytes(NFDGlobalStateKeyOwner))
    loggedAssert(ownerExists && ownerBytes.length === 32, errNotNfdOwner)
    loggedAssert(Account(ownerBytes) === sender, errNotNfdOwner)
  }

  /**
   * The grant this call runs under, read from the wallet's `current_plugin`. The wallet checks that
   * every call in its window is to this plugin with the wallet's ID first, so the key is the window's.
   */
  private runningGrant(wallet: Application): PluginKey {
    const [value, exists] = op.AppGlobal.getExBytes(wallet, Bytes(AbstractAccountGlobalStateKeysCurrentPlugin))
    loggedAssert(exists, errGrantContext)
    const key = decodeArc4<PluginKey>(value)
    loggedAssert(key.plugin === Global.currentApplicationId.id, errGrantContext)
    return key
  }

  /**
   * Refuses a grant anyone may call unless the wallet's admin approves each of its groups with an
   * execution key. NFD prices sales and renewals when they run, can mint an NFD for any account, and
   * moves an owned NFD's vault, so an open grant on any method but `autoRenew` lets anyone spend the
   * wallet. `autoRenew` is bounded by `autoRenewals` instead.
   */
  private requireScopedGrant(wallet: Application): void {
    const key = this.runningGrant(wallet)
    if (key.caller !== Global.zeroAddress) return
    loggedAssert(grantInfo(wallet, key.plugin, key.caller, key.escrow).useExecutionKey, errOpenGrant)
  }

  /** How many times NFD has raised its standard prices by `time`. */
  private standardPriceRaises(time: uint64): uint64 {
    return time < NFDStandardPriceStart ? 0 : (time - NFDStandardPriceStart) / NFDStandardPriceYear
  }

  /**
   * The most `autoRenew` pays for this NFD now, in microAlgo: the dollar price its owner accepted, at
   * the rate NFD itself charges, so a move in the ALGO price does not stop a renewal. The only raise
   * let through is NFD's own yearly 2%, which nobody but NFD can set:
   * - a root name costs NFD's standard price, so the accepted price follows that raise
   * - a root owner sets a segment's price, so the accepted price stays put. It gives way only to the
   *   least NFD lets any segment cost, which `enableAutoRenewUsd` required it to cover when it was set.
   */
  private renewalLimit(appId: Application, enrolled: AutoRenewal): uint64 {
    let cents: uint64 = enrolled.maxPriceUsd
    let least: uint64 = 0
    if (op.AppGlobal.getExBytes(appId.id, Bytes(NFDGlobalStateKeyParentAppId))[1]) {
      least = abiCall<typeof NFDRegistry.prototype.getConstraints>({
        appId: this.registry.value,
        args: []
      }).returnValue.segmentPlatformCostInAlgo
    } else {
      const raises: uint64 = this.standardPriceRaises(Global.latestTimestamp) - this.standardPriceRaises(enrolled.setAt)
      for (let i: uint64 = 0; i < raises; i++) {
        cents = cents * 102 / 100
      }
    }

    const accepted = abiCall<typeof NFDRegistry.prototype.usdInMicroAlgo>({
      appId: this.registry.value,
      args: [cents]
    }).returnValue
    return accepted > least ? accepted : least
  }

  // LIFE CYCLE METHODS ---------------------------------------------------------------------------

  @abimethod({ onCreate: 'require' })
  create(registry: uint64) {
    this.registry.value = Application(registry)
  }

  // X METHODS ------------------------------------------------------------------------------

  mint(
    wallet: Application,
    rekeyBack: boolean,
    nfdName: string,
    amount: uint64,
    reservedFor: Account,
    linkOnMint: boolean
  ): uint64 {
    const sender = getControlledSpendingAccount(wallet)
    this.requireScopedGrant(wallet)
    const appId = this.registry.value

    const minted = abiCall<typeof NFDRegistry.prototype.mintNfd>({
      sender,
      appId,
      args: [
        itxn.payment({
          sender,
          receiver: appId.address,
          amount
        }),
        nfdName,
        reservedFor,
        linkOnMint
      ],
    }).returnValue
    this.handBack(sender, rekeyBack, wallet)
    return minted
  }

  deleteFields(
    wallet: Application,
    rekeyBack: boolean,
    appId: Application,
    fieldNames: bytes[]
  ): void {
    const sender = getControlledSpendingAccount(wallet)
    this.requireScopedGrant(wallet)

    loggedAssert(this.isNFD(appId), errNotAnNfd)

    abiCall<typeof NFD.prototype.deleteFields>({
      sender,
      appId,
      args: [fieldNames],
      rekeyTo: rekeyAddress(rekeyBack, wallet)
    })
  }

  updateFields(
    wallet: Application,
    rekeyBack: boolean,
    appId: Application,
    fieldAndVals: bytes[],
    mbrCost: uint64
  ): void {

    const sender = getControlledSpendingAccount(wallet)
    this.requireScopedGrant(wallet)

    loggedAssert(this.isNFD(appId), errNotAnNfd)

    if (mbrCost > 0) {
      itxn.payment({
        sender,
        receiver: appId.address,
        amount: mbrCost,
      }).submit()
    }

    abiCall<typeof NFD.prototype.updateFields>({
      sender,
      appId,
      args: [fieldAndVals],
      rekeyTo: rekeyAddress(rekeyBack, wallet)
    })
  }

  linkNfdAddress(
    wallet: Application,
    rekeyBack: boolean,
    appId: Application,
    nfdName: string,
    nfdMbrCost: uint64,
    registryMbrCost: uint64
  ): void {
    const sender = getControlledSpendingAccount(wallet)
    this.requireScopedGrant(wallet)

    loggedAssert(this.isNFD(appId), errNotAnNfd)

    // Both costs are the caller's numbers (audit 12, EXT-04). ALGO paid into an NFD can be taken out again
    // by that NFD's owner, so an NFD another account owns gets no more than the storage of one verified
    // address. And the registry is never paid more than it asks for itself.
    if (nfdMbrCost > NFDPluginMaxForeignLinkMbr) {
      this.assertOwnedBy(appId, sender)
    }
    loggedAssert(
      registryMbrCost <= abiCall<typeof NFDRegistry.prototype.costToAddToAddress>({ appId: this.registry.value, args: [sender] }).returnValue,
      errPriceAboveMax,
    )

    if (nfdMbrCost > 0) {
      itxn.payment({
        sender,
        receiver: appId.address,
        amount: nfdMbrCost,
      }).submit()
    }

    if (registryMbrCost > 0) {
      itxn.payment({
        sender,
        receiver: this.registry.value.address,
        amount: registryMbrCost,
      }).submit()
    }

    abiCall<typeof NFDRegistry.prototype.linkNfdAddress>({
      sender,
      appId: this.registry.value,
      args: [nfdName, appId.id, sender],
      apps: [appId],
    })
    this.handBack(sender, rekeyBack, wallet)
  }

  unlinkNfdAddress(
    wallet: Application,
    rekeyBack: boolean,
    appId: Application,
    nfdName: string,
    address: Account
  ): void {
    const sender = getControlledSpendingAccount(wallet)
    this.requireScopedGrant(wallet)

    loggedAssert(this.isNFD(appId), errNotAnNfd)

    abiCall<typeof NFDRegistry.prototype.unlinkNfdAddress>({
      sender,
      appId: this.registry.value,
      args: [nfdName, appId.id, address],
      apps: [appId],
    })
    this.handBack(sender, rekeyBack, wallet)
  }

  setAddressPrimaryNfd(
    wallet: Application,
    rekeyBack: boolean,
    appId: Application,
    nfdName: string,
    address: Account
  ): void {
    const sender = getControlledSpendingAccount(wallet)
    this.requireScopedGrant(wallet)

    loggedAssert(this.isNFD(appId), errNotAnNfd)

    abiCall<typeof NFDRegistry.prototype.setAddressPrimaryNfd>({
      sender,
      appId: this.registry.value,
      args: [nfdName, appId.id, address],
      apps: [appId],
    })
    this.handBack(sender, rekeyBack, wallet)
  }

  offerForSale(
    wallet: Application,
    rekeyBack: boolean,
    appId: Application,
    sellAmount: uint64,
    reservedFor: Account
  ): void {

    const sender = getControlledSpendingAccount(wallet)
    this.requireScopedGrant(wallet)

    loggedAssert(this.isNFD(appId), errNotAnNfd)

    abiCall<typeof NFD.prototype.offerForSale>({
      sender,
      appId,
      args: [sellAmount, reservedFor],
      rekeyTo: rekeyAddress(rekeyBack, wallet)
    })
  }

  cancelSale(
    wallet: Application,
    rekeyBack: boolean,
    appId: Application
  ): void {

    const sender = getControlledSpendingAccount(wallet)
    this.requireScopedGrant(wallet)

    loggedAssert(this.isNFD(appId), errNotAnNfd)

    abiCall<typeof NFD.prototype.cancelSale>({
      sender,
      appId,
      args: [],
      rekeyTo: rekeyAddress(rekeyBack, wallet)
    })
  }

  postOffer(
    wallet: Application,
    rekeyBack: boolean,
    appId: Application,
    offer: uint64,
    note: string
  ): void {

    const sender = getControlledSpendingAccount(wallet)
    this.requireScopedGrant(wallet)

    loggedAssert(this.isNFD(appId), errNotAnNfd)

    abiCall<typeof NFD.prototype.postOffer>({
      sender,
      appId,
      args: [offer, note],
      rekeyTo: rekeyAddress(rekeyBack, wallet)
    })
  }

  purchase(
    wallet: Application,
    rekeyBack: boolean,
    appId: Application,
    maxPrice: uint64,
  ): void {

    const sender = getControlledSpendingAccount(wallet)
    this.requireScopedGrant(wallet)

    loggedAssert(this.isNFD(appId), errNotAnNfd)

    const [saleAmountBytes, saleAmountBytesExists] = op.AppGlobal.getExBytes(appId.id, Bytes(NFDGlobalStateKeySaleAmountKey))
    loggedAssert(saleAmountBytesExists, errNoSaleAmount)
    const saleAmount = btoi(saleAmountBytes)
    loggedAssert(saleAmount <= maxPrice, errPriceAboveMax)

    abiCall<typeof NFD.prototype.purchase>({
      sender,
      appId,
      args: [
        itxn.payment({
          sender,
          receiver: appId.address,
          amount: saleAmount
        }),
      ],
      rekeyTo: rekeyAddress(rekeyBack, wallet)
    })
  }

  updateHash(
    wallet: Application,
    rekeyBack: boolean,
    appId: Application,
    hash: bytes
  ): void {

    const sender = getControlledSpendingAccount(wallet)
    this.requireScopedGrant(wallet)

    loggedAssert(this.isNFD(appId), errNotAnNfd)

    abiCall<typeof NFD.prototype.updateHash>({
      sender,
      appId,
      args: [hash],
      rekeyTo: rekeyAddress(rekeyBack, wallet)
    })
  }

  contractLock(
    wallet: Application,
    rekeyBack: boolean,
    appId: Application,
    lock: boolean
  ): void {

    const sender = getControlledSpendingAccount(wallet)
    this.requireScopedGrant(wallet)

    loggedAssert(this.isNFD(appId), errNotAnNfd)

    abiCall<typeof NFD.prototype.contractLock>({
      sender,
      appId,
      args: [lock],
      rekeyTo: rekeyAddress(rekeyBack, wallet)
    })
  }

  segmentLock(
    wallet: Application,
    rekeyBack: boolean,
    appId: Application,
    lock: boolean,
    usdPrice: uint64
  ): void {

    const sender = getControlledSpendingAccount(wallet)
    this.requireScopedGrant(wallet)

    loggedAssert(this.isNFD(appId), errNotAnNfd)

    abiCall<typeof NFD.prototype.segmentLock>({
      sender,
      appId,
      args: [lock, usdPrice],
      rekeyTo: rekeyAddress(rekeyBack, wallet)
    })
  }

  vaultOptInLock(
    wallet: Application,
    rekeyBack: boolean,
    appId: Application,
    lock: boolean
  ): void {

    const sender = getControlledSpendingAccount(wallet)
    this.requireScopedGrant(wallet)

    loggedAssert(this.isNFD(appId), errNotAnNfd)

    abiCall<typeof NFD.prototype.vaultOptInLock>({
      sender,
      appId,
      args: [lock],
      rekeyTo: rekeyAddress(rekeyBack, wallet)
    })
  }

  vaultOptIn(
    wallet: Application,
    rekeyBack: boolean,
    appId: Application,
    assets: uint64[]
  ): void {

    const sender = getControlledSpendingAccount(wallet)
    this.requireScopedGrant(wallet)

    loggedAssert(this.isNFD(appId), errNotAnNfd)

    abiCall<typeof NFD.prototype.vaultOptIn>({
      sender,
      appId,
      args: [assets],
      rekeyTo: rekeyAddress(rekeyBack, wallet)
    })
  }

  vaultSend(
    wallet: Application,
    rekeyBack: boolean,
    appId: Application,
    amount: uint64,
    receiver: Account,
    note: string,
    asset: uint64,
    otherAssets: uint64[]
  ): void {

    const sender = getControlledSpendingAccount(wallet)
    this.requireScopedGrant(wallet)

    loggedAssert(this.isNFD(appId), errNotAnNfd)

    abiCall<typeof NFD.prototype.vaultSend>({
      sender,
      appId,
      args: [amount, receiver, note, asset, otherAssets],
      rekeyTo: rekeyAddress(rekeyBack, wallet)
    })
  }

  renew(
    wallet: Application,
    rekeyBack: boolean,
    appId: Application,
    years: uint64,
    maxPrice: uint64
  ): void {

    const sender = getControlledSpendingAccount(wallet)
    this.requireScopedGrant(wallet)

    loggedAssert(this.isNFD(appId), errNotAnNfd)

    const price = abiCall<typeof NFD.prototype.getRenewPrice>({
      sender,
      appId,
      args: []
    }).returnValue
    const total: uint64 = price * years
    loggedAssert(total <= maxPrice, errPriceAboveMax)

    abiCall<typeof NFD.prototype.renew>({
      sender,
      appId,
      args: [
        itxn.payment({
          sender,
          receiver: appId.address,
          amount: total
        })
      ],
      rekeyTo: rekeyAddress(rekeyBack, wallet)
    })
  }

  /**
   * Lets `autoRenew` renew `appId` for this wallet while its yearly price stays at `maxPriceUsd`, in
   * US cents, or below (see `renewalLimit`). Only a grant that names its caller (the owner, an admin
   * execution or the owner's own agent) can enroll, never one anyone may call. Calling it again
   * changes the price. The account pays the box's storage, which `disableAutoRenew` returns.
   *
   * App 3821509019 took microAlgo in `enableAutoRenew`. The name differs so that a client built for it
   * fails here instead of having its microAlgo read as cents.
   */
  enableAutoRenewUsd(
    wallet: Application,
    rekeyBack: boolean,
    appId: Application,
    maxPriceUsd: uint64
  ): void {
    const sender = getControlledSpendingAccount(wallet)
    this.requireScopedGrant(wallet)

    loggedAssert(this.isNFD(appId), errNotAnNfd)
    this.assertOwnedBy(appId, sender)
    // No NFD renews for less than this, and `renewalLimit` lets a segment's limit rise with it.
    const constraints = abiCall<typeof NFDRegistry.prototype.getConstraints>({
      appId: this.registry.value,
      args: []
    }).returnValue
    loggedAssert(maxPriceUsd >= constraints.segmentPlatformCostInUsd, errPriceBelowLeast)

    const key: AutoRenewalKey = { wallet: wallet.id, nfd: appId.id }
    if (!this.autoRenewals(key).exists) {
      itxn.payment({
        sender,
        receiver: Global.currentApplicationAddress,
        amount: NFDPluginAutoRenewMbr,
        rekeyTo: rekeyAddress(rekeyBack, wallet)
      }).submit()
    } else {
      this.handBack(sender, rekeyBack, wallet)
    }
    // A new spending account (an escrow) replaces the old one, and the refund follows it.
    this.autoRenewals(key).value = { maxPriceUsd, setAt: Global.latestTimestamp, account: sender }
  }

  /**
   * Stops `autoRenew` for `appId` on this wallet and returns the storage to the account that paid it.
   * Any grant may call it: it only takes a permission away.
   */
  disableAutoRenew(
    wallet: Application,
    rekeyBack: boolean,
    appId: uint64
  ): void {
    const sender = getControlledSpendingAccount(wallet)

    const key: AutoRenewalKey = { wallet: wallet.id, nfd: appId }
    loggedAssert(this.autoRenewals(key).exists, errNotEnrolled)
    const payer = this.autoRenewals(key).value.account
    this.autoRenewals(key).delete()

    itxn.payment({ receiver: payer, amount: NFDPluginAutoRenewMbr }).submit()
    this.handBack(sender, rekeyBack, wallet)
  }

  autoRenew(
    wallet: Application,
    rekeyBack: boolean,
    appId: Application,
    maxPrice: uint64
  ): void {

    const sender = getControlledSpendingAccount(wallet)

    loggedAssert(this.isNFD(appId), errNotAnNfd)

    // autoRenew is meant for keeper and global grants. Owning the NFD is not enough (anyone can mint
    // one into the account): the wallet's owner must have enrolled it, and it must still be theirs.
    const key: AutoRenewalKey = { wallet: wallet.id, nfd: appId.id }
    loggedAssert(this.autoRenewals(key).exists, errNotEnrolled)
    const enrolled = clone(this.autoRenewals(key).value)
    loggedAssert(enrolled.account === sender, errNotEnrolled)
    this.assertOwnedBy(appId, sender)

    const [expirationBytes, expirationExists] = op.AppGlobal.getExBytes(appId.id, Bytes(NFDGlobalStateKeyExpirationTime))
    loggedAssert(expirationExists, errCannotAutoRenew)

    const expiration = btoi(expirationBytes)
    loggedAssert(expiration > 0, errCannotAutoRenew)
    // Only renew an NFD that has not expired yet.
    loggedAssert(expiration >= Global.latestTimestamp, errCannotAutoRenew)
    loggedAssert(expiration <= Global.latestTimestamp + NFDPluginAutoRenewWindow, errCannotAutoRenew)

    const price = abiCall<typeof NFD.prototype.getRenewPrice>({
      sender,
      appId,
      args: []
    }).returnValue
    // NFD prices the renewal at call time (USD oracle, and possibly the root's segment price). The
    // price the owner accepted bounds it for every caller; the caller's own bound can only lower it.
    loggedAssert(price <= maxPrice && price <= this.renewalLimit(appId, enrolled), errPriceAboveMax)

    abiCall<typeof NFD.prototype.renew>({
      sender,
      appId,
      args: [
        itxn.payment({
          sender,
          receiver: appId.address,
          amount: price
        })
      ],
      rekeyTo: rekeyAddress(rekeyBack, wallet)
    })
  }

  setPrimaryAddress(
    wallet: Application,
    rekeyBack: boolean,
    appId: Application,
    fieldName: string,
    address: Account
  ): void {
    const sender = getControlledSpendingAccount(wallet)
    this.requireScopedGrant(wallet)

    loggedAssert(this.isNFD(appId), errNotAnNfd)

    abiCall<typeof NFD.prototype.setPrimaryAddress>({
      sender,
      appId,
      args: [fieldName, address],
      rekeyTo: rekeyAddress(rekeyBack, wallet)
    })
  }
}
