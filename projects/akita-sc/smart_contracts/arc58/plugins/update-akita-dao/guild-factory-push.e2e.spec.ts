/**
 * The MainNet guild factory's first program push, rehearsed from its deployed bytecode.
 *
 * The deployed GuildFactory takes a new Guild program only through its own `initProgram`, sent by the
 * DAO wallet, and no plugin on the DAO wallet sends that call. The tree factory also accepts the Update
 * plugin's child push (`initBoxedContract` + `loadBoxedContract`), so the Phase 2 runner upgrades the
 * factory and pushes the Guild program in one group, through one UpgradeApp proposal.
 */
import * as algokit from '@algorandfoundation/algokit-utils'
import { microAlgo } from '@algorandfoundation/algokit-utils'
import { algorandFixture } from '@algorandfoundation/algokit-utils/testing'
import type { TransactionSignerAccount } from '@algorandfoundation/algokit-utils/types/account'
import { getNetworkAppIds } from 'akita-sdk'
import algosdk from 'algosdk'
import { beforeAll, describe, expect, test } from 'vitest'
import { AkitaUniverse, buildAkitaUniverse } from '../../../../tests/fixtures/dao'
import type { ScriptContext } from '../../../../scripts/script-base'
import { uploadGuildProgram } from '../../../../scripts/lib/guild-programs'
import { planTarget, readFactoryChild, readLiveApp, runPhase2 } from '../../../../scripts/lib/principal-rollout-run'
import { GUILD_PROGRAM_BOX_KEY, loadCompiled, PHASE2_RIDE_ALONG_TARGETS } from '../../../../scripts/lib/principal-rollout'
import { GuildFactoryFactory } from '../../../artifacts/arc58/guilds/factory/GuildFactoryClient'
import deployed from './fixtures/mainnet-guild-factory.json'

algokit.Config.configure({ populateAppCallResources: true })

const bytes = (b64: string) => new Uint8Array(Buffer.from(b64, 'base64'))
const guildTarget = PHASE2_RIDE_ALONG_TARGETS.find((t) => t.name === 'GuildFactory')!
const fixture = algorandFixture()

describe('GuildFactory: the first Guild program push on the deployed factory', () => {
  let algorand: algokit.AlgorandClient
  let deployer: TransactionSignerAccount
  let universe: AkitaUniverse
  let ctx: ScriptContext
  let sender: string
  let factoryId: bigint

  beforeAll(async () => {
    await fixture.newScope()
    algorand = fixture.context.algorand
    const dispenser = await algorand.account.dispenserFromEnvironment()
    deployer = await fixture.context.generateAccount({ initialFunds: algokit.microAlgos(2_000_000_000) })
    await algorand.account.ensureFunded(deployer.addr, dispenser.addr, (2000).algo())
    sender = deployer.addr.toString()
    universe = await buildAkitaUniverse({ fixture, sender: deployer.addr, signer: deployer.signer, apps: {} })
    universe.dao.setSendParams({ sender, signer: deployer.signer })
    await universe.dao.getWallet()
    algorand.setSigner(sender, deployer.signer)

    // MainNet state: the deployed factory program and layout, created by the deployer, which staged
    // the deployed Guild program with initProgram (the creator may, while no program is registered).
    const app = deployed.guildFactory
    const created = await algorand.send.appCreateMethodCall({
      sender,
      approvalProgram: bytes(app.approval),
      clearStateProgram: bytes(app.clear),
      schema: { globalInts: app.globalInts, globalByteSlices: app.globalBytes, localInts: 0, localByteSlices: 0 },
      extraProgramPages: app.extraProgramPages,
      method: algosdk.ABIMethod.fromSignature(app.createSignature),
      args: ['2.0.0', universe.dao.appId, ['rev_guilds', universe.dao.appId], universe.dao.appId],
    })
    factoryId = created.appId
    await algorand.account.ensureFunded(algosdk.getApplicationAddress(factoryId), dispenser.addr, (1).algo())
    const client = new GuildFactoryFactory({ algorand, defaultSender: sender, defaultSigner: deployer.signer }).getAppClientById({ appId: factoryId })
    await uploadGuildProgram(algorand, client, sender, deployer.signer, 'guild', bytes(deployed.guildProgram))

    const appIds = { ...getNetworkAppIds('localnet'), dao: universe.dao.appId, updatePlugin: universe.updatePlugin.appId, guildFactory: factoryId }
    ctx = {
      options: { network: 'localnet', version: '2.0.1' },
      algorand,
      sender,
      signer: deployer.signer,
      appIds,
      dao: universe.dao,
      updatePlugin: universe.updatePlugin,
    } as ScriptContext
  })

  test('plans the factory upgrade and the Guild push in one group, with one more program page', async () => {
    expect(Buffer.from((await readFactoryChild(ctx, factoryId, GUILD_PROGRAM_BOX_KEY))!)).toEqual(Buffer.from(bytes(deployed.guildProgram)))
    const plan = await planTarget(ctx, guildTarget)
    expect(plan.appUpToDate).toBe(false)
    expect(plan.childUpToDate).toBe(false)
    expect(plan.blockers).toEqual([])
    expect(plan.groups?.atomic).toBe(true)
    expect(plan.groups?.groups).toHaveLength(1)
    expect(plan.plan.extraPagesAfter).toBe(1)
  })

  test('one UpgradeApp proposal upgrades the factory and stages the tree Guild program', async () => {
    const [result] = await runPhase2(ctx, { targets: [guildTarget], confirm: true, log: () => {} })
    expect(result.status).toBe('upgraded')

    const live = await readLiveApp(ctx, factoryId)
    const tree = loadCompiled(guildTarget.artifact)
    expect(Buffer.from(live.approval)).toEqual(Buffer.from(tree.approval))
    expect(live.extraProgramPages).toBe(1)
    const guild = loadCompiled(guildTarget.child!.artifact)
    expect(Buffer.from((await readFactoryChild(ctx, factoryId, GUILD_PROGRAM_BOX_KEY))!)).toEqual(Buffer.from(guild.approval))
    const state = await algorand.app.getGlobalState(factoryId)
    expect([state.version?.value, state.child_contract_version?.value]).toEqual(['2.0.1', '2.0.1'])

    // A second run finds both up to date.
    const [again] = await runPhase2(ctx, { targets: [guildTarget], confirm: true, log: () => {} })
    expect(again.status).toBe('up-to-date')
  })
})
