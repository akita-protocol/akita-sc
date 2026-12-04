/**
 * The odds of an IntervalAirdrop program (smart_contracts/interval-airdrop), computed exactly.
 *
 * A program rolls at most once per `interval`. A roll is refused while less than `minGap` has passed since
 * the last drop, fires for certain once `maxGap` has passed, and in between fires with
 * `oddsPpm + rampPpm x (whole intervals past minGap)` parts per million. The contract measures the gap from
 * the last drop's commit time; the program starts as if a drop had happened `minGap` before `start`, so the
 * first roll is already eligible.
 *
 * Everything here assumes a keeper that rolls once at the start of every interval. A skipped interval is a
 * roll not taken: it lowers the count and stretches a gap, but never past `maxGap` plus the time until the
 * next roll. The bounds below are hard limits the contract enforces, not probabilities.
 */

export const PPM = 1_000_000n
export const DAY = 86_400n
export const YEAR = 365n * DAY

export type AirdropSchedule = {
  /** seconds between rolls */
  interval: bigint
  /** no drop before this many seconds after the last one */
  minGap: bigint
  /** a roll this many seconds or more after the last drop fires for certain (0: never forced) */
  maxGap: bigint
  /** odds of a roll just past `minGap`, parts per million */
  oddsPpm: bigint
  /** odds added for each whole interval past `minGap`, parts per million */
  rampPpm: bigint
}

/** Odds (ppm) of a roll made `gap` seconds after the last drop. Mirrors `IntervalAirdrop.oddsAt`. */
export function oddsAt(s: AirdropSchedule, gap: bigint): bigint {
  if (gap < s.minGap) return 0n
  if (s.maxGap > 0n && gap >= s.maxGap) return PPM
  const odds = s.oddsPpm + s.rampPpm * ((gap - s.minGap) / s.interval)
  return odds > PPM ? PPM : odds
}

export type DropDistribution = {
  /** rolls in the horizon */
  rolls: number
  /** probability of exactly k drops, index k */
  counts: number[]
  mean: number
  sd: number
  /** the smallest k with P(count <= k) >= q */
  quantile: (q: number) => number
  /** P(lo <= count <= hi) */
  within: (lo: number, hi: number) => number
}

/**
 * Exact distribution of the number of drops in `horizon` seconds, by dynamic programming over (intervals
 * since the last drop, drops so far). Roll e (e = 0, 1, ...) happens at e x interval; the program starts with
 * the last drop `minGap` before roll 0.
 */
export function dropDistribution(s: AirdropSchedule, horizon: bigint): DropDistribution {
  if (s.interval <= 0n) throw new Error('interval must be positive')
  const rolls = Number(horizon / s.interval)
  const offset = Number((s.minGap + s.interval - 1n) / s.interval) // intervals since the virtual last drop at roll 0
  // The odds stop changing once the gap reaches the forced draw, the end of the ramp, or (no ramp) minGap:
  // every longer gap is one state.
  let cap: number
  if (s.maxGap > 0n) cap = Number((s.maxGap + s.interval - 1n) / s.interval)
  else if (s.rampPpm > 0n) cap = offset + Number((PPM - s.oddsPpm + s.rampPpm - 1n) / s.rampPpm)
  else cap = offset
  cap = Math.max(cap, offset, 1)
  const q: number[] = []
  for (let g = 0; g <= cap; g++) q.push(Number(oddsAt(s, BigInt(g) * s.interval)) / Number(PPM))
  // minGap caps the count; without it, counts past 400 are folded into the last bucket.
  const maxCount = s.minGap > 0n ? Math.min(rolls + 1, Number(horizon / s.minGap) + 1) : Math.min(rolls + 1, 400)
  const width = maxCount + 1
  let state = new Float64Array((cap + 1) * width)
  let next = new Float64Array((cap + 1) * width)
  state[offset * width] = 1
  for (let e = 0; e < rolls; e++) {
    next.fill(0)
    for (let g = 0; g <= cap; g++) {
      const p = q[g]
      const stay = Math.min(g + 1, cap) * width
      const row = g * width
      for (let k = 0; k <= maxCount; k++) {
        const v = state[row + k]
        if (v === 0) continue
        if (p > 0) next[width + Math.min(k + 1, maxCount)] += v * p // fired: the next roll is one interval after it
        if (p < 1) next[stay + k] += v * (1 - p)
      }
    }
    const t = state; state = next; next = t
  }
  const counts: number[] = new Array(width).fill(0)
  state.forEach((v, i) => { counts[i % width] += v })
  let last = counts.length
  while (last > 1 && counts[last - 1] < 1e-15) last--
  counts.length = last
  const mean = counts.reduce((acc, p, k) => acc + p * k, 0)
  const sd = Math.sqrt(counts.reduce((acc, p, k) => acc + p * (k - mean) ** 2, 0))
  const quantile = (target: number) => {
    let acc = 0
    for (let k = 0; k < counts.length; k++) { acc += counts[k]; if (acc >= target - 1e-12) return k }
    return counts.length - 1
  }
  const within = (lo: number, hi: number) => counts.slice(lo, hi + 1).reduce((a, b) => a + b, 0)
  return { rolls, counts, mean, sd, quantile, within }
}

