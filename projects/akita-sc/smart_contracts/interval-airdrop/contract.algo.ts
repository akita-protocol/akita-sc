import { Account, Application, Asset, BoxMap, bytes, clone, contract, Global, GlobalState, gtxn, itxn, loggedAssert, op, Txn, uint64 } from '@algorandfoundation/algorand-typescript'
import { abiCall, abimethod } from '@algorandfoundation/algorand-typescript/arc4'
import { btoi, itob, sha256 } from '@algorandfoundation/algorand-typescript/op'
import { STAKING_TYPE_HEARTBEAT, STAKING_TYPE_LOCK } from '../staking/types'
import { UpgradeableAkitaBaseContract } from '../utils/base-contracts/upgradeable'
import { ONE_DAY } from '../utils/constants'
import { assertPlainPayment, canReceiveAlgo, gateCall, getAkitaAppList, getOtherAppList, recordPayer, releaseDeposit, sponsorCost } from '../utils/functions'
import { GateArgs } from '../gates/types'
import {
  BEACON_LAG_ROUNDS,
  BEACON_MAX_WAIT_ROUNDS,
  BEACON_ROUND_INTERVAL,
  BPS,
  DRAW_DELAY_ROUNDS,
  DropBaseMBR,
  DropPerAssetMBR,
  IntervalAirdropBoxPrefixDrops,
  IntervalAirdropBoxPrefixRegistrations,
  IntervalAirdropBoxPrefixReserved,
  IntervalAirdropGlobalBytes,
  IntervalAirdropGlobalStateKeyAdmin,
  IntervalAirdropGlobalStateKeyDrops,
  IntervalAirdropGlobalStateKeyLastDrop,
  IntervalAirdropGlobalStateKeyNextEpoch,
  IntervalAirdropGlobalStateKeyPaused,
  IntervalAirdropGlobalStateKeyPayouts,
  IntervalAirdropGlobalStateKeyPending,
  IntervalAirdropGlobalStateKeySalt,
  IntervalAirdropGlobalStateKeySchedule,
  IntervalAirdropGlobalStateKeyVRFFailures,
  IntervalAirdropGlobalStateKeyWeightRule,
  IntervalAirdropGlobalStateKeyWindows,
  IntervalAirdropGlobalUints,
  MaxLockDays,
  MaxPayouts,
  PayoutModeBps,
  PayoutModeFixed,
  PPM,
  RegistrationMBR,
  ReservedMBR,
  WeightModeHeartbeat,
  WeightModeLock,
  WeightModeOne,
} from './constants'
import {
  errAlreadyRegistered,
  errAlreadyRolled,
  errBadPayouts,
  errBadSchedule,
  errBadWeightRule,
  errBadWindows,
  errBeaconNotReady,
  errClaimClosed,
  errDropClosed,
  errDropNotFound,
  errDropOpen,
  errEnded,
  errInvalidPayment,
  errNoRoll,
  errNotAdmin,
  errNotEligible,
  errNotEnoughTime,
  errNotRegistered,
  errNotStarted,
  errOverdraw,
  errPaused,
  errRegistrationClosed,
  errRegistrationOpen,
  errRollPending,
  errTooEarly,
} from './errors'
import { AirdropDrop, AirdropPayout, AirdropSchedule, AirdropState, AirdropWeightRule, AirdropWindows, PendingRoll, RegistrationKey } from './types'

// CONTRACT IMPORTS
import type { AkitaDAO } from '../arc58/dao/contract.algo'
import type { Staking } from '../staking/contract.algo'
import type { RandomnessBeacon } from '../utils/types/randomness-beacon'

