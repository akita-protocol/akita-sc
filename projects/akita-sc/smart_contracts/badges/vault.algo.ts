import {
  Account,
  Application,
  Asset,
  BoxMap,
  clone,
  Contract,
  contract,
  emit,
  Global,
  GlobalState,
  gtxn,
  itxn,
  loggedAssert,
  op,
  Txn,
  uint64,
} from '@algorandfoundation/algorand-typescript'
import { abiCall, abimethod, Uint8 } from '@algorandfoundation/algorand-typescript/arc4'
import type { BadgeRegistry } from './registry.algo'
import {
  BadgeKeyBytes,
  BadgePermanent,
  BadgeValueBytes,
  BadgeVaultBoxPrefixBadges,
  BadgeVaultGlobalStateKeyRegistry,
  BoxByteMbr,
  BoxFlatMbr,
} from './constants'
import {
  errBadArgument,
  errBadAsset,
  errBadPayment,
  errNoBadge,
  errNoTransfer,
  errNotApproved,
  errNotIssuer,
  errPermanent,
} from './errors'
import { BadgeChanged, BadgeGranted, BadgeInfo, BadgeKey, BadgeRevoked, BadgeView } from './types'

/**
 * Badge vault: on-chain labels. Any account or app (the issuer) can label any account (the holder)
 * with a badge NFT that this vault keeps on the holder's behalf.
 *
 * A badge is a 1-of-1 ASA that its issuer mints (the issuer is its creator) and sends here. It
 * must have no freeze or clawback address, which can never be added later, so once it is here only
 * this vault can move it. The only way out is a revocation, which sends it back to its issuer; it
 * never reaches another account.
 *
 * Badges are 3D pins. A contract cannot open the files, so the vault takes only NFTs whose metadata
 * hash is a design of the issuer that the Akita DAO approved in the BadgeRegistry, which it asks
 * on every grant.
 *
 * Two modes, chosen per badge by the issuer:
 *  - Revocable ("semi soul-bound"): only the issuer that granted it can revoke it.
 *  - Permanent (soul-bound): nobody can remove it, the issuer included.
 * An issuer can turn a revocable badge permanent, never the reverse.
 *
 * A label is the issuer's statement about the holder, so the holder has no say: no opt-in, and no
 * way to remove or hide a badge. Which issuers' labels to trust or show is up to clients, for
 * example the registry's listed issuers.
 *
 * This app can never be updated or deleted: no method accepts UpdateApplication or
 * DeleteApplication. A permanent badge is only permanent because of that. Only `grant` reads
 * another app (the registry, which the DAO can upgrade); revoking and making permanent read
 * nothing, so neither the DAO nor the registry can remove a badge or change its mode.
 *
 * Deposits: every box and badge MBR is measured from this app's own minimum balance and paid by a
 * payment argument of exactly that amount (zero when nothing grows). The deposit owner is a role:
 * the issuer of a badge, for its box and asset. Refunds go to the issuer, or
 * to the sender when the owner's account is closed and the refund is below the minimum balance.
 */
@contract({ avmVersion: 13 })
export class BadgeVault extends Contract {
  badges = BoxMap<BadgeKey, BadgeInfo>({ keyPrefix: BadgeVaultBoxPrefixBadges })
  /** The BadgeRegistry whose approved designs this vault takes. Set once, at creation. */
  registry = GlobalState<Application>({ key: BadgeVaultGlobalStateKeyRegistry })

  // LIFECYCLE ------------------------------------------------------------------------------------

  @abimethod({ onCreate: 'require' })
  create(registry: uint64): void {
    this.registry.value = Application(registry)
  }

  // ISSUING (sender is the issuer) --------------------------------------------------------------

  /**
   * Put a badge the sender minted into this vault for `holder`. The vault opts in to `asset`; the
   * transaction right after this call must send it the one unit. Takes a deposit of exactly
   * `grantCost`.
   *
   * The asset must be the sender's own (the sender is its creator), a single unit with no decimals,
   * and have no freeze or clawback address, so that once it is here only this vault can move it.
   * Its metadata hash must be a design of the sender's that the DAO approved in the registry.
   */
  @abimethod()
  grant(payment: gtxn.PaymentTxn, asset: Asset, holder: Account, classId: uint64, permanent: boolean): void {
    loggedAssert(holder !== Global.zeroAddress, errBadArgument)
    loggedAssert(
      asset.creator === Txn.sender &&
        asset.total === 1 &&
        asset.decimals === 0 &&
        asset.freeze === Global.zeroAddress &&
        asset.clawback === Global.zeroAddress &&
        !Global.currentApplicationAddress.isOptedIn(asset),
      errBadAsset,
    )
    const approved = abiCall<typeof BadgeRegistry.prototype.isApprovedDesign>({
      appId: this.registry.value,
      args: [Txn.sender, asset.metadataHash.toFixed({ length: 32 })],
      fee: 0,
    }).returnValue
    loggedAssert(approved, errNotApproved)

    const before = this.appMinBalance()
    itxn.assetTransfer({ xferAsset: asset, assetReceiver: Global.currentApplicationAddress, assetAmount: 0, fee: 0 }).submit()

    const next: uint64 = Txn.groupIndex + 1
    loggedAssert(next < Global.groupSize, errNoTransfer)
    const transfer = gtxn.AssetTransferTxn(next)
    loggedAssert(
      transfer.xferAsset === asset &&
        transfer.assetAmount === 1 &&
        transfer.assetReceiver === Global.currentApplicationAddress &&
        transfer.assetCloseTo === Global.zeroAddress,
      errNoTransfer,
    )

    const flags: uint64 = permanent ? BadgePermanent : 0
    this.badges({ holder, asset: asset.id }).value = {
      issuer: Txn.sender,
      classId,
      flags: new Uint8(flags),
      round: Global.round,
      timestamp: Global.latestTimestamp,
    }
    this.checkPayment(payment, this.appMinBalance() - before)

    emit<BadgeGranted>({ asset: asset.id, holder, issuer: Txn.sender, classId, flags: new Uint8(flags) })
  }

