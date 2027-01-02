import {
  Account,
  Asset,
  BoxMap,
  clone,
  Contract,
  contract,
  emit,
  Global,
  gtxn,
  itxn,
  loggedAssert,
  op,
  Txn,
  uint64,
} from '@algorandfoundation/algorand-typescript'
import { abimethod, Uint8 } from '@algorandfoundation/algorand-typescript/arc4'
import {
  BadgeKeyBytes,
  BadgePermanent,
  BadgeValueBytes,
  BadgeVaultBoxPrefixBadges,
  BadgeVaultBoxPrefixUnits,
  BoxByteMbr,
  BoxFlatMbr,
  UnitsKeyBytes,
  UnitsValueBytes,
} from './constants'
import {
  errAlreadyGranted,
  errBadArgument,
  errBadAsset,
  errBadPayment,
  errNoBadge,
  errNoTransfer,
  errNotIssuer,
  errPermanent,
} from './errors'
import { BadgeChanged, BadgeGranted, BadgeInfo, BadgeKey, BadgeRevoked, BadgeView } from './types'

/**
 * Badge vault: on-chain labels. Any account or app (the issuer) can label any account (the holder)
 * with a badge NFT that this vault keeps on the holder's behalf.
 *
 * A badge is one unit of an ASA that its issuer created and sends here. The asset must have no
 * clawback address, which can never be added later, so once a unit is here only this vault can
 * move it. The only way out is a revocation, which sends the unit back to its issuer; it never
 * reaches another account. An asset can have many units, so an issuer can grant one design to many
 * holders, each holder at most once.
 *
 * Which NFTs count as badges in Akita's format (3D pins) is up to clients; the vault doesn't check
 * the metadata.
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
 * DeleteApplication, and it reads no other app. A permanent badge is only permanent because of
 * that, so the guarantee does not depend on the DAO or on any other contract.
 *
 * Deposits: every box and badge MBR is measured from this app's own minimum balance and paid by a
 * payment argument of exactly that amount (zero when nothing grows). The deposit owner is a role:
 * the issuer of a badge, for its box, and of an asset, for the vault's opt-in and unit count, which
 * are refunded when its last badge is revoked. Refunds go to the issuer, or
 * to the sender when the owner's account is closed and the refund is below the minimum balance.
 */
@contract({ avmVersion: 13 })
export class BadgeVault extends Contract {
  badges = BoxMap<BadgeKey, BadgeInfo>({ keyPrefix: BadgeVaultBoxPrefixBadges })
  /** How many badges of each asset the vault holds; the vault stays opted in while it is above zero. */
  units = BoxMap<uint64, uint64>({ keyPrefix: BadgeVaultBoxPrefixUnits })

  // LIFECYCLE ------------------------------------------------------------------------------------

  @abimethod({ onCreate: 'require' })
  create(): void {}

  // ISSUING (sender is the issuer) --------------------------------------------------------------

  /**
   * Put one unit of an asset the sender created into this vault as a badge for `holder`. The
   * transaction right after this call must send the vault that unit. Takes a deposit of exactly
   * `grantCost(asset)`.
   *
   * The asset must have no clawback address, so that once a unit is here only this vault can move
   * it. A holder can have at most one badge of an asset.
   */
  @abimethod()
  grant(payment: gtxn.PaymentTxn, asset: Asset, holder: Account, classId: uint64, permanent: boolean): void {
    loggedAssert(holder !== Global.zeroAddress, errBadArgument)
    loggedAssert(asset.creator === Txn.sender && asset.clawback === Global.zeroAddress, errBadAsset)
    const key: BadgeKey = { holder, asset: asset.id }
    loggedAssert(!this.badges(key).exists, errAlreadyGranted)

    const before = this.appMinBalance()
    if (this.units(asset.id).exists) {
      this.units(asset.id).value += 1
    } else {
      itxn.assetTransfer({ xferAsset: asset, assetReceiver: Global.currentApplicationAddress, assetAmount: 0, fee: 0 }).submit()
      this.units(asset.id).value = 1
    }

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
    this.badges(key).value = {
      issuer: Txn.sender,
      classId,
      flags: new Uint8(flags),
      round: Global.round,
      timestamp: Global.latestTimestamp,
    }
    this.checkPayment(payment, this.appMinBalance() - before)

    emit<BadgeGranted>({ asset: asset.id, holder, issuer: Txn.sender, classId, flags: new Uint8(flags) })
  }

  /** Revoke a revocable badge the sender issued: the unit and the deposit go back to the sender. */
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

  /**
   * The deposit `grant` takes for `asset`: the badge box, and for the asset's first badge in the
   * vault also the vault's opt-in and its unit count box.
   */
  @abimethod({ readonly: true })
  grantCost(asset: uint64): uint64 {
    const badge: uint64 = BoxFlatMbr + BoxByteMbr * (BadgeKeyBytes + BadgeValueBytes)
    if (this.units(asset).exists) return badge
    return badge + BoxFlatMbr + BoxByteMbr * (UnitsKeyBytes + UnitsValueBytes) + Global.assetOptInMinBalance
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

  /**
   * Send the unit back to its issuer and delete the badge box. On the asset's last badge, close the
   * vault's holding to the issuer (with any units sent here outside a grant) and delete the count.
   * Refunds the issuer everything that frees.
   */
  private remove(key: BadgeKey, info: BadgeInfo): uint64 {
    const before = this.appMinBalance()
    const left: uint64 = this.units(key.asset).value - 1
    if (left === 0) {
      this.units(key.asset).delete()
      itxn
        .assetTransfer({ xferAsset: Asset(key.asset), assetReceiver: info.issuer, assetAmount: 1, assetCloseTo: info.issuer, fee: 0 })
        .submit()
    } else {
      this.units(key.asset).value = left
      itxn.assetTransfer({ xferAsset: Asset(key.asset), assetReceiver: info.issuer, assetAmount: 1, fee: 0 }).submit()
    }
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
