/**
 * Changes InferenceNetwork's settings through the DAO: one ExecutePlugin proposal that runs
 * InferencePlugin.setSettings from the DAO's wallet. Needs the DAO creator's key, a DAO that is not
 * initialized and the DAO wallet's execution-key grant of InferencePlugin; see update-inference-settings.ts.
 */
import algosdk, { ALGORAND_ZERO_ADDRESS_STRING } from 'algosdk'
import { ProposalActionEnum } from 'akita-sdk/dao'
import { CallerType } from 'akita-sdk/wallet'
import { InferencePluginSDK } from '../../../akita-sdk/src/wallet/plugins/inference'
import { InferenceNetworkClient } from '../../smart_contracts/artifacts/inference/InferenceNetworkClient'
import type { ScriptContext } from '../script-base'
import { proposeAndExecute } from '../utils'
import { bootstrapWallet, clearUsedKey, fundWallet, fundWalletAdmin } from './dao-escrow-steps'
import { policyWriterGrantProblem } from './grant-policy-steps'

export type InferenceSettingsResult = { changed: boolean; proposalId?: bigint }

/** With `plan` it sends nothing, and simulates the same setSettings call from the DAO wallet's address. */
export async function updateInferenceSettings(ctx: Pick<ScriptContext, 'algorand' | 'dao' | 'sender' | 'signer'>, options: {
  network: bigint; plugin: bigint; settleWindow?: bigint; unbondDelay?: bigint; plan?: boolean; sender?: string; log?: (line: string) => void
}): Promise<InferenceSettingsResult> {
  const log = options.log ?? console.log
  const sender = options.sender ?? ctx.sender
  const { wallet, walletAddress } = await bootstrapWallet(ctx as ScriptContext, sender)
  const network = new InferenceNetworkClient({ algorand: ctx.algorand, appId: options.network, defaultSender: sender, defaultSigner: ctx.signer })
  const read = async () => {
    const settings = await network.state.global.settings()
    if (!settings) throw new Error(`InferenceNetwork ${options.network} stores no settings`)
    return settings
  }
  const current = await read()
  const wanted = { ...current, settleWindow: options.settleWindow ?? current.settleWindow, unbondDelay: options.unbondDelay ?? current.unbondDelay }
  log(`InferenceNetwork ${options.network} (DAO ${ctx.dao.appId}, sender ${sender}):
  settleWindow ${current.settleWindow} -> ${wanted.settleWindow} seconds
  unbondDelay ${current.unbondDelay} -> ${wanted.unbondDelay} seconds
  openRegistration ${current.openRegistration} (unchanged)`)
  if (wanted.settleWindow === current.settleWindow && wanted.unbondDelay === current.unbondDelay) {
    log('Nothing to change.')
    return { changed: false }
  }

  const grant = [...await wallet.client.state.box.plugins.getMap()]
    .find(([key]) => key.plugin === options.plugin && key.caller === ALGORAND_ZERO_ADDRESS_STRING && key.escrow === '')?.[1]
  const problem = policyWriterGrantProblem(grant)
  if (problem) throw new Error(`The DAO wallet's InferencePlugin ${options.plugin} grant ${problem}: run install:inference-admin-grant first`)

  if (options.plan) {
    // The network accepts setSettings from the DAO wallet's address, which the proposal sends it from.
    await network.newGroup()
      .setSettings({ args: { settings: wanted }, sender: walletAddress, signer: algosdk.makeEmptyTransactionSigner() })
      .simulate({ skipSignatures: true, allowUnnamedResources: true })
    log('PLAN ONLY: the change simulates from the DAO wallet. Nothing was sent.')
    return { changed: true }
  }

  await fundWalletAdmin(ctx as ScriptContext, wallet)
  const client = new InferencePluginSDK({ algorand: ctx.algorand, factoryParams: { appId: options.plugin, defaultSender: sender, defaultSigner: ctx.signer } })
  const execution = await wallet.build.usePlugin({
    sender, signer: ctx.signer, lease: `inf_settings_${Date.now() % 1_000_000}`, windowSize: 2000n, callerType: CallerType.Global,
    calls: [client.setSettings({ sender, signer: ctx.signer, network: options.network, settings: wanted })],
  })
  const mbr = await wallet.getMbr({ escrow: '', methodCount: 0n, plugin: '', groups: BigInt(execution.ids.length) })
  await fundWallet(ctx as ScriptContext, walletAddress, mbr.executions, log)
  const proposalId = await proposeAndExecute(ctx.algorand, ctx.dao, [{
    type: ProposalActionEnum.ExecutePlugin, plugin: options.plugin, caller: ALGORAND_ZERO_ADDRESS_STRING, escrow: '',
    executionKey: execution.lease, groups: execution.ids, firstValid: execution.firstValid, lastValid: execution.lastValid,
  }])
  log(`ExecutePlugin proposal ${proposalId} executed`)
  await execution.send()
  await clearUsedKey(ctx as ScriptContext, execution.lease, log)

  const after = await read()
  if (after.settleWindow !== wanted.settleWindow || after.unbondDelay !== wanted.unbondDelay || after.openRegistration !== current.openRegistration) {
    throw new Error(`Proposal ${proposalId} executed, but the settings read back as settleWindow ${after.settleWindow}, unbondDelay ${after.unbondDelay}, openRegistration ${after.openRegistration}`)
  }
  log(`Verified: settleWindow ${after.settleWindow}, unbondDelay ${after.unbondDelay}, openRegistration ${after.openRegistration}`)
  return { changed: true, proposalId }
}