/**
 * IntervalAirdrop: a funded pool that pays out at random times, on a schedule anyone can drive.
 *
 * Rolls. Anyone may commit one roll per `interval` (an epoch, counted from `start`) once `minGap` has
 * passed since the last drop. The commit fixes a future round of the DAO's VRF beacon; anyone may reveal
 * it a few rounds later. The roll fires when the beacon's value, hashed with this app's salt and the
 * epoch, falls under `oddsAt(gap)`: `oddsPpm` just past `minGap`, plus `rampPpm` per interval after that,
 * and certainty once `maxGap` has passed. So drops are never closer than `minGap`, never further apart
 * than `maxGap` plus the time to the next roll, and in between nobody, the admin included, can know or
 * steer when the next one comes.
 *
 * Drops. A fired roll reserves what the drop pays (each payout rule: a fixed amount or a share of the
 * free balance) and opens registration. Anyone may register an eligible account (paying its 19,700 µALGO
 * box, refunded at claim); its weight is read then, from state as it stood before the commit. When
 * registration ends anyone may claim for a registered account, which is paid amount x weight / total
 * weight of each asset. When claims end, what was not paid returns to the free balance.
 *
 * The admin (in production a DAO wallet, through the IntervalAirdropPlugin) sets the schedule, windows,
 * weight rule and payouts, pauses rolls, and may withdraw only what no open drop has reserved.
 */
@contract({ stateTotals: { globalBytes: IntervalAirdropGlobalBytes, globalUints: IntervalAirdropGlobalUints } })
export class IntervalAirdrop extends UpgradeableAkitaBaseContract {

  // GLOBAL STATE ---------------------------------------------------------------------------------

  admin = GlobalState<Account>({ key: IntervalAirdropGlobalStateKeyAdmin })
  schedule = GlobalState<AirdropSchedule>({ key: IntervalAirdropGlobalStateKeySchedule })
  windows = GlobalState<AirdropWindows>({ key: IntervalAirdropGlobalStateKeyWindows })
  weightRule = GlobalState<AirdropWeightRule>({ key: IntervalAirdropGlobalStateKeyWeightRule })
  payouts = GlobalState<AirdropPayout[]>({ key: IntervalAirdropGlobalStateKeyPayouts })
  paused = GlobalState<boolean>({ key: IntervalAirdropGlobalStateKeyPaused })
  /** commit time of the last roll that fired; starts at `start - minGap` so the first epoch can fire */
  lastDrop = GlobalState<uint64>({ key: IntervalAirdropGlobalStateKeyLastDrop })
  /** the first epoch that has not been rolled */
  nextEpoch = GlobalState<uint64>({ key: IntervalAirdropGlobalStateKeyNextEpoch })
  /** drops fired so far, and the next drop's id */
  drops = GlobalState<uint64>({ key: IntervalAirdropGlobalStateKeyDrops })
  pending = GlobalState<PendingRoll>({ key: IntervalAirdropGlobalStateKeyPending })
  /** the create transaction's id, mixed into every draw */
  salt = GlobalState<bytes>({ key: IntervalAirdropGlobalStateKeySalt })
  vrfFailures = GlobalState<uint64>({ key: IntervalAirdropGlobalStateKeyVRFFailures })

  // BOXES ----------------------------------------------------------------------------------------

  dropBoxes = BoxMap<uint64, AirdropDrop>({ keyPrefix: IntervalAirdropBoxPrefixDrops })
  registrations = BoxMap<RegistrationKey, uint64>({ keyPrefix: IntervalAirdropBoxPrefixRegistrations })
  /** per asset, what open drops still owe */
  reserved = BoxMap<uint64, uint64>({ keyPrefix: IntervalAirdropBoxPrefixReserved })

  // PRIVATE METHODS ------------------------------------------------------------------------------

  private assertAdmin(): void {
    loggedAssert(Txn.sender === this.admin.value, errNotAdmin)
  }

  private assertSchedule(s: AirdropSchedule): void {
    loggedAssert(
      s.interval > 0 &&
      s.oddsPpm <= PPM &&
      s.rampPpm <= PPM &&
      s.start >= s.minGap &&
      (s.maxGap === 0 || s.maxGap >= s.minGap) &&
      (s.oddsPpm > 0 || s.rampPpm > 0 || s.maxGap > 0),
      errBadSchedule
    )
  }

  private assertWindows(w: AirdropWindows): void {
    loggedAssert(w.registration > 0 && w.claim > 0, errBadWindows)
  }

