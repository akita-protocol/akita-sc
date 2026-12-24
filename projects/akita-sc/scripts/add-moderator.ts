#!/usr/bin/env node

/**
 * Add Social Moderator
 *
 * Makes an account a moderator on AkitaSocialModeration. The contract accepts `addModerator` only from
 * the DAO wallet, so the call goes through the DAO wallet's Social plugin. Two routes reach it:
 *
 *   caller    The signer holds a direct Social plugin grant on the DAO wallet (the operator grant that
 *             `install-dao-social-caller.ts` installs) and calls the plugin itself. No proposal.
 *   proposal  The signer is the DAO creator and the DAO is not initialized yet: an ExecutePlugin proposal
 *             on the global execution-key Social plugin grant registers the one group, the proposal is
 *             executed at once and the group is sent. After `initialize()` this needs a voted proposal,
 *             which this script does not drive.
 *
 * `--via auto` (the default) takes the caller route when the signer may call `addModerator` directly,
 * and the proposal route otherwise.
 *
 * The moderators and activity boxes are paid from the moderation app's own balance; the script tops it
 * up first when it is short. Running it for an account that is already a moderator changes nothing.
 *
 * `--dry-run` reads the chain, picks the route and simulates the caller route's group (it stops at the
 * signature). Pass `--sender <address>` to plan for that signer.
 *
 * Usage (from projects/akita-sc):
 *   npx ts-node --transpile-only scripts/add-moderator.ts -n mainnet --address <addr> --sender <signer> --dry-run
 *   npx ts-node --transpile-only scripts/add-moderator.ts -n mainnet --address <addr> -m "$MNEMONIC"
 */

import { microAlgo } from '@algorandfoundation/algokit-utils'
import algosdk, { ALGORAND_ZERO_ADDRESS_STRING } from 'algosdk'
import { sendPrepared } from 'akita-sdk'
import { ProposalActionEnum } from 'akita-sdk/dao'
import { SocialSDK } from 'akita-sdk/social'
import { CallerType, SocialPluginSDK } from 'akita-sdk/wallet'
import { parseBaseArgs, runScript, setupContext, type ScriptContext } from './script-base'
import { getAppFundingNeeded, proposeAndExecute } from './utils'
import { DAO_STATE_FULLY_INITIALIZED } from './lib/dao-wallet-plugin-migration'

type Route = 'caller' | 'proposal'

/** Box MBR of one moderator: the moderators box (key 33, value 8) and the activity box (key 33, value 24). */
export const MODERATOR_BOXES_MBR = (2_500n + 400n * (33n + 8n)) + (2_500n + 400n * (33n + 24n))

const DRY_RUN_SIGN_ERROR = /Dry-run context cannot sign/

function argValue(args: string[], key: string): string | undefined {
  const i = args.indexOf(key)
  return i < 0 ? undefined : args[i + 1]
}

function allowed(result: unknown): boolean {
  if (result === true) return true
  return !!result && typeof result === 'object' && 'return' in result && (result as { return?: unknown }).return === true
}

const ADD_MOD_LEASE_PREFIX = 'add_mod_'

/**
 * Clear the pre-initialization keys this script left on the DAO (`add_mod_*`): a tracked key blocks the
 * DAO's initialize(). Only the DAO creator may clear a key whose window is still open. A failure is
 * reported, not thrown: the moderator is already in place by then.
 */
async function clearAddModeratorKeys(ctx: ScriptContext, dryRun: boolean): Promise<void> {
  const prefix = Buffer.from(ADD_MOD_LEASE_PREFIX)
  const leases = (await ctx.dao.getBootstrapKeys()).filter((lease) => Buffer.from(lease.slice(0, prefix.length)).equals(prefix))
  if (leases.length === 0) return
  const names = leases.map((lease) => Buffer.from(lease).toString('utf8').replace(/\0+$/, '')).join(', ')
  if (dryRun) {
    console.log(`DRY RUN: would clear ${leases.length} used bootstrap key(s): ${names}`)
    return
  }
  try {
    await ctx.dao.clearBootstrapKeys({ leases })
    console.log(`Cleared ${leases.length} used bootstrap key(s): ${names}`)
  } catch (error) {
    console.warn(`WARNING: could not clear the bootstrap key(s) ${names}; re-run this script as the DAO creator to retry.`)
    console.warn(String((error as Error)?.message ?? error).split('\n')[0])
  }
}

