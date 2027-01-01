import algosdk from 'algosdk'
import { microAlgo } from '@algorandfoundation/algokit-utils'
import { BadgesPluginContractFactory } from '../../smart_contracts/artifacts/arc58/plugins/badges/BadgesPluginContractClient'
import { BadgeRegistryFactory } from '../../smart_contracts/artifacts/badges/BadgeRegistryClient'
import { BadgeVaultFactory } from '../../smart_contracts/artifacts/badges/BadgeVaultClient'
import { type ScriptContext, recordNetworkAppDeployment } from '../script-base'
import { openReceipt, sha256 } from './deployment-receipt'

/** Each app's own minimum balance. Every box after that is paid for by whoever writes it. */
export const BADGE_APP_FUNDING = 100_000n
/** Fees for the three creates, the three fundings and some headroom. */
const FEE_HEADROOM = 1_000_000n

export type BadgeDeployment = { registry: bigint; vault: bigint; plugin: bigint }

/**
 * Deploys the badge system: BadgeRegistry (DAO-updatable), BadgeVault (never updatable) and
 * BadgesPluginContract (the wallet plugin that reaches both). None needs a DAO proposal or an
 * app-list slot: the vault reads no other app, the registry and plugin read the DAO id fixed at
 * create, and wallets install the plugin by its app id.
 *
 * Steps, each resumable from the receipt:
 *  1. create BadgeRegistry(version, akitaDAO) and fund it 0.1 ALGO
 *  2. create BadgeVault() and fund it 0.1 ALGO
 *  3. create BadgesPluginContract(version, vault, registry, akitaDAO) and fund it 0.1 ALGO
 *  4. with `register`, record badgeRegistry, badgeVault and badgesPlugin in the SDK network map
 *
 * With `confirm` false it only prints the plan and sends nothing.
 */