/** Expected gap between drops, in seconds, for a keeper that rolls every interval. */
export function meanGap(s: AirdropSchedule): number {
  const first = (s.minGap + s.interval - 1n) / s.interval
  let survive = 1
  let mean = 0
  for (let g = first; ; g++) {
    const p = Number(oddsAt(s, g * s.interval)) / Number(PPM)
    mean += survive * p * Number(g * s.interval)
    survive *= 1 - p
    if (survive < 1e-15 || (s.maxGap === 0n && g > first + 1_000_000n)) break
  }
  return mean
}

/**
 * Hard limits on drops in any window of `window` seconds, from minGap and maxGap alone. `maxGapSlack` is
 * how late after maxGap the forcing roll can come (one interval with a punctual keeper).
 */
export function windowBounds(s: AirdropSchedule, window: bigint, maxGapSlack = s.interval): { min: number; max: number | undefined } {
  const max = s.minGap > 0n ? Number(window / s.minGap) + 1 : undefined
  const longest = s.maxGap > 0n ? s.maxGap + maxGapSlack : 0n
  const min = longest > 0n ? Number(window / longest) : 0
  return { min, max }
}

/** The constant odds (ramp 0) that give `target` expected drops in `horizon`, to the nearest ppm. */
export function solveOdds(s: Omit<AirdropSchedule, 'oddsPpm' | 'rampPpm'>, target: number, horizon: bigint): bigint {
  let lo = 1n
  let hi = PPM
  while (lo < hi) {
    const mid = (lo + hi) / 2n
    if (dropDistribution({ ...s, oddsPpm: mid, rampPpm: 0n }, horizon).mean < target) lo = mid + 1n
    else hi = mid
  }
  const below = dropDistribution({ ...s, oddsPpm: lo - 1n, rampPpm: 0n }, horizon).mean
  const at = dropDistribution({ ...s, oddsPpm: lo, rampPpm: 0n }, horizon).mean
  return Math.abs(below - target) < Math.abs(at - target) ? lo - 1n : lo
}

/**
 * The schedule this repository recommends for a "~20 drops in 10 years, 1 to 3 a year" program: daily
 * rolls, no drop within 122 days of the last (so no 365-day window holds 4), a certain drop 364 days after
 * the last (so with a daily keeper no 365-day window holds 0), and constant odds in between solved for
 * 20 expected drops in 10 years.
 */
export const RECOMMENDED_SCHEDULE: AirdropSchedule = {
  interval: DAY,
  minGap: 122n * DAY,
  maxGap: 364n * DAY,
  oddsPpm: 15_403n,
  rampPpm: 0n,
}