  /** Revoke a revocable badge the sender issued: the NFT and the deposit go back to the sender. */
  @abimethod()
  revoke(holder: Account, asset: uint64): uint64 {
    const key: BadgeKey = { holder, asset }
    const info = this.badge(key)
    loggedAssert(info.issuer === Txn.sender, errNotIssuer)
    loggedAssert((info.flags.asUint64() & BadgePermanent) === 0, errPermanent)
    return this.remove(key, info)
  }

  /** Turn a revocable badge the sender issued into a permanent one. */
  @abimethod()
  makePermanent(holder: Account, asset: uint64): void {
    const key: BadgeKey = { holder, asset }
    const info = this.badge(key)
    loggedAssert(info.issuer === Txn.sender, errNotIssuer)
    loggedAssert((info.flags.asUint64() & BadgePermanent) === 0, errPermanent)
    this.setFlags(key, info, info.flags.asUint64() | BadgePermanent)
  }

  // READS ----------------------------------------------------------------------------------------

  /** The deposit `grant` takes: the badge box and the vault's opt-in to the asset. */
  @abimethod({ readonly: true })
  grantCost(): uint64 {
    return BoxFlatMbr + BoxByteMbr * (BadgeKeyBytes + BadgeValueBytes) + Global.assetOptInMinBalance
  }

  @abimethod({ readonly: true })
  getBadge(holder: Account, asset: uint64): BadgeView {
    const key: BadgeKey = { holder, asset }
    if (!this.badges(key).exists) {
      return { exists: false, issuer: Global.zeroAddress, classId: 0, flags: new Uint8(0), round: 0, timestamp: 0 }
    }
    const info = clone(this.badges(key).value)
    return { exists: true, issuer: info.issuer, classId: info.classId, flags: info.flags, round: info.round, timestamp: info.timestamp }
  }

  // PRIVATE --------------------------------------------------------------------------------------

  private badge(key: BadgeKey): BadgeInfo {
    loggedAssert(this.badges(key).exists, errNoBadge)
    return clone(this.badges(key).value)
  }

  private setFlags(key: BadgeKey, info: BadgeInfo, flags: uint64): void {
    const updated = clone(info)
    updated.flags = new Uint8(flags)
    this.badges(key).value = clone(updated)
    emit<BadgeChanged>({ asset: key.asset, holder: key.holder, flags: new Uint8(flags) })
  }

  /** Send the NFT back to its issuer and close the vault's holding, delete its box and refund the issuer. */
  private remove(key: BadgeKey, info: BadgeInfo): uint64 {
    const before = this.appMinBalance()
    itxn
      .assetTransfer({
        xferAsset: Asset(key.asset),
        assetReceiver: info.issuer,
        assetAmount: 1,
        assetCloseTo: info.issuer,
        fee: 0,
      })
      .submit()
    this.badges(key).delete()
    const refund: uint64 = before - this.appMinBalance()
    this.refund(info.issuer, refund)
    emit<BadgeRevoked>({ asset: key.asset, holder: key.holder, issuer: info.issuer })
    return refund
  }

  private appMinBalance(): uint64 {
    return Global.currentApplicationAddress.minBalance
  }

  private checkPayment(payment: gtxn.PaymentTxn, amount: uint64): void {
    loggedAssert(payment.receiver === Global.currentApplicationAddress && payment.amount === amount, errBadPayment)
  }

  private refund(to: Account, amount: uint64): void {
    if (amount === 0) return
    let receiver = to
    const [balance] = op.AcctParams.acctBalance(to)
    if (balance === 0 && amount < Global.minBalance) receiver = Txn.sender
    itxn.payment({ receiver, amount, fee: 0 }).submit()
  }
}
