import { Account, uint64 } from '@algorandfoundation/algorand-typescript'

/**
 * When a program may roll and how likely a roll is to fire. Times are unix seconds, odds are parts per
 * million. See `IntervalAirdrop.oddsAt` and `docs/interval-airdrop/SPEC.md` for the math.
 */
export type AirdropSchedule = {
  /** the first roll may be committed at this time; epochs count from here */
  start: uint64
  /** one roll per `interval` seconds at most */
  interval: uint64
  /** a roll is refused until this many seconds after the last drop */
  minGap: uint64
  /** a roll committed this many seconds or more after the last drop fires for certain (0: never forced) */
  maxGap: uint64
  /** odds of a roll just past `minGap` */
  oddsPpm: uint64
  /** odds added for each whole interval past `minGap` (0: constant odds) */
  rampPpm: uint64
  /** no roll may be committed at or after this time (0: no end) */
  end: uint64
  /** no roll may be committed once this many drops have fired (0: no cap) */
  maxDrops: uint64
}

/** How long each drop takes registrations, then claims. Both in seconds, both > 0. */
export type AirdropWindows = {
  /** registrations are taken from the fire until `firedTs + registration` */
  registration: uint64
  /** claims are taken after registration ends, until `registrationEnd + claim` */
  claim: uint64
}

/**
 * Who may register for a drop and with what weight.
 *
 * mode LOCK: LOCK stakes in `assetA` (and `assetB` when set; the smaller weight counts, as in the DAO).
 *   A lock counts only if it was last changed at or before the roll's commit and has at least
 *   `minLockRemaining` seconds left when the drop fires. With `timeWeighted` the weight is
 *   amount x min(days left at the fire, 365) / 365, the DAO's voting power; otherwise the amount.
 * mode HEARTBEAT: holdings sampled by Staking's heartbeat manager. The weight is the smallest of the
 *   account's samples taken at or before the commit (held + hard + lock), over `assetA` (and `assetB`).
 *   The heartbeat ring holds four samples, so register within a few hours of the fire (a keeper can
 *   register everyone).
 * mode ONE: every eligible account weighs 1 (for example, NFT holders through a gate).
 *
 * `gate` (Gate v2 id, 0: none) and `minVotes` / `voteWithin` (the DAO's participation record, 0: none)
 * filter eligibility in every mode.
 */
export type AirdropWeightRule = {
  mode: uint64
  assetA: uint64
  assetB: uint64
  timeWeighted: boolean
  minLockRemaining: uint64
  gate: uint64
  minVotes: uint64
  voteWithin: uint64
}

/** What a drop pays in one asset (0 = ALGO). FIXED pays `value` base units, BPS pays value/10,000 of the free balance. */
export type AirdropPayout = {
  asset: uint64
  mode: uint64
  value: uint64
}

/** A committed roll waiting for its beacon round. `round` 0: none. */
export type PendingRoll = {
  round: uint64
  ts: uint64
  epoch: uint64
}

export type AirdropDrop = {
  /** when the roll that fired was committed: locks changed after it do not count */
  commitTs: uint64
  /** when the roll fired (revealed) */
  firedTs: uint64
  registrationEnd: uint64
  claimEnd: uint64
  /** sum of registered weights */
  totalWeight: uint64
  /** registrations not yet claimed or pruned */
  registrants: uint64
  closed: boolean
  assets: uint64[]
  amounts: uint64[]
  paid: uint64[]
}

export type RegistrationKey = {
  drop: uint64
  account: Account
}

export type AirdropState = {
  admin: Account
  paused: boolean
  lastDrop: uint64
  nextEpoch: uint64
  drops: uint64
  pending: PendingRoll
  vrfFailures: uint64
}
