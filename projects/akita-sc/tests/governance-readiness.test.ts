/**
 * The launch governance check (docs/dao-launch/PLAYBOOK.md): who can propose and whether a quorum is
 * reachable, with the DAO's own power and weight rules, and the threshold plan for `dao:set-thresholds`.
 */
import { describe, expect, test } from 'vitest'
import {
  assessGovernance, DAY, LAUNCH_THRESHOLDS, lockedThrough, PERCENT, planThresholds, SETTINGS_FIELDS, TOKEN, WEEK,
  type Locks, type ProposalSettings, type SettingsField,
} from '../scripts/lib/governance-readiness'

const AKTA = 1n
const BONES = 2n
const NOW = 1_800_000_000n

/** `n` accounts each locking `tokens` of both assets for `days` days and 12 hours. */
const pairs = (locks: Locks, n: number, tokens: bigint, days: bigint, prefix = 'a', bonesTokens = tokens) => {
  for (let i = 0; i < n; i++) {
    const expiration = NOW + days * DAY + DAY / 2n
    locks.set(`${prefix}${i}`, new Map([
      [AKTA, { amount: tokens * TOKEN, lastUpdate: NOW, expiration }],
      [BONES, { amount: bonesTokens * TOKEN, lastUpdate: NOW, expiration }],
    ]))
  }
  return locks
}
const all = (s: ProposalSettings) => Object.fromEntries(SETTINGS_FIELDS.map((f) => [f, s])) as Record<SettingsField, ProposalSettings>

