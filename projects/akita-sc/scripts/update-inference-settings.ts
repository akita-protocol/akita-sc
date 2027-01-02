#!/usr/bin/env node
/**
 * Change InferenceNetwork's settings through the DAO: one ExecutePlugin proposal that runs
 * InferencePlugin.setSettings from the DAO's wallet, then a read back.
 *
 *   --settle-window  seconds a provider has to settle a ticket before anyone can refund it (300 to 604800)
 *   --unbond-delay   seconds between a provider starting to unbond and taking its bond (14 days to a year)
 *
 * A value left out keeps what the network stores, and so does open registration, which this never
 * changes. Only tickets opened after it use a new settle window.
 *
 * Needs the DAO creator's key, a DAO that is not initialized and the DAO wallet's execution-key grant of
 * InferencePlugin (install:inference-admin-grant). Without --confirm it sends nothing: it simulates the
 * same setSettings call from the DAO wallet's address.
 *
 * Usage (from projects/akita-sc):
 *   npm run update:inference-settings -- -n testnet --settle-window 21600 --dry-run --sender <DAO creator>
 *   npm run update:inference-settings -- -n testnet --settle-window 21600 --confirm
 */
import { parseBaseArgs, runScript, setupContext } from './script-base'
import { updateInferenceSettings } from './lib/inference-settings'

const DAY = 86_400n

runScript(async () => {
  const args = process.argv.slice(2)
  const whole = (flag: string, min: bigint, max: bigint): bigint | undefined => {
    const at = args.indexOf(flag)
    if (at < 0) return undefined
    const raw = (args[at + 1] ?? '').replaceAll('_', '')
    if (!/^\d+$/.test(raw)) throw new Error(`${flag} takes a whole number of seconds`)
    const value = BigInt(raw)
    if (value < min || value > max) throw new Error(`${flag} must be from ${min} to ${max} seconds`)
    return value
  }
  if (!args.includes('--network') && !args.includes('-n')) throw new Error('An explicit --network is required')
  const options = parseBaseArgs('update-inference-settings.ts', `
  --settle-window <n>   Seconds a provider has to settle a ticket (300 to 604800)
  --unbond-delay <n>    Seconds a provider's bond stays locked after it starts to leave
  --confirm             Create and execute the proposal (simulates only without it)`)
  const settleWindow = whole('--settle-window', 300n, 7n * DAY)
  const unbondDelay = whole('--unbond-delay', 14n * DAY, 365n * DAY)
  if (settleWindow === undefined && unbondDelay === undefined) throw new Error('Name --settle-window, --unbond-delay or both')

  const ctx = await setupContext(options, { minBalance: 2_000_000n })
  const network = ctx.appIds.inferenceNetwork ?? 0n
  const plugin = ctx.appIds.inferencePlugin ?? 0n
  if (network === 0n || plugin === 0n) throw new Error('The SDK records no inferenceNetwork or inferencePlugin for this network')
  const daoCreator = (await ctx.algorand.app.getById(ctx.dao.appId)).creator.toString()
  console.log(`Network: ${options.network}`)
  await updateInferenceSettings(ctx, {
    network, plugin, settleWindow, unbondDelay, plan: options.dryRun || !args.includes('--confirm'),
    sender: options.dryRun ? options.sender ?? daoCreator : ctx.sender,
  })
})