export async function deployBadges(
  ctx: ScriptContext,
  manifest: string | undefined,
  { confirm = false, register = false }: { confirm?: boolean; register?: boolean } = {},
): Promise<BadgeDeployment | undefined> {
  const dao = ctx.appIds.dao
  if (!dao) throw new Error(`The SDK records no Akita DAO for ${ctx.options.network}`)
  if (!(await ctx.algorand.app.getById(dao).catch(() => undefined))) {
    throw new Error(`Akita DAO ${dao} does not exist on ${ctx.options.network}`)
  }
  const recorded = { badgeRegistry: ctx.appIds.badgeRegistry ?? 0n, badgeVault: ctx.appIds.badgeVault ?? 0n, badgesPlugin: ctx.appIds.badgesPlugin ?? 0n }
  const already = Object.entries(recorded).filter(([, id]) => id !== 0n)
  if (already.length && !manifest) {
    throw new Error(`The SDK already records ${already.map(([k, id]) => `${k} ${id}`).join(', ')} on ${ctx.options.network}; resume with that deployment's --manifest instead`)
  }

  const params = { defaultSender: ctx.sender, defaultSigner: ctx.signer }
  const registryFactory = ctx.algorand.client.getTypedAppFactory(BadgeRegistryFactory, params)
  const vaultFactory = ctx.algorand.client.getTypedAppFactory(BadgeVaultFactory, params)
  const pluginFactory = ctx.algorand.client.getTypedAppFactory(BadgesPluginContractFactory, params)
  const compiled = {
    BadgeRegistry: await registryFactory.appFactory.compile(),
    BadgeVault: await vaultFactory.appFactory.compile(),
    BadgesPluginContract: await pluginFactory.appFactory.compile(),
  }
  const needed = 3n * BADGE_APP_FUNDING + FEE_HEADROOM

  console.log(`Badges on ${ctx.options.network}, sender ${ctx.sender}, Akita DAO ${dao}, version ${ctx.options.version}`)
  for (const [name, { approvalProgram }] of Object.entries(compiled)) {
    console.log(`  ${name}: approval ${approvalProgram.length} bytes, sha256 ${sha256(approvalProgram)}`)
  }
  console.log(`  Creates BadgeRegistry, then BadgeVault, then BadgesPluginContract, and funds each ${BADGE_APP_FUNDING} microAlgo.`)
  console.log(`  Needs about ${needed} microAlgo. No DAO proposal and no app-list slot.`)
  console.log('  BadgeVault can never be updated or deleted: check its hash against release/manifest.json before sending.')
  if (ctx.options.dryRun || !confirm) {
    console.log('\nNothing was sent; pass --confirm to send.')
    return undefined
  }

  if (ctx.options.network === 'localnet') {
    await ctx.algorand.account.ensureFundedFromEnvironment(ctx.sender, microAlgo(needed))
  } else {
    const balance = (await ctx.algorand.account.getInformation(ctx.sender)).balance.microAlgo
    if (balance < needed) throw new Error(`${ctx.sender} holds ${balance} microAlgo; this run needs about ${needed}`)
  }

  const receipt = await openReceipt(ctx, manifest, {
    contract: 'Badges',
    registry: sha256(compiled.BadgeRegistry.approvalProgram),
    vault: sha256(compiled.BadgeVault.approvalProgram),
    plugin: sha256(compiled.BadgesPluginContract.approvalProgram),
  })
  const fund = (appId: bigint) =>
    ctx.algorand.account.ensureFunded(algosdk.getApplicationAddress(appId), ctx.sender, microAlgo(BADGE_APP_FUNDING))

  // 1. Registry.
  const registry = await receipt.createApp('BadgeRegistry', compiled.BadgeRegistry, async (note) => {
    const { appClient, result } = await registryFactory.send.create.create({ note, args: { version: ctx.options.version, akitaDao: dao } })
    return { appId: appClient.appId, txId: result.txIds[0] }
  })
  const registryState = await registryFactory.getAppClientById({ appId: registry }).state.global.getAll()
  if (registryState.akitaDao !== dao) throw new Error(`BadgeRegistry ${registry} answers to DAO ${registryState.akitaDao}, not ${dao}`)
  await fund(registry)
  console.log(`BadgeRegistry: ${registry}`)

  // 2. Vault.
  const vault = await receipt.createApp('BadgeVault', compiled.BadgeVault, async (note) => {
    const { appClient, result } = await vaultFactory.send.create.create({ note, args: {} })
    return { appId: appClient.appId, txId: result.txIds[0] }
  })
  await fund(vault)
  console.log(`BadgeVault: ${vault}`)

  // 3. Plugin.
  const plugin = await receipt.createApp('BadgesPluginContract', compiled.BadgesPluginContract, async (note) => {
    const { appClient, result } = await pluginFactory.send.create.create({
      note, args: { version: ctx.options.version, vault, registry, akitaDao: dao },
    })
    return { appId: appClient.appId, txId: result.txIds[0] }
  })
  const pluginState = await pluginFactory.getAppClientById({ appId: plugin }).state.global.getAll()
  if (pluginState.vault !== vault || pluginState.registry !== registry || pluginState.akitaDao !== dao) {
    throw new Error(`BadgesPluginContract ${plugin} points to vault ${pluginState.vault}, registry ${pluginState.registry} and DAO ${pluginState.akitaDao}`)
  }
  await fund(plugin)
  console.log(`BadgesPluginContract: ${plugin}`)

  // 4. Register.
  if (register) {
    await recordNetworkAppDeployment(ctx.options.network, 'badgeRegistry', registry)
    await recordNetworkAppDeployment(ctx.options.network, 'badgeVault', vault)
    await recordNetworkAppDeployment(ctx.options.network, 'badgesPlugin', plugin)
    receipt.receipt.registered = true
    receipt.save()
  }
  console.log(`Done; receipt ${manifest}.${register ? '' : ' Rerun with --register to record the ids in the SDK.'}`)
  return { registry, vault, plugin }
}
