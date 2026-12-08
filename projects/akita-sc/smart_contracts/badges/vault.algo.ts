import {
  Account,
  Asset,
  BoxMap,
  bytes,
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
  BadgeAllFlags,
  BadgeHidden,
  BadgeKeyBytes,
  BadgePermanent,
  BadgeValueBytes,
  BadgeVaultBoxPrefixBadges,
  BoxByteMbr,
  BoxFlatMbr,
} from './constants'
import { errBadArgument, errBadPayment, errNoBadge, errNotIssuer, errPermanent } from './errors'
import { BadgeChanged, BadgeGranted, BadgeInfo, BadgeKey, BadgeRemoved, BadgeView } from './types'

const RemovedByIssuer: uint64 = 1
const RemovedByHolder: uint64 = 2

/**
 * Badge vault: an escrow that holds badge NFTs for their holders.
 *
 * A badge is a 1-of-1 ASA that this app creates and keeps. Its creator and manager are this app,
 * its reserve is the holder (so the asset alone names who it belongs to), and it has no freeze or
 * clawback address. No method sends a badge out of this app, so no badge can ever be transferred;
 * a badge leaves only by being destroyed.
 *
 * Two modes, chosen per badge by the issuer:
 *  - Revocable ("semi soul-bound"): the issuer can revoke it and the holder can discard it.
 *  - Permanent (soul-bound): nobody can remove it, the holder included. The holder can hide it.
 * An issuer can turn a revocable badge permanent, never the reverse.
 *
 * Open issuing: any account or app can grant any account a badge in either mode, with no opt-in.
 * The holder cannot remove a permanent badge, so the hidden flag is how a holder keeps an unwanted
 * one off their profile. Clients can also filter by issuer, such as the registry's listed issuers.
 *
 * This app can never be updated or deleted: no method accepts UpdateApplication or
 * DeleteApplication, and it reads no other app. A permanent badge is only permanent because of
 * that, so the guarantee does not depend on the DAO or on any other contract.
 *
 * Deposits: every box and badge MBR is measured from this app's own minimum balance and paid by a
 * payment argument of exactly that amount (zero when nothing grows). The deposit owner is a role:
 * the issuer of a badge, for its box and asset. Refunds go to the issuer, or
 * to the sender when the owner's account is closed and the refund is below the minimum balance.
 */
@contract({ avmVersion: 13 })
export class BadgeVault extends Contract {
  badges = BoxMap<BadgeKey, BadgeInfo>({ keyPrefix: BadgeVaultBoxPrefixBadges })

  // LIFECYCLE ------------------------------------------------------------------------------------

  @abimethod({ onCreate: 'require' })
  create(): void {}

  // ISSUING (sender is the issuer) --------------------------------------------------------------

  /**
   * Create a badge for `holder` and keep it in this vault. Takes a deposit of exactly `grantCost`.
   * The asset fields follow ARC-3 (`url`, `metadataHash`); pass a zero hash when unused.
   * Returns the badge's asset ID.
   */
  @abimethod()
  grant(
    payment: gtxn.PaymentTxn,
    holder: Account,
    classId: uint64,
    permanent: boolean,
    assetName: bytes,
    unitName: bytes,
    url: bytes,
    metadataHash: bytes<32>,
  ): uint64 {
    loggedAssert(holder !== Global.zeroAddress, errBadArgument)

    const before = this.appMinBalance()
    const asset = itxn
      .assetConfig({
        total: 1,
        decimals: 0,
        defaultFrozen: false,
        assetName,
        unitName,
        url,
        metadataHash,
        manager: Global.currentApplicationAddress,
        reserve: holder,
        fee: 0,
      })
      .submit().createdAsset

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
    return asset.id
  }

  /** Revoke a revocable badge the sender issued. The deposit is refunded to the sender. */
  @abimethod()
  revoke(holder: Account, asset: uint64): uint64 {
    const key: BadgeKey = { holder, asset }
    const info = this.badge(key)
    loggedAssert(info.issuer === Txn.sender, errNotIssuer)
    loggedAssert((info.flags.asUint64() & BadgePermanent) === 0, errPermanent)
    return this.remove(key, info, RemovedByIssuer)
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

  // HOLDING (sender is the holder) --------------------------------------------------------------

  /** Discard one of the sender's revocable badges. The deposit is refunded to its issuer. */
  @abimethod()
  discard(asset: uint64): uint64 {
    const key: BadgeKey = { holder: Txn.sender, asset }
    const info = this.badge(key)
    loggedAssert((info.flags.asUint64() & BadgePermanent) === 0, errPermanent)
    return this.remove(key, info, RemovedByHolder)
  }

  /** Hide or show one of the sender's badges. Clients should not show a hidden badge on the profile. */
  @abimethod()
  setHidden(asset: uint64, hidden: boolean): void {
    const key: BadgeKey = { holder: Txn.sender, asset }
    const info = this.badge(key)
    const current = info.flags.asUint64()
    const flags: uint64 = hidden ? current | BadgeHidden : current & (BadgeAllFlags - BadgeHidden)
    if (flags !== current) this.setFlags(key, info, flags)
  }

  // READS ----------------------------------------------------------------------------------------

  /** The deposit `grant` takes: the badge box and the asset. */
  @abimethod({ readonly: true })
  grantCost(): uint64 {
    return BoxFlatMbr + BoxByteMbr * (BadgeKeyBytes + BadgeValueBytes) + Global.assetCreateMinBalance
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

  /** Destroy the asset, delete its box and refund the issuer. */
  private remove(key: BadgeKey, info: BadgeInfo, reason: uint64): uint64 {
    const before = this.appMinBalance()
    itxn.assetConfig({ configAsset: Asset(key.asset), fee: 0 }).submit()
    this.badges(key).delete()
    const refund: uint64 = before - this.appMinBalance()
    this.refund(info.issuer, refund)
    emit<BadgeRemoved>({ asset: key.asset, holder: key.holder, issuer: info.issuer, reason: new Uint8(reason) })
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
