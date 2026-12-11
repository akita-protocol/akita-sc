#!/usr/bin/env node
/**
 * Can stakers govern the DAO? Read-only (docs/dao-launch/PLAYBOOK.md, steps L4 and P1).
 *
 * Reads every AKTA and BONES lock from the Staking app and the DAO's nine proposal thresholds, and reports
 * how many accounts can propose in each class, how many holders a quorum takes, and anything that would
 * leave the DAO unable to pass a vote. Exits non-zero when something blocks governance, so the launch can
 * be gated on it. `--thresholds launch` judges the launch preset instead of what the DAO holds now.
 *
 * Usage (from projects/akita-sc):
 *   npm run dao:governance-check -- -n mainnet
 *   npm run dao:governance-check -- -n testnet --thresholds launch --top 20
 */
import dotenv from 'dotenv'
import { parseBaseArgs, runScript, setupContext } from './script-base'
import { assessGovernance, describeGovernance, LAUNCH_THRESHOLDS, readLocks, readProposalSettings } from './lib/governance-readiness'

runScript(async () => {
  const args = process.argv.slice(2)
  const value = (key: string) => { const i = args.indexOf(key); return i < 0 ? undefined : args[i + 1] }
  if (!args.includes('--network') && !args.includes('-n')) throw new Error('An explicit --network is required')
  dotenv.config({ path: `.env.${value('--network') ?? value('-n')}` })
  // Read-only: never load a key.
  if (!args.includes('--dry-run')) process.argv.push('--dry-run')
  const options = parseBaseArgs('dao-governance-check.ts', `
  --thresholds <now|launch>   Judge the DAO's thresholds (default) or the launch preset
  --top <n>                   List the n largest holders`)
  const ctx = await setupContext(options, { minBalance: 0n })

  const g = ctx.dao.client.state.global
  const [assets, apps, settings] = await Promise.all([g.akitaAssets(), g.akitaAppList(), readProposalSettings(ctx.dao)])
  const akta = assets?.akta ?? 0n
  const bones = assets?.bones ?? 0n
  const staking = apps?.staking ?? 0n
  if (akta === 0n || bones === 0n || staking === 0n) throw new Error(`The DAO does not name both governance assets and a staking app (akta ${akta}, bones ${bones}, staking ${staking})`)

  const { lastRound } = await ctx.algorand.client.algod.status().do()
  const now = BigInt((await ctx.algorand.client.algod.block(lastRound).do()).block.header.timestamp)
  const locks = await readLocks(ctx.algorand, staking, [akta, bones])
  const which = value('--thresholds') ?? 'now'
  const report = assessGovernance(locks, akta, bones, which === 'launch' ? LAUNCH_THRESHOLDS : settings, now)

  console.log(`Governance on ${options.network} (DAO ${ctx.dao.appId}, staking ${staking}, AKTA ${akta}, BONES ${bones}), ${which === 'launch' ? 'launch preset' : 'thresholds the DAO holds'}, at ${new Date(Number(now) * 1000).toISOString()}`)
  for (const line of describeGovernance(report)) console.log(`  ${line}`)
  const top = Number(value('--top') ?? 0)
  for (const h of report.holders.slice(0, top)) console.log(`  ${h.address} power ${(Number(h.power) / 1e6).toLocaleString('en-US')} weight ${(Number(h.weight) / 1e6).toLocaleString('en-US')}`)
  if (report.problems.length > 0) {
    console.log(`\nStakers cannot govern yet: ${report.problems.length} problem(s). Do not initialize().`)
    process.exitCode = 2
  } else console.log('\nStakers can propose in every class and every quorum is reachable.')
})