  private assertWeightRule(r: AirdropWeightRule): void {
    const staked = r.mode === WeightModeLock || r.mode === WeightModeHeartbeat
    loggedAssert(staked || r.mode === WeightModeOne, errBadWeightRule)
    // An asset-weighted rule needs an asset; an ALGO heartbeat is asset 0 and is named in assetA.
    loggedAssert(!staked || r.assetA !== 0 || r.mode === WeightModeHeartbeat, errBadWeightRule)
    // ONE with no filter would let any account in.
    loggedAssert(r.mode !== WeightModeOne || r.gate !== 0 || r.minVotes > 0, errBadWeightRule)
  }

  private assertPayouts(rules: AirdropPayout[]): void {
    loggedAssert(rules.length > 0 && rules.length <= MaxPayouts, errBadPayouts)
    for (let i: uint64 = 0; i < rules.length; i++) {
      const { asset, mode, value } = rules[i]
      loggedAssert(mode === PayoutModeFixed || (mode === PayoutModeBps && value <= BPS), errBadPayouts)
      loggedAssert(asset === 0 || Global.currentApplicationAddress.isOptedIn(Asset(asset)), errBadPayouts)
      for (let j: uint64 = 0; j < i; j++) {
        loggedAssert(rules[j].asset !== asset, errBadPayouts)
      }
    }
  }

  private reservedOf(asset: uint64): uint64 {
    return this.reserved(asset).get({ default: 0 })
  }

  /** What no open drop owes, less `keep` µALGO of storage headroom for ALGO. */
  private freeBalance(asset: uint64, keep: uint64): uint64 {
    let balance: uint64 = 0
    let locked: uint64 = this.reservedOf(asset)
    if (asset === 0) {
      balance = Global.currentApplicationAddress.balance
      locked += Global.currentApplicationAddress.minBalance + keep
    } else {
      const [held] = op.AssetHolding.assetBalance(Global.currentApplicationAddress, asset)
      balance = held
    }
    return balance > locked ? balance - locked : 0
  }

  private commitRound(): uint64 {
    return (Global.round + DRAW_DELAY_ROUNDS + BEACON_ROUND_INTERVAL - 1) / BEACON_ROUND_INTERVAL * BEACON_ROUND_INTERVAL
  }

  private mustGetDrop(id: uint64): AirdropDrop {
    loggedAssert(this.dropBoxes(id).exists, errDropNotFound)
    return clone(this.dropBoxes(id).value)
  }

  private fire(roll: PendingRoll): uint64 {
    const id = this.drops.value
    this.drops.value = id + 1
    this.lastDrop.value = roll.ts

    const rules = clone(this.payouts.value)
    // The drop box and any new reserved box raise this app's minimum balance: keep that out of an ALGO payout.
    const keep: uint64 = DropBaseMBR + DropPerAssetMBR * rules.length + ReservedMBR * rules.length
    const assets: uint64[] = []
    const amounts: uint64[] = []
    const paid: uint64[] = []
    for (let i: uint64 = 0; i < rules.length; i++) {
      const { asset, mode, value } = rules[i]
      const free = this.freeBalance(asset, keep)
      let amount: uint64 = 0
      if (mode === PayoutModeFixed) {
        amount = value < free ? value : free
      } else {
        amount = op.divw(...op.mulw(free, value), BPS)
      }
      this.reserved(asset).value = this.reservedOf(asset) + amount
      assets.push(asset)
      amounts.push(amount)
      paid.push(0)
    }

    const firedTs = Global.latestTimestamp
    const { registration, claim } = this.windows.value
    this.dropBoxes(id).value = {
      commitTs: roll.ts,
      firedTs,
      registrationEnd: firedTs + registration,
      claimEnd: firedTs + registration + claim,
      totalWeight: 0,
      registrants: 0,
      closed: false,
      assets: clone(assets),
      amounts: clone(amounts),
      paid: clone(paid),
    }
    return id
  }

