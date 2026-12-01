/**
 * The interval airdrop odds (docs/interval-airdrop/SPEC.md): the recommended schedule gives about 20
 * drops in 10 years, never fewer than 1 or more than 3 in any 365 days, and the contract's odds curve.
 */
import { describe, expect, test } from 'vitest'
import { DAY, dropDistribution, meanGap, oddsAt, PPM, RECOMMENDED_SCHEDULE, solveOdds, windowBounds, YEAR } from '../scripts/lib/airdrop-odds'
import { AIRDROP_PROGRAMS, BONES_TOKEN, bonesCommitted, programArgs } from '../scripts/lib/airdrop-programs'

const TEN_YEARS = 10n * YEAR

describe('interval airdrop odds', () => {
  test('the recommended schedule: 20 expected drops in 10 years, 99% between 17 and 23', () => {
    const d = dropDistribution(RECOMMENDED_SCHEDULE, TEN_YEARS)
    expect(d.mean).toBeGreaterThan(19.9)
    expect(d.mean).toBeLessThan(20.1)
    expect(d.within(17, 23)).toBeGreaterThan(0.98)
    expect(d.within(15, 25)).toBeGreaterThan(0.999)
    expect(d.quantile(0.01)).toBeGreaterThanOrEqual(17)
    expect(d.quantile(0.99)).toBeLessThanOrEqual(23)
    expect(d.counts.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9)
  })

  test('every 365-day window holds 1 to 3 drops', () => {
    expect(windowBounds(RECOMMENDED_SCHEDULE, YEAR)).toEqual({ min: 1, max: 3 })
    const year = dropDistribution(RECOMMENDED_SCHEDULE, YEAR)
    expect(year.counts[0]).toBe(0)
    expect(year.within(1, 3)).toBeCloseTo(1, 9)
  })

  test('solving for 20 drops gives the recommended odds', () => {
    expect(solveOdds({ interval: RECOMMENDED_SCHEDULE.interval, minGap: RECOMMENDED_SCHEDULE.minGap, maxGap: RECOMMENDED_SCHEDULE.maxGap }, 20, TEN_YEARS)).toBe(RECOMMENDED_SCHEDULE.oddsPpm)
    const gap = meanGap(RECOMMENDED_SCHEDULE)
    expect(gap / Number(DAY)).toBeGreaterThan(175)
    expect(gap / Number(DAY)).toBeLessThan(195)
  })

  test('without the rails the same mean is far looser, and a dry year is likely', () => {
    const memoryless = { interval: DAY, minGap: 0n, maxGap: 0n, oddsPpm: 5_479n, rampPpm: 0n }
    const d = dropDistribution(memoryless, TEN_YEARS)
    expect(d.mean).toBeGreaterThan(19.9)
    expect(d.mean).toBeLessThan(20.1)
    expect(d.within(17, 23)).toBeLessThan(0.6)
    expect(dropDistribution(memoryless, YEAR).counts[0]).toBeGreaterThan(0.1)
  })

  test('the odds curve: none before minGap, the base rate between, certain at maxGap, ramp capped at PPM', () => {
    const s = RECOMMENDED_SCHEDULE
    expect(oddsAt(s, s.minGap - 1n)).toBe(0n)
    expect(oddsAt(s, s.minGap)).toBe(s.oddsPpm)
    expect(oddsAt(s, s.maxGap - 1n)).toBe(s.oddsPpm)
    expect(oddsAt(s, s.maxGap)).toBe(PPM)
    const ramped = { ...s, rampPpm: 1_000n }
    expect(oddsAt(ramped, s.minGap + 10n * DAY)).toBeGreaterThan(s.oddsPpm)
    expect(oddsAt(ramped, 100n * YEAR)).toBe(PPM)
  })
})

describe('launch airdrop programs', () => {
  test('each escrow commits no more BONES than it holds, and the AKTA allocation is exactly spent', () => {
    const held: Record<string, bigint> = { bones_akta: 100_000_000n * BONES_TOKEN, bones_nft: 100_000_000n * BONES_TOKEN, bones_gov: 200_000_000n * BONES_TOKEN }
    const committed = bonesCommitted()
    for (const [escrow, amount] of committed) expect(amount).toBeLessThanOrEqual(held[escrow])
    expect(committed.get('bones_akta')).toBe(100_000_000n * BONES_TOKEN)
  })

  test('the random programs use the recommended odds and stop at 20 drops; the creation args are valid', () => {
    for (const p of AIRDROP_PROGRAMS) {
      if (p.key === 'akta' || p.key === 'nft') {
        expect(p.schedule).toMatchObject({ ...RECOMMENDED_SCHEDULE, maxDrops: 20n })
        expect(p.payouts[0][2] * 20n).toBe(p.budget)
      }
      const args = programArgs(p, { akta: 1n, bones: 2n, usdc: 3n, nftGate: 4n }, 200n * DAY)
      expect(args.schedule.interval).toBeGreaterThan(0n)
      expect(args.schedule.start).toBeGreaterThanOrEqual(args.schedule.minGap)
      expect(args.schedule.oddsPpm > 0n || args.schedule.maxGap > 0n).toBe(true)
      expect(args.weightRule.mode === 3n ? args.weightRule.gate !== 0n || args.weightRule.minVotes > 0n : args.weightRule.assetA !== 0n).toBe(true)
      expect(args.payouts.length).toBeGreaterThan(0)
      expect(args.payouts.length).toBeLessThanOrEqual(4)
    }
    expect(() => programArgs(AIRDROP_PROGRAMS.find((p) => p.key === 'nft')!, { akta: 1n, bones: 2n, usdc: 3n }, 200n * DAY)).toThrow(/NFT gate/)
  })
})
