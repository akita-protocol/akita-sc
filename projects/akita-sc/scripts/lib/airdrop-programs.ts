/**
 * The IntervalAirdrop programs of the drop-first launch (docs/dao-launch/PLAYBOOK.md and
 * docs/dao-launch/REVENUE-DISTRIBUTIONS.md). Each is one IntervalAirdrop app whose admin is the DAO-wallet
 * escrow that funds it, driven through the IntervalAirdropPlugin. Amounts are BONES base units (6 decimals).
 *
 * The BONES escrows held on MainNet on 2026-12-01 (read-only): bones_dau 200M, bones_gov 200M,
 * bones_public 150M, bones_akta 100M, bones_nft 100M, bones_team 100M, bones_event 100M, bones_liquidity 50M.
 */
import { DAY, PPM, RECOMMENDED_SCHEDULE, YEAR } from './airdrop-odds'

export const BONES_TOKEN = 1_000_000n

export const WEIGHT_LOCK = 1n
export const WEIGHT_HEARTBEAT = 2n
export const WEIGHT_ONE = 3n
export const PAYOUT_FIXED = 1n
export const PAYOUT_BPS = 2n

export type ProgramSchedule = { interval: bigint; minGap: bigint; maxGap: bigint; oddsPpm: bigint; rampPpm: bigint; end: bigint; maxDrops: bigint }
export type ProgramWeightRule = { mode: bigint; assetA: bigint; assetB: bigint; timeWeighted: boolean; minLockRemaining: bigint; gate: bigint; minVotes: bigint; voteWithin: bigint }
/** asset, mode, value; asset 0 is ALGO, and `bones`/`akta` are filled in per network */
export type ProgramPayout = [asset: 'bones' | 'akta' | 'usdc' | 'algo', mode: bigint, value: bigint]

export type AirdropProgram = {
  key: string
  /** the DAO-wallet escrow that funds the program and is its admin */
  escrow: string
  summary: string
  schedule: ProgramSchedule
  windows: { registration: bigint; claim: bigint }
  weight: Omit<ProgramWeightRule, 'assetA' | 'assetB' | 'gate'> & { assets: ('akta' | 'bones')[]; gate?: 'nft' }
  payouts: ProgramPayout[]
  /** BONES the program can pay at most over its life (undefined: a share of whatever arrives) */
  budget?: bigint
}

const certain = (interval: bigint, maxDrops: bigint): ProgramSchedule => ({ interval, minGap: 0n, maxGap: 0n, oddsPpm: PPM, rampPpm: 0n, end: 0n, maxDrops })
const random = (maxDrops: bigint): ProgramSchedule => ({ ...RECOMMENDED_SCHEDULE, end: 0n, maxDrops })

export const GENESIS_BONES = 20_000_000n * BONES_TOKEN

