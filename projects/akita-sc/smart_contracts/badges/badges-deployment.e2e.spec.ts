import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { algorandFixture } from '@algorandfoundation/algokit-utils/testing'
import algosdk from 'algosdk'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { BadgeRegistrySDK, BadgeVaultSDK } from '../../../akita-sdk/src/badges'
import { BADGE_APP_FUNDING, deployBadges } from '../../scripts/lib/badges-deployment'
import { type ScriptContext } from '../../scripts/script-base'
import { BadgesPluginContractFactory } from '../artifacts/arc58/plugins/badges/BadgesPluginContractClient'
import { BadgeRegistryClient } from '../artifacts/badges/BadgeRegistryClient'
import { MockBadgeDaoFactory } from '../artifacts/mocks/badges/MockBadgeDaoClient'

describe('Badges deployment script (LocalNet)', () => {
  const fixture = algorandFixture()
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'akita-badges-deploy-test-'))
  let ctx: ScriptContext
  const createdApps = async () => (await ctx.algorand.client.algod.accountInformation(ctx.sender).do()).totalCreatedApps

  beforeAll(async () => {
    await fixture.newScope()
    const { algorand, testAccount } = fixture.context
    const sender = testAccount.addr.toString()
    const { appClient: dao } = await algorand.client
      .getTypedAppFactory(MockBadgeDaoFactory, { defaultSender: sender, defaultSigner: testAccount.signer })
      .send.create.create({ args: {} })
    // Only the fields deployBadges reads.
    ctx = {
      options: { network: 'localnet', version: 'badges-test' },
      algorand,
      sender,
      signer: testAccount.signer,
      appIds: { dao: dao.appId },
    } as unknown as ScriptContext
  })
  afterAll(() => fs.rmSync(dir, { recursive: true, force: true }))

  test('plans without sending unless confirmed', async () => {
    const file = path.join(dir, 'plan.json')
    const before = await createdApps()
    expect(await deployBadges(ctx, file)).toBeUndefined()
    expect(fs.existsSync(file)).toBe(false)
    expect(await createdApps()).toBe(before)
  })

  test('deploys the three apps wired together, and a rerun resumes from the receipt', async () => {
    const file = path.join(dir, 'badges.json')
    const deployed = (await deployBadges(ctx, file, { confirm: true }))!
    const { algorand, sender, signer } = ctx

    const registry = algorand.client.getTypedAppClientById(BadgeRegistryClient, { appId: deployed.registry })
    expect((await registry.state.global.getAll()).akitaDao).toBe(ctx.appIds.dao)
    const plugin = algorand.client.getTypedAppFactory(BadgesPluginContractFactory, { defaultSender: sender, defaultSigner: signer })
      .getAppClientById({ appId: deployed.plugin })
    expect(await plugin.state.global.getAll()).toMatchObject({ vault: deployed.vault, registry: deployed.registry, akitaDao: ctx.appIds.dao })
    for (const app of Object.values(deployed)) {
      expect((await algorand.account.getInformation(algosdk.getApplicationAddress(app))).balance.microAlgo).toBeGreaterThanOrEqual(BADGE_APP_FUNDING)
    }

    // The deployed vault and registry work through the SDK.
    const params = { algorand, readerAccount: sender, factoryParams: { defaultSender: sender, defaultSigner: signer } }
    const vault = new BadgeVaultSDK({ ...params, factoryParams: { ...params.factoryParams, appId: deployed.vault } })
    const asset = await vault.mintAndGrant({ holder: sender, classId: 1n, assetName: 'Deploy test', unitName: 'AKBADGE', url: 'https://example.com/b.json#arc3' })
    expect((await vault.getBadge(sender, asset))?.issuer).toBe(sender)
    const registrySdk = new BadgeRegistrySDK({ ...params, factoryParams: { ...params.factoryParams, appId: deployed.registry } })
    await registrySdk.setIssuer({ name: 'Deploy test' })
    expect((await registrySdk.getIssuer(sender))?.name).toBe('Deploy test')

    const before = await createdApps()
    expect(await deployBadges(ctx, file, { confirm: true })).toEqual(deployed)
    expect(await createdApps()).toBe(before)
    expect(JSON.parse(fs.readFileSync(file, 'utf8')).apps).toMatchObject({
      BadgeRegistry: { appId: deployed.registry.toString() },
      BadgeVault: { appId: deployed.vault.toString() },
      BadgesPluginContract: { appId: deployed.plugin.toString() },
    })
  })

  test('refuses a fresh deployment when the SDK already records one', async () => {
    const before = await createdApps()
    const recorded = { ...ctx, appIds: { ...ctx.appIds, badgeVault: 1n } } as ScriptContext
    await expect(deployBadges(recorded, undefined, { confirm: true })).rejects.toThrow('already records badgeVault 1')
    expect(await createdApps()).toBe(before)
  })
})