async function readGrant(ctx: ScriptContext, plugin: bigint, caller: string) {
  const grants = await (await ctx.dao.getWallet()).client.state.box.plugins.getMap()
  for (const [key, info] of grants) {
    if (key.plugin === plugin && key.caller === caller && key.escrow === '') return info
  }
  return undefined
}

runScript(async () => {
  const args = process.argv.slice(2)
  const options = parseBaseArgs('add-moderator.ts', `
Additional options:
  --address <address>        Account to make a moderator (required)
  --via <auto|caller|proposal>
                             Route to the DAO wallet's Social plugin (default: auto)
  --social-plugin <id>       SocialPlugin app id (default: the SDK's socialPlugin for the network)`)

  const address = argValue(args, '--address')
  if (!address || !algosdk.isValidAddress(address) || address === ALGORAND_ZERO_ADDRESS_STRING) {
    throw new Error('--address <address> is required and must be a non-zero Algorand address')
  }
  const via = (argValue(args, '--via') ?? 'auto') as Route | 'auto'
  if (!['auto', 'caller', 'proposal'].includes(via)) throw new Error('--via must be auto, caller or proposal')

  const ctx = await setupContext(options, { minBalance: 1_000_000n })
  const { algorand, sender, signer } = ctx
  const dryRun = !!options.dryRun
  if (dryRun && sender === ALGORAND_ZERO_ADDRESS_STRING) {
    throw new Error('--dry-run needs --sender <address>: the account that will sign')
  }
  ctx.dao.setSendParams({ sender, signer })

  // ── Read the live apps ────────────────────────────────────────────────────
  const g = ctx.dao.client.state.global
  const [socialApps, daoState, daoApp] = await Promise.all([
    g.akitaSocialAppList(),
    g.state(),
    algorand.client.algod.getApplicationByID(ctx.dao.appId).do(),
  ])
  const moderationAppId = socialApps?.moderation ?? 0n
  if (moderationAppId === 0n) throw new Error('The DAO akitaSocialAppList has no moderation app')
  const sdkModeration = (ctx.appIds as { socialModeration?: bigint }).socialModeration
  if (sdkModeration && sdkModeration !== moderationAppId) {
    throw new Error(`DAO moderation app is ${moderationAppId}, but the SDK names ${sdkModeration}`)
  }
  const socialPluginId = BigInt(argValue(args, '--social-plugin') ?? ctx.appIds.socialPlugin ?? 0n)
  if (socialPluginId <= 0n) throw new Error('--social-plugin is required (no socialPlugin id configured for this network)')

  const daoCreator = daoApp.params!.creator.toString()
  const daoWallet = await ctx.dao.getWallet()
  const moderationAddress = algosdk.getApplicationAddress(moderationAppId).toString()

  const social = new SocialSDK({ algorand, readerAccount: sender, daoAppId: ctx.dao.appId } as ConstructorParameters<typeof SocialSDK>[0])
  const socialPlugin = new SocialPluginSDK({
    algorand,
    readerAccount: sender,
    factoryParams: { appId: socialPluginId, defaultSender: sender, defaultSigner: signer },
  })

  console.log(`Network:          ${options.network}`)
  console.log(`DAO:              ${ctx.dao.appId} (state ${daoState}, creator ${daoCreator})`)
  console.log(`DAO wallet:       ${daoWallet.client.appId} (${daoWallet.client.appAddress.toString()})`)
  console.log(`Moderation app:   ${moderationAppId}`)
  console.log(`Social plugin:    ${socialPluginId}`)
  console.log(`Signer:           ${sender}`)
  console.log(`New moderator:    ${address}\n`)

  const before = await social.getModeratorMeta({ user: address })
  if (before.exists) {
    console.log(`${address} is already a moderator. Nothing to do.`)
    if (sender === daoCreator) await clearAddModeratorKeys(ctx, dryRun)
    return
  }

  // ── Pick the route ────────────────────────────────────────────────────────
  const callerGrant = await readGrant(ctx, socialPluginId, sender)
  const canCallDirect = callerGrant !== undefined && !callerGrant.useExecutionKey && allowed((await daoWallet.canCall({
    sender,
    signer,
    plugin: socialPluginId,
    type: CallerType.Other,
    address: sender,
    escrow: '',
    methods: socialPlugin.addModerator(),
  }))[0])

  let route: Route
  if (via === 'caller' || (via === 'auto' && canCallDirect)) {
    if (!canCallDirect) throw new Error(`${sender} holds no direct Social plugin grant on the DAO wallet that allows addModerator`)
    route = 'caller'
  } else {
    if (BigInt(daoState ?? 0n) === BigInt(DAO_STATE_FULLY_INITIALIZED)) {
      throw new Error('The DAO is initialized: adding a moderator needs a voted proposal, which this script does not drive')
    }
    if (sender !== daoCreator) {
      throw new Error(`Only the DAO creator ${daoCreator} can create pre-initialization proposals (signer ${sender})`)
    }
    const globalGrant = await readGrant(ctx, socialPluginId, ALGORAND_ZERO_ADDRESS_STRING)
    if (!globalGrant?.useExecutionKey) {
      throw new Error(`The DAO wallet has no global execution-key grant for Social plugin ${socialPluginId}`)
    }
    route = 'proposal'
  }
  console.log(`Route:            ${route === 'caller' ? 'direct Social plugin call (no proposal)' : 'ExecutePlugin proposal, executed at once'}`)

  // ── Box MBR on the moderation app ─────────────────────────────────────────
  const moderationFunding = await getAppFundingNeeded(algorand, moderationAddress, MODERATOR_BOXES_MBR, 100_000n)
  console.log(`Box MBR:          ${MODERATOR_BOXES_MBR} µALGO from the moderation app (top-up needed: ${moderationFunding})\n`)

  if (dryRun && route === 'proposal') {
    console.log('DRY RUN: would fund the moderation app if short, then create and execute an ExecutePlugin proposal.')
    return
  }

  if (moderationFunding > 0n) {
    if (dryRun) {
      console.log(`DRY RUN: would send ${moderationFunding} µALGO to the moderation app first. The simulation below needs it and may fail on MBR.`)
    } else {
      await algorand.send.payment({ sender, signer, receiver: moderationAddress, amount: microAlgo(moderationFunding) })
      console.log(`Funded the moderation app with ${moderationFunding} µALGO`)
    }
  }

  const call = socialPlugin.addModerator({ sender, signer, address })

  if (route === 'caller') {
    try {
      const result = await daoWallet.usePlugin({
        sender,
        signer,
        callerType: CallerType.Other,
        consolidateFees: true,
        calls: [call],
      })
      console.log(`Sent: ${result.txIds?.join(', ')}`)
    } catch (error) {
      // The dry-run signer throws only after the group simulated cleanly.
      if (dryRun && DRY_RUN_SIGN_ERROR.test(String((error as Error)?.message ?? error))) {
        console.log('DRY RUN: the addModerator group simulated cleanly; nothing was sent.')
        return
      }
      throw error
    }
  } else {
    const walletFunding = await getAppFundingNeeded(algorand, daoWallet.client.appAddress.toString(), 200_000n, 200_000n)
    if (walletFunding > 0n) await daoWallet.client.appClient.fundAppAccount({ amount: microAlgo(walletFunding) })

    const execution = await daoWallet.build.usePlugin({
      sender,
      signer,
      lease: `${ADD_MOD_LEASE_PREFIX}${Date.now() % 1_000_000}`,
      windowSize: 2000n,
      callerType: CallerType.Global,
      calls: [call],
    })
    const costs = await daoWallet.getMbr({ escrow: '', methodCount: 0n, plugin: '', groups: BigInt(execution.windows.length) })
    const executionFunding = await getAppFundingNeeded(algorand, daoWallet.client.appAddress.toString(), costs.executions, 100_000n)
    if (executionFunding > 0n) await daoWallet.client.appClient.fundAppAccount({ amount: microAlgo(executionFunding) })

    const proposalId = await proposeAndExecute(algorand, ctx.dao, [{
      type: ProposalActionEnum.ExecutePlugin,
      plugin: socialPluginId,
      caller: ALGORAND_ZERO_ADDRESS_STRING,
      escrow: '',
      executionKey: execution.lease,
      groups: execution.ids,
      firstValid: execution.firstValid,
      lastValid: execution.lastValid,
    }])
    console.log(`Proposal ${proposalId} executed`)
    for (const window of execution.windows) await sendPrepared(window, algorand.client.algod)
  }

  const after = await social.getModeratorMeta({ user: address })
  if (!after.exists) throw new Error('addModerator was sent, but the account does not read as a moderator')
  console.log(`\n✅ ${address} is now a moderator on ${options.network}`)

  if (route === 'proposal') await clearAddModeratorKeys(ctx, dryRun)
})
