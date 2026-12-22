#!/usr/bin/env node
/**
 * Dial in an IntervalAirdrop schedule (docs/interval-airdrop/SPEC.md). Offline: no network, no keys.
 *
 * Prints the exact distribution of the number of drops over a horizon, the mean gap, and the hard
 * per-window bounds, for a schedule given in days and parts per million. With `--target <n>` it solves
 * for the constant odds that give n expected drops over the horizon.
 *
 * Usage (from projects/akita-sc):
 *   npm run airdrop:odds                                  # the recommended schedule
 *   npm run airdrop:odds -- --min-gap 122 --max-gap 364 --target 20 --years 10
 *   npm run airdrop:odds -- --interval 1 --min-gap 90 --max-gap 300 --odds 12000 --ramp 50
 */
import { DAY, dropDistribution, meanGap, PPM, RECOMMENDED_SCHEDULE, solveOdds, windowBounds, YEAR, type AirdropSchedule } from './lib/airdrop-odds'

const args = process.argv.slice(2)
const value = (key: string) => { const i = args.indexOf(key); return i < 0 ? undefined : args[i + 1] }
if (args.includes('--help') || args.includes('-h')) {
  console.log(`Options (days unless noted):
  --interval <days>   time between rolls (default 1)
  --min-gap <days>    no drop sooner than this after the last (default 122)
  --max-gap <days>    a roll this long after the last drop always fires; 0 = never forced (default 364)
  --odds <ppm>        odds of each roll past min-gap, parts per million (default 15403)
  --ramp <ppm>        odds added per interval past min-gap (default 0)
  --years <n>         horizon (default 10)
  --target <n>        solve --odds for n expected drops over the horizon
  --window <days>     the window for hard bounds (default 365)`)
  process.exit(0)
}
const days = (key: string, fallback: bigint) => (value(key) === undefined ? fallback : BigInt(Math.round(Number(value(key)) * 86_400)))
const base: AirdropSchedule = {
  interval: days('--interval', RECOMMENDED_SCHEDULE.interval),
  minGap: days('--min-gap', RECOMMENDED_SCHEDULE.minGap),
  maxGap: days('--max-gap', RECOMMENDED_SCHEDULE.maxGap),
  oddsPpm: value('--odds') ? BigInt(value('--odds')!) : RECOMMENDED_SCHEDULE.oddsPpm,
  rampPpm: value('--ramp') ? BigInt(value('--ramp')!) : RECOMMENDED_SCHEDULE.rampPpm,
}
const years = Number(value('--years') ?? 10)
const horizon = BigInt(Math.round(years * Number(YEAR)))
const windowLength = days('--window', YEAR)
if (value('--target')) {
  base.oddsPpm = solveOdds(base, Number(value('--target')), horizon)
  base.rampPpm = 0n
  console.log(`Solved: ${base.oddsPpm} ppm per roll gives ${value('--target')} expected drops in ${years} years`)
}

const d = dropDistribution(base, horizon)
const bounds = windowBounds(base, windowLength)
const fmtDays = (s: bigint | number) => `${(Number(s) / Number(DAY)).toFixed(1)} days`
console.log(`Schedule: roll every ${fmtDays(base.interval)}, min gap ${fmtDays(base.minGap)}, max gap ${base.maxGap === 0n ? 'none' : fmtDays(base.maxGap)}, ` +
  `odds ${base.oddsPpm} ppm (${(Number(base.oddsPpm) / Number(PPM) * 100).toFixed(3)}%)${base.rampPpm > 0n ? ` + ${base.rampPpm} ppm per interval` : ''}`)
console.log(`Over ${years} years (${d.rolls} rolls): mean ${d.mean.toFixed(3)} drops, sd ${d.sd.toFixed(3)}, ` +
  `1%/50%/99% at ${d.quantile(0.01)}/${d.quantile(0.5)}/${d.quantile(0.99)}`)
console.log(`Mean gap ${fmtDays(meanGap(base))}; every ${fmtDays(windowLength)} window holds ${bounds.min} to ${bounds.max ?? 'unbounded'} drop(s)`)
console.log('Distribution (count: probability):')
for (const [k, p] of d.counts.entries()) if (p >= 1e-4) console.log(`  ${String(k).padStart(3)}: ${(p * 100).toFixed(2).padStart(6)}%  ${'#'.repeat(Math.round(p * 100))}`)