  /** LOCK weight of one asset for `drop`, see `AirdropWeightRule`. */
  private lockWeight(account: Account, asset: uint64, drop: AirdropDrop, rule: AirdropWeightRule): uint64 {
    const info = abiCall<typeof Staking.prototype.getInfo>({
      appId: getAkitaAppList(this.akitaDAO.value).staking,
      args: [account, { asset, type: STAKING_TYPE_LOCK }],
    }).returnValue

    if (info.amount === 0 || info.lastUpdate > drop.commitTs || info.expiration < drop.firedTs + rule.minLockRemaining) {
      return 0
    }
    if (!rule.timeWeighted) {
      return info.amount
    }
    let days: uint64 = (info.expiration - drop.firedTs) / ONE_DAY
    if (days > MaxLockDays) {
      days = MaxLockDays
    }
    return op.divw(...op.mulw(info.amount, days), MaxLockDays)
  }

  /** HEARTBEAT weight of one asset: the smallest sample taken at or before the commit. */
  private heartbeatWeight(account: Account, asset: uint64, drop: AirdropDrop): uint64 {
    const staking = getAkitaAppList(this.akitaDAO.value).staking
    const info = abiCall<typeof Staking.prototype.getInfo>({
      appId: staking,
      args: [account, { asset, type: STAKING_TYPE_HEARTBEAT }],
    }).returnValue
    if (info.lastUpdate === 0 || info.lastUpdate > drop.commitTs) {
      return 0
    }

    const beats = abiCall<typeof Staking.prototype.getHeartbeat>({
      appId: staking,
      args: [account, asset],
    }).returnValue

    let found = false
    let smallest: uint64 = 0
    for (let i: uint64 = 0; i < 4; i++) {
      const ts = beats[i].timestamp.asUint64()
      if (ts === 0 || ts > drop.commitTs) {
        continue
      }
      const held: uint64 = beats[i].held.asUint64() + beats[i].hard.asUint64() + beats[i].lock.asUint64()
      if (!found || held < smallest) {
        smallest = held
        found = true
      }
    }
    return smallest
  }

  private assetWeight(account: Account, asset: uint64, drop: AirdropDrop, rule: AirdropWeightRule): uint64 {
    return rule.mode === WeightModeLock
      ? this.lockWeight(account, asset, drop, rule)
      : this.heartbeatWeight(account, asset, drop)
  }

  private weightFor(account: Account, drop: AirdropDrop, gateArgs: GateArgs): uint64 {
    const rule = clone(this.weightRule.value)

    if (rule.gate !== 0 && !gateCall(this.akitaDAO.value, account, rule.gate, gateArgs)) {
      return 0
    }

    if (rule.minVotes > 0) {
      const record = abiCall<typeof AkitaDAO.prototype.getGovernanceParticipation>({
        appId: this.akitaDAO.value,
        args: [account],
      }).returnValue
      if (record.votes < rule.minVotes) {
        return 0
      }
      if (rule.voteWithin > 0 && record.lastVotedTs + rule.voteWithin < drop.firedTs) {
        return 0
      }
    }

    if (rule.mode === WeightModeOne) {
      return 1
    }

    const a = this.assetWeight(account, rule.assetA, drop, rule)
    if (rule.assetB === 0 || a === 0) {
      return a
    }
    const b = this.assetWeight(account, rule.assetB, drop, rule)
    return a < b ? a : b
  }

  /** Pay `amount` of `asset` to `account` if it can take it; whether it was paid. */
  private pay(account: Account, asset: uint64, amount: uint64): boolean {
    if (asset === 0) {
      if (!canReceiveAlgo(account, amount)) {
        return false
      }
      itxn.payment({ receiver: account, amount, fee: 0 }).submit()
      return true
    }
    if (!account.isOptedIn(Asset(asset))) {
      return false
    }
    itxn.assetTransfer({ assetReceiver: account, xferAsset: asset, assetAmount: amount, fee: 0 }).submit()
    return true
  }

  private releaseRegistration(key: RegistrationKey): void {
    this.registrations(key).delete()
    const [receiver, amount] = releaseDeposit(this.registrations(key).key, key.account, RegistrationMBR)
    if (amount > 0 && canReceiveAlgo(receiver, amount)) {
      itxn.payment({ receiver, amount, fee: 0 }).submit()
    }
  }

  // LIFE CYCLE METHODS ---------------------------------------------------------------------------