describe('governance readiness', () => {
  test('power and weight follow the DAO: days left capped at a year, nothing under a week or ending in the vote', () => {
    const lock = (days: bigint) => ({ amount: 365n * TOKEN, lastUpdate: NOW, expiration: NOW + days * DAY + 1n })
    expect(lockedThrough(lock(400n), NOW, NOW + WEEK)).toEqual({ power: 365n * TOKEN, weight: 365n * TOKEN })
    expect(lockedThrough(lock(100n), NOW, NOW + WEEK)).toEqual({ power: 100n * TOKEN, weight: 365n * TOKEN })
    // a week less a second: weight for quorum, no power
    expect(lockedThrough({ ...lock(7n), expiration: NOW + WEEK - 1n }, NOW, NOW)).toEqual({ power: 0n, weight: 365n * TOKEN })
    expect(lockedThrough(lock(3n), NOW, NOW + 4n * DAY)).toEqual({ power: 0n, weight: 0n })
    expect(lockedThrough(undefined, NOW, NOW)).toEqual({ power: 0n, weight: 0n })
  })

  test('nothing locked: blocked on every class (today\'s MainNet and TestNet)', () => {
    const report = assessGovernance(new Map(), AKTA, BONES, LAUNCH_THRESHOLDS, NOW)
    expect(report.voters).toBe(0)
    expect(report.problems).toEqual(['No account has governance power: nobody has both AKTA and BONES locked with a week or more left'])
    expect(report.classes.every((c) => c.proposers === 0 && c.holdersForQuorum === undefined)).toBe(true)
  })

  test('one-sided locks give no power: AKTA alone cannot govern', () => {
    const locks: Locks = new Map([['a', new Map([[AKTA, { amount: 1_000_000n * TOKEN, lastUpdate: NOW, expiration: NOW + 400n * DAY }]])]])
    const report = assessGovernance(locks, AKTA, BONES, LAUNCH_THRESHOLDS, NOW)
    expect(report.voters).toBe(0)
    expect(report.lockedStake).toBe(0n)
    expect(report.problems.length).toBeGreaterThan(0)
  })

  test('a healthy launch: many paired lockers clear every class with no problems', () => {
    const locks = pairs(new Map(), 200, 60_000n, 400n)
    const report = assessGovernance(locks, AKTA, BONES, LAUNCH_THRESHOLDS, NOW)
    expect(report.problems).toEqual([])
    expect(report.warnings).toEqual([])
    expect(report.voters).toBe(200)
    expect(report.lockedStake).toBe(200n * 60_000n * TOKEN)
    const upgrade = report.classes.find((c) => c.field === 'upgrade_app_ps')!
    expect(upgrade.proposers).toBe(200)
    expect(upgrade.holdersForQuorum).toBe(60) // 30% of 200 equal holders
    expect(report.classes.find((c) => c.field === 'update_fields_ps')!.holdersForQuorum).toBe(40)
  })

  test('short locks cannot propose: power decays with days left', () => {
    // 20,000 tokens for 100 days: power 5,479 < the 10,000 routine threshold
    const locks = pairs(new Map(), 50, 20_000n, 100n)
    const report = assessGovernance(locks, AKTA, BONES, LAUNCH_THRESHOLDS, NOW)
    expect(report.classes.every((c) => c.proposers === 0)).toBe(true)
    expect(report.problems.some((p) => /update_fields_ps: no account has the/.test(p))).toBe(true)
  })

  test('a whale is flagged: one holder reaches quorum alone', () => {
    const locks = pairs(pairs(new Map(), 1, 5_000_000n, 400n, 'whale'), 20, 20_000n, 400n)
    const report = assessGovernance(locks, AKTA, BONES, LAUNCH_THRESHOLDS, NOW)
    expect(report.problems).toEqual([])
    expect(report.largestShare).toBeGreaterThan(90n * PERCENT)
    expect(report.warnings.some((w) => /1 holder\(s\) alone reach quorum/.test(w))).toBe(true)
    expect(report.warnings.some((w) => /largest holder has/.test(w))).toBe(true)
  })

  test('the deployed 80% quorum is unreachable when a quarter of stake is unpaired', () => {
    // 100 paired lockers, plus BONES locked by others with no AKTA: the denominator is min(totals), and
    // unpaired stake never votes.
    const locks = pairs(new Map(), 100, 10_000n, 400n, 'p', 10_000n)
    for (let i = 0; i < 100; i++) locks.get(`p${i}`)!.set(AKTA, { amount: 14_000n * TOKEN, lastUpdate: NOW, expiration: NOW + 400n * DAY })
    for (let i = 0; i < 40; i++) locks.set(`b${i}`, new Map([[BONES, { amount: 10_000n * TOKEN, lastUpdate: NOW, expiration: NOW + 400n * DAY }]]))
    const strict = all({ fee: 10_000_000n, power: 1_000n * TOKEN, duration: 7n * DAY, participation: 80n * PERCENT, approval: 60n * PERCENT })
    const report = assessGovernance(locks, AKTA, BONES, strict, NOW)
    // locked AKTA 1.4M, BONES 1.4M -> quorum 1.12M; paired weight is only 1.0M
    expect(report.lockedStake).toBe(1_400_000n * TOKEN)
    expect(report.classes.every((c) => c.holdersForQuorum === undefined)).toBe(true)
    expect(report.problems.some((p) => /cannot reach the 80% quorum/.test(p))).toBe(true)
    expect(report.warnings.some((w) => /rarely met/.test(w))).toBe(true)
    // the launch quorums are reachable on the same stake (though 10,000-token lockers can only propose routine changes)
    const launch = assessGovernance(locks, AKTA, BONES, LAUNCH_THRESHOLDS, NOW)
    expect(launch.classes.every((c) => c.holdersForQuorum !== undefined)).toBe(true)
    expect(launch.problems.every((p) => /no account has the/.test(p))).toBe(true)
    expect(launch.classes.find((c) => c.field === 'update_fields_ps')!.proposers).toBe(100)
  })

  test('launch thresholds are valid DAO settings, strictest for upgrades', () => {
    for (const f of SETTINGS_FIELDS) {
      const s = LAUNCH_THRESHOLDS[f]
      expect(s.participation).toBeGreaterThan(1_000n)
      expect(s.participation).toBeLessThanOrEqual(100_000n)
      expect(s.approval).toBeGreaterThan(1_000n)
      expect(s.power).toBeGreaterThan(0n)
      expect(s.duration).toBeGreaterThan(0n)
      expect(LAUNCH_THRESHOLDS.upgrade_app_ps.power).toBeGreaterThanOrEqual(s.power)
      expect(LAUNCH_THRESHOLDS.upgrade_app_ps.participation).toBeGreaterThanOrEqual(s.participation)
    }
  })

  test('the threshold plan lists only the classes that change', () => {
    const current = { ...LAUNCH_THRESHOLDS, update_fields_ps: { ...LAUNCH_THRESHOLDS.update_fields_ps, power: 200n } }
    expect(planThresholds(LAUNCH_THRESHOLDS, LAUNCH_THRESHOLDS)).toEqual([])
    const plan = planThresholds(current, LAUNCH_THRESHOLDS)
    expect(plan.map((c) => c.field)).toEqual(['update_fields_ps'])
    expect(plan[0].target.power).toBe(10_000n * TOKEN)
  })
})