export const AIRDROP_PROGRAMS: AirdropProgram[] = [
  {
    key: 'genesis',
    escrow: 'bones_akta',
    summary: 'One drop, announced ahead: BONES pro rata to AKTA locked (time-weighted) before the roll. Gives AKTA lockers the BONES half of the governance pair.',
    schedule: certain(DAY, 1n),
    windows: { registration: 7n * DAY, claim: 60n * DAY },
    weight: { mode: WEIGHT_LOCK, assets: ['akta'], timeWeighted: true, minLockRemaining: 30n * DAY, minVotes: 0n, voteWithin: 0n },
    payouts: [['bones', PAYOUT_FIXED, GENESIS_BONES]],
    budget: GENESIS_BONES,
  },
  {
    key: 'akta',
    escrow: 'bones_akta',
    summary: 'Random drops to AKTA holders, about 20 in 10 years and always 1 to 3 a year; weight is the least AKTA held across recent heartbeats.',
    schedule: random(20n),
    windows: { registration: 3n * DAY, claim: 30n * DAY },
    weight: { mode: WEIGHT_HEARTBEAT, assets: ['akta'], timeWeighted: false, minLockRemaining: 0n, minVotes: 0n, voteWithin: 0n },
    payouts: [['bones', PAYOUT_FIXED, 4_000_000n * BONES_TOKEN]],
    budget: 80_000_000n * BONES_TOKEN,
  },
  {
    key: 'nft',
    escrow: 'bones_nft',
    summary: 'Random drops to Akita NFT holders on the same schedule; one share per account that passes the NFT gate.',
    schedule: random(20n),
    windows: { registration: 3n * DAY, claim: 30n * DAY },
    weight: { mode: WEIGHT_ONE, assets: [], timeWeighted: false, minLockRemaining: 0n, minVotes: 0n, voteWithin: 0n, gate: 'nft' },
    payouts: [['bones', PAYOUT_FIXED, 5_000_000n * BONES_TOKEN]],
    budget: 100_000_000n * BONES_TOKEN,
  },
  {
    key: 'gov',
    escrow: 'bones_gov',
    summary: 'Monthly, certain: BONES to locked AKTA+BONES pairs (time-weighted, like voting power) that voted in the last 90 days. 120 months.',
    schedule: certain(30n * DAY, 120n),
    windows: { registration: 5n * DAY, claim: 30n * DAY },
    weight: { mode: WEIGHT_LOCK, assets: ['akta', 'bones'], timeWeighted: true, minLockRemaining: 7n * DAY, minVotes: 1n, voteWithin: 90n * DAY },
    payouts: [['bones', PAYOUT_FIXED, 1_666_666n * BONES_TOKEN]],
    budget: 120n * 1_666_666n * BONES_TOKEN,
  },
  {
    key: 'revenue',
    escrow: 'rec_gov',
    summary: 'Weekly, certain: all of rec_gov\'s ALGO, USDC and AKTA to locked AKTA+BONES pairs, time-weighted. The on-chain "revenue to locked stakers".',
    schedule: certain(7n * DAY, 0n),
    windows: { registration: 2n * DAY, claim: 21n * DAY },
    weight: { mode: WEIGHT_LOCK, assets: ['akta', 'bones'], timeWeighted: true, minLockRemaining: 7n * DAY, minVotes: 0n, voteWithin: 0n },
    payouts: [['algo', PAYOUT_BPS, 10_000n], ['usdc', PAYOUT_BPS, 10_000n], ['akta', PAYOUT_BPS, 10_000n]],
  },
]

export type ProgramIds = { akta: bigint; bones: bigint; usdc: bigint; nftGate?: bigint }

/** The arguments of IntervalAirdrop.create for `program`, starting at `start` (unix seconds). */
export function programArgs(program: AirdropProgram, ids: ProgramIds, start: bigint) {
  const asset = (a: 'akta' | 'bones' | 'usdc' | 'algo') => (a === 'algo' ? 0n : ids[a])
  const [assetA = 0n, assetB = 0n] = program.weight.assets.map(asset)
  if (program.weight.gate === 'nft' && !ids.nftGate) throw new Error(`The ${program.key} program needs the NFT gate's app id (--nft-gate)`)
  // The contract measures the first gap from start - minGap, so start must be at least minGap.
  if (start < program.schedule.minGap) throw new Error('start is before minGap')
  return {
    schedule: { start, ...program.schedule },
    windows: program.windows,
    weightRule: {
      mode: program.weight.mode, assetA, assetB, timeWeighted: program.weight.timeWeighted, minLockRemaining: program.weight.minLockRemaining,
      gate: program.weight.gate === 'nft' ? ids.nftGate! : 0n, minVotes: program.weight.minVotes, voteWithin: program.weight.voteWithin,
    },
    payouts: program.payouts.map(([a, mode, value]) => [asset(a), mode, value] as [bigint, bigint, bigint]),
  }
}

/** The total BONES each escrow commits across all programs. */
export function bonesCommitted(programs = AIRDROP_PROGRAMS): Map<string, bigint> {
  const out = new Map<string, bigint>()
  for (const p of programs) if (p.budget) out.set(p.escrow, (out.get(p.escrow) ?? 0n) + p.budget)
  return out
}

export const TEN_YEARS = 10n * YEAR