  @abimethod({ onCreate: 'require' })
  create(
    version: string,
    akitaDAO: uint64,
    admin: Account,
    schedule: AirdropSchedule,
    windows: AirdropWindows,
    weightRule: AirdropWeightRule,
  ): void {
    this.version.value = version
    this.akitaDAO.value = Application(akitaDAO)
    this.assertSchedule(schedule)
    this.assertWindows(windows)
    this.assertWeightRule(weightRule)
    this.admin.value = admin
    this.schedule.value = clone(schedule)
    this.windows.value = clone(windows)
    this.weightRule.value = clone(weightRule)
    this.payouts.value = []
    this.paused.value = false
    this.lastDrop.value = schedule.start - schedule.minGap
    this.nextEpoch.value = 0
    this.drops.value = 0
    this.pending.value = { round: 0, ts: 0, epoch: 0 }
    this.salt.value = Txn.txId
    this.vrfFailures.value = 0
  }

  // ADMIN METHODS --------------------------------------------------------------------------------

  setAdmin(admin: Account): void {
    this.assertAdmin()
    this.admin.value = admin
  }

  /** A new schedule applies to the next commit and to a pending reveal. `lastDrop` is kept. */
  setSchedule(schedule: AirdropSchedule): void {
    this.assertAdmin()
    this.assertSchedule(schedule)
    this.schedule.value = clone(schedule)
  }

  /** Applies to drops that fire later; an open drop keeps its windows. */
  setWindows(windows: AirdropWindows): void {
    this.assertAdmin()
    this.assertWindows(windows)
    this.windows.value = clone(windows)
  }

  /** Applies to registrations from now on, open drops included: change it between drops. */
  setWeightRule(weightRule: AirdropWeightRule): void {
    this.assertAdmin()
    this.assertWeightRule(weightRule)
    this.weightRule.value = clone(weightRule)
  }

  /** Applies to drops that fire later. Every ASA must already be opted in (`optIn`). */
  setPayouts(payouts: AirdropPayout[]): void {
    this.assertAdmin()
    this.assertPayouts(payouts)
    this.payouts.value = clone(payouts)
  }

  /** A paused program refuses new commits; a pending roll can still be revealed, and drops run on. */
  setPaused(paused: boolean): void {
    this.assertAdmin()
    this.paused.value = paused
  }

  /** Send the admin up to the free balance of `asset`; what open drops owe stays. */
  withdraw(asset: uint64, amount: uint64): void {
    this.assertAdmin()
    loggedAssert(amount <= this.freeBalance(asset, 0), errOverdraw)
    if (asset === 0) {
      itxn.payment({ receiver: this.admin.value, amount, fee: 0 }).submit()
    } else {
      itxn.assetTransfer({ assetReceiver: this.admin.value, xferAsset: asset, assetAmount: amount, fee: 0 }).submit()
    }
  }

  /** Anyone may opt this app in to an asset by paying its minimum balance. */
  optIn(payment: gtxn.PaymentTxn, asset: uint64): void {
    assertPlainPayment(payment)
    loggedAssert(payment.receiver === Global.currentApplicationAddress && payment.amount === Global.assetOptInMinBalance, errInvalidPayment)
    itxn.assetTransfer({ assetReceiver: Global.currentApplicationAddress, xferAsset: asset, assetAmount: 0, fee: 0 }).submit()
  }

  // ROLLS ----------------------------------------------------------------------------------------

  /** Commit this epoch's roll to a future beacon round. Anyone may call it, once per epoch. */
  commitRoll(): void {
    loggedAssert(!this.paused.value, errPaused)
    loggedAssert(this.pending.value.round === 0, errRollPending)
    const s = clone(this.schedule.value)
    const now = Global.latestTimestamp
    loggedAssert(now >= s.start, errNotStarted)
    loggedAssert((s.end === 0 || now < s.end) && (s.maxDrops === 0 || this.drops.value < s.maxDrops), errEnded)
    const epoch: uint64 = (now - s.start) / s.interval
    loggedAssert(epoch >= this.nextEpoch.value, errAlreadyRolled)
    loggedAssert(now - this.lastDrop.value >= s.minGap, errTooEarly)

    this.nextEpoch.value = epoch + 1
    this.pending.value = { round: this.commitRound(), ts: now, epoch }
  }

