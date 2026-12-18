#!/usr/bin/env node
/**
 * Set the DAO's nine proposal thresholds before `initialize()` (docs/dao-launch/PLAYBOOK.md, step L3).
 *
 * The thresholds decide who can propose (power), how long a vote runs, and what turnout and approval
 * pass it. Before `initialize()` the DAO creator changes them with proposals that execute at once; after
 * it only a passed vote can, and a quorum nobody can reach cannot be lowered. So they are set here, to
 * fit the stake that is actually locked, and checked with `dao:governance-check` before launch.
 *
 * Plans by default; `--confirm-thresholds` creates and executes the UpdateFields proposals as the creator.
 *
 * Usage (from projects/akita-sc):
 *   npm run dao:set-thresholds -- -n testnet --dry-run --sender <creator>
 *   npm run dao:set-thresholds -- -n testnet --confirm-thresholds
 *   npm run dao:set-thresholds -- -n testnet --from thresholds.json --confirm-thresholds
 */
import dotenv from 'dotenv'
import { readFileSync } from 'node:fs'
import type { SDKClient } from 'akita-sdk'
import { ProposalAction, ProposalActionEnum } from 'akita-sdk/dao'
import { parseBaseArgs, runScript, setupContext } from './script-base'
import { DAO_STATE_FULLY_INITIALIZED } from './lib/dao-wallet-plugin-migration'
import {
  describeSettings, LAUNCH_THRESHOLDS, planThresholds, readProposalSettings, runThresholds, SETTINGS_FIELDS,
  type ProposalSettings, type SettingsField,
} from './lib/governance-readiness'
import { comparesPowerInBaseUnits } from './lib/power-units'

/** A JSON file of { "<field>_ps": { fee, power, duration, participation, approval } } with integer values (strings are fine). */
function readTargets(path: string): Partial<Record<SettingsField, ProposalSettings>> {
  const raw = JSON.parse(readFileSync(path, 'utf8')) as Record<string, Record<string, string | number>>
  const out: Partial<Record<SettingsField, ProposalSettings>> = {}
  for (const [field, v] of Object.entries(raw)) {
    if (!SETTINGS_FIELDS.includes(field as SettingsField)) throw new Error(`${field} is not a proposal settings field (${SETTINGS_FIELDS.join(', ')})`)
    const n = (k: string) => { if (v[k] === undefined) throw new Error(`${field}.${k} is missing`); return BigInt(v[k]) }
    out[field as SettingsField] = { fee: n('fee'), power: n('power'), duration: n('duration'), participation: n('participation'), approval: n('approval') }
  }
  return out
}

runScript(async () => {
  const args = process.argv.slice(2)
  const value = (key: string) => { const i = args.indexOf(key); return i < 0 ? undefined : args[i + 1] }
  if (!args.includes('--network') && !args.includes('-n')) throw new Error('An explicit --network is required')
  dotenv.config({ path: `.env.${value('--network') ?? value('-n')}` })
  const options = parseBaseArgs('set-proposal-thresholds.ts', `
  --from <file.json>          Thresholds to set (default: the launch preset in scripts/lib/governance-readiness.ts)
  --confirm-thresholds        Create and execute the UpdateFields proposals (plans only without it)`)
  const ctx = await setupContext(options, { minBalance: 2_000_000n })

  const target = value('--from') ? readTargets(value('--from')!) : LAUNCH_THRESHOLDS
  const g = ctx.dao.client.state.global
  const [current, daoState, actionLimit, daoApp] = await Promise.all([
    readProposalSettings(ctx.dao), g.state(), g.proposalActionLimit(), ctx.algorand.client.algod.getApplicationByID(ctx.dao.appId).do(),
  ])
  const creator = daoApp.params!.creator.toString()
  const changes = planThresholds(current, target)
  console.log(`Proposal thresholds on ${options.network} (DAO ${ctx.dao.appId}, state ${daoState})`)
  for (const c of changes) console.log(`  ${c.field}\n    now:  ${describeSettings(c.current)}\n    sets: ${describeSettings(c.target)}`)
  if (changes.length === 0) { console.log('  Every class already holds these thresholds.'); return }

  const problems: string[] = []
  if (Number(daoState ?? 0) === DAO_STATE_FULLY_INITIALIZED) problems.push('The DAO is initialized: thresholds now change only by vote (npm run dao:vote)')
  if (!comparesPowerInBaseUnits(daoApp.params!.approvalProgram)) problems.push('The DAO still compares power in whole tokens; upgrade it first (rollout B2)')
  const sender = options.dryRun ? (options.sender ?? creator) : ctx.sender
  if (sender !== creator) problems.push(`Only the DAO creator ${creator} can create pre-initialization proposals (sender ${sender})`)
  for (const p of problems) console.log(`  BLOCKED: ${p}`)
  if (problems.length > 0) throw new Error(`${problems.length} problem(s) above`)

  const limit = Number(actionLimit ?? 1n)
  if (options.dryRun || !args.includes('--confirm-thresholds')) {
    // Simulated as the creator, so a value the validator refuses shows up here.
    const actions: ProposalAction<SDKClient>[] = changes.slice(0, limit).map((c) => ({ type: ProposalActionEnum.UpdateFields, field: c.field, value: c.target }))
    const cost = await ctx.dao.proposalCost({ sender, signer: ctx.signer, actions })
    console.log(`\n  The validator accepts the first proposal (${actions.length} action(s)); cost ${cost.total} microALGO.`)
    console.log(`${Math.ceil(changes.length / limit)} proposal(s) would be created. Nothing was sent; pass --confirm-thresholds to send.`)
    return
  }
  const ids = await runThresholds(ctx.algorand, ctx.dao, changes, limit)
  console.log(`\nSet ${changes.length} threshold(s) in proposal(s) ${ids.join(', ')}; each was read back. Next: npm run dao:governance-check`)
})