  /**
   * Reveal the pending roll: draws a number under 1,000,000 from the beacon value and fires when it is
   * under the odds for the gap at the commit. Returns whether it fired. An empty beacon read reverts
   * until BEACON_MAX_WAIT_ROUNDS have passed, then moves the roll to a later round.
   */
  revealRoll(): boolean {
    const roll = clone(this.pending.value)
    loggedAssert(roll.round !== 0, errNoRoll)
    loggedAssert(Global.round >= roll.round + BEACON_LAG_ROUNDS, errNotEnoughTime)

    const seed = abiCall<typeof RandomnessBeacon.prototype.get>({
      appId: getOtherAppList(this.akitaDAO.value).vrfBeacon,
      args: [roll.round, this.salt.value],
    }).returnValue

    if (seed.length === 0) {
      loggedAssert(Global.round >= roll.round + BEACON_MAX_WAIT_ROUNDS, errBeaconNotReady)
      this.vrfFailures.value += 1
      this.pending.value = { round: this.commitRound(), ts: roll.ts, epoch: roll.epoch }
      return false
    }

    const draw: uint64 = btoi(sha256(seed.concat(this.salt.value).concat(itob(roll.epoch))).slice(0, 8)) % PPM
    const odds = this.oddsAt(roll.ts - this.lastDrop.value)
    this.pending.value = { round: 0, ts: 0, epoch: 0 }

    if (draw < odds) {
      this.fire(roll)
      return true
    }
    return false
  }

  // DROPS ----------------------------------------------------------------------------------------

  /**
   * Register `account` for drop `id` with its weight read now (see `AirdropWeightRule`). Anyone may call it;
   * `payment` (from anyone) pays the registration box, which goes back to the payer at claim or prune.
   */
  register(payment: gtxn.PaymentTxn, id: uint64, account: Account, gateArgs: GateArgs): uint64 {
    const drop = this.mustGetDrop(id)
    loggedAssert(!drop.closed, errDropClosed)
    loggedAssert(Global.latestTimestamp <= drop.registrationEnd, errRegistrationClosed)
    const key: RegistrationKey = { drop: id, account }
    loggedAssert(!this.registrations(key).exists, errAlreadyRegistered)

    assertPlainPayment(payment)
    loggedAssert(
      payment.receiver === Global.currentApplicationAddress &&
      payment.amount === RegistrationMBR + sponsorCost(payment.sender, account),
      errInvalidPayment
    )

    const weight = this.weightFor(account, drop, gateArgs)
    loggedAssert(weight > 0, errNotEligible)

    this.registrations(key).value = weight
    recordPayer(this.registrations(key).key, payment.sender, account)
    this.dropBoxes(id).value.totalWeight = drop.totalWeight + weight
    this.dropBoxes(id).value.registrants = drop.registrants + 1
    return weight
  }

  /**
   * Pay `account` its share of drop `id` and release its registration. Anyone may call it once registration
   * has ended, until claims end. A share the account cannot take (an ASA it has not opted in to, or ALGO
   * below a closed account's minimum) is skipped and returns to the pool when the drop closes.
   */
  claim(id: uint64, account: Account): void {
    const drop = this.mustGetDrop(id)
    loggedAssert(Global.latestTimestamp > drop.registrationEnd, errRegistrationOpen)
    loggedAssert(Global.latestTimestamp <= drop.claimEnd && !drop.closed, errClaimClosed)
    const key: RegistrationKey = { drop: id, account }
    loggedAssert(this.registrations(key).exists, errNotRegistered)
    const weight = this.registrations(key).value

    const paid = clone(drop.paid)
    for (let i: uint64 = 0; i < drop.assets.length; i++) {
      const share: uint64 = op.divw(...op.mulw(drop.amounts[i], weight), drop.totalWeight)
      if (share > 0 && this.pay(account, drop.assets[i], share)) {
        paid[i] = paid[i] + share
        this.reserved(drop.assets[i]).value = this.reservedOf(drop.assets[i]) - share
      }
    }
    this.dropBoxes(id).value.paid = clone(paid)
    this.dropBoxes(id).value.registrants = drop.registrants - 1
    this.releaseRegistration(key)
  }

  /** After claims end (or registration ends with nobody registered), return what was not paid to the pool. */
  closeDrop(id: uint64): void {
    const drop = this.mustGetDrop(id)
    loggedAssert(!drop.closed, errDropClosed)
    const now = Global.latestTimestamp
    loggedAssert(now > drop.claimEnd || (now > drop.registrationEnd && drop.totalWeight === 0), errDropOpen)
    for (let i: uint64 = 0; i < drop.assets.length; i++) {
      const left: uint64 = drop.amounts[i] - drop.paid[i]
      this.reserved(drop.assets[i]).value = this.reservedOf(drop.assets[i]) - left
    }
    this.dropBoxes(id).value.closed = true
  }

  /** After a drop closes, release registrations nobody claimed (no payout; the deposit goes back). */
  prune(id: uint64, accounts: Account[]): void {
    const drop = this.mustGetDrop(id)
    loggedAssert(drop.closed, errDropOpen)
    for (let i: uint64 = 0; i < accounts.length; i++) {
      const key: RegistrationKey = { drop: id, account: accounts[i] }
      loggedAssert(this.registrations(key).exists, errNotRegistered)
      this.releaseRegistration(key)
    }
    this.dropBoxes(id).value.registrants = drop.registrants - accounts.length
  }

  // READ METHODS ---------------------------------------------------------------------------------

  /** Odds, in parts per million, of a roll committed `gap` seconds after the last drop. */
  @abimethod({ readonly: true })
  oddsAt(gap: uint64): uint64 {
    const s = clone(this.schedule.value)
    if (gap < s.minGap) {
      return 0
    }
    if (s.maxGap > 0 && gap >= s.maxGap) {
      return PPM
    }
    const steps: uint64 = (gap - s.minGap) / s.interval
    const [high, low] = op.mulw(s.rampPpm, steps)
    if (high > 0) {
      return PPM
    }
    const odds: uint64 = s.oddsPpm + low
    return odds > PPM ? PPM : odds
  }

  /** Whether `commitRoll` would be accepted now. */
  @abimethod({ readonly: true })
  canCommit(): boolean {
    const s = clone(this.schedule.value)
    const now = Global.latestTimestamp
    if (this.paused.value || this.pending.value.round !== 0 || now < s.start) {
      return false
    }
    if ((s.end !== 0 && now >= s.end) || (s.maxDrops !== 0 && this.drops.value >= s.maxDrops)) {
      return false
    }
    return (now - s.start) / s.interval >= this.nextEpoch.value && now - this.lastDrop.value >= s.minGap
  }

  /** The weight `account` would register with for drop `id` now (0: not eligible). */
  @abimethod({ readonly: true })
  weightOf(id: uint64, account: Account, gateArgs: GateArgs): uint64 {
    return this.weightFor(account, this.mustGetDrop(id), gateArgs)
  }

  @abimethod({ readonly: true })
  getDrop(id: uint64): AirdropDrop {
    return this.mustGetDrop(id)
  }

  @abimethod({ readonly: true })
  getRegistration(id: uint64, account: Account): uint64 {
    return this.registrations({ drop: id, account }).get({ default: 0 })
  }

  @abimethod({ readonly: true })
  getReserved(asset: uint64): uint64 {
    return this.reservedOf(asset)
  }

  @abimethod({ readonly: true })
  getFree(asset: uint64): uint64 {
    return this.freeBalance(asset, 0)
  }

  @abimethod({ readonly: true })
  getState(): AirdropState {
    return {
      admin: this.admin.value,
      paused: this.paused.value,
      lastDrop: this.lastDrop.value,
      nextEpoch: this.nextEpoch.value,
      drops: this.drops.value,
      pending: clone(this.pending.value),
      vrfFailures: this.vrfFailures.value,
    }
  }

  /** Storage a drop of `assets` payout assets adds (paid from the pool's ALGO). */
  @abimethod({ readonly: true })
  dropMbr(assets: uint64): uint64 {
    return DropBaseMBR + DropPerAssetMBR * assets
  }

  @abimethod({ readonly: true })
  registrationMbr(): uint64 {
    return RegistrationMBR
  }
}
