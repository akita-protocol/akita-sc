import * as algokit from '@algorandfoundation/algokit-utils'
import { microAlgo } from '@algorandfoundation/algokit-utils'
import { algorandFixture } from '@algorandfoundation/algokit-utils/testing'
import { TransactionSignerAccount } from '@algorandfoundation/algokit-utils/types/account'
import { PluginSDKReturn, sendPrepared } from 'akita-sdk'
import { ProposalActionEnum } from 'akita-sdk/dao'
import { decodePool, decodeTraits, encodeTraits, eyesFit, OMNIGEM_TRAITS, OmnigemTraits } from 'akita-sdk/omnigems'
import { CallerType, OmnigemPluginSDK } from 'akita-sdk/wallet'
import algosdk from 'algosdk'
import { randomBytes } from 'node:crypto'
import { beforeAll, describe, expect, test } from 'vitest'
import { proposeAndExecute } from '../../scripts/utils'
import { AkitaDAOGlobalStateKeysRevenueSplits, AkitaUniverse, buildAkitaUniverse } from '../../tests/fixtures/dao'
import {
  DEFAULT_CREATION,
  DEFAULT_UPGRADE_APP_APPROVAL,
  DEFAULT_UPGRADE_APP_PARTICIPATION,
  DEFAULT_UPGRADE_APP_PROPOSAL_POWER,
  DEFAULT_UPGRADE_APP_VOTING_DURATION,
} from '../utils/defaults'
import { OmnigemPluginFactory } from '../artifacts/arc58/plugins/omnigem/OmnigemPluginClient'
import { OmnigemKennelClient, OmnigemKennelFactory } from '../artifacts/omnigem-kennel/OmnigemKennelClient'
import { MockRandomnessBeaconClient, MockRandomnessBeaconFactory } from '../artifacts/utils/types/MockRandomnessBeaconClient'

algokit.Config.configure({ populateAppCallResources: true })

type Account = TransactionSignerAccount

const ZERO = algosdk.ALGORAND_ZERO_ADDRESS_STRING
const BLANK = new Uint8Array(9)
const PRICES = { diamondPrice: 50_000_000n, gemPrice: 30_000_000n, normalPrice: 20_000_000n, boostPrice: 1_000_000n, maxBoost: 1_000_000n }
const CARD_URL = 'template-ipfs://{ipfscid:1:raw:reserve:sha2-256}'
const GEMS = ['Emerald', 'Ruby', 'Sapphire', 'Topaz']
/** Covers every deposit; the contract returns what it does not need. */
const DEPOSIT = 1_000_000n

const BASE: OmnigemTraits = {
  'Background': 'Beach', 'Background+': 'None', 'Back': 'None', 'Fur': 'Black', 'Fur+': 'None',
  'Body': 'None', 'Head': 'None', 'Eyes': 'Base', 'Snout': 'None',
}

describe('Omnigem Kennel', () => {
  const fixture = algorandFixture()
  let algorand: algokit.AlgorandClient
  let universe: AkitaUniverse
  let beacon: MockRandomnessBeaconClient
  let kennel: OmnigemKennelClient
  let plugin: OmnigemPluginSDK
  let dispenser: Account
  let deployer: Account
  let creator: Account
  let operator: Account
  let publisher: Account
  let alice: Account
  let bob: Account
  let revenueEscrow: string
  let config: typeof PRICES & { operator: string; artPlugin: bigint; paused: boolean; gemUnlock: bigint; normalUnlock: bigint }

  /** every test dog's traits as registered */
  const traitsOf = new Map<bigint, OmnigemTraits>()
  let serial = 300
  let snout = 0

  const as = (account: Account) => ({ sender: account.addr, signer: account.signer })
  const signedBy = (account: Account) =>
    algorand.client.getTypedAppClientById(OmnigemKennelClient, { appId: kennel.appId, defaultSender: account.addr, defaultSigner: account.signer })
  const deposit = (account: Account, amount = DEPOSIT) =>
    algorand.createTransaction.payment({ ...as(account), receiver: kennel.appAddress, amount: microAlgo(amount), note: randomBytes(8) })
  const send = (account: Account, asset: bigint, amount = 1n) =>
    algorand.createTransaction.assetTransfer({ ...as(account), receiver: kennel.appAddress, assetId: asset, amount })
  const FEE = { extraFee: microAlgo(60_000) }

  const balance = async (address: string) => (await algorand.account.getInformation(address)).balance.microAlgo
  const held = async (account: Account | string, asset: bigint) => {
    const address = typeof account === 'string' ? account : account.addr.toString()
    return (await algorand.asset.getAccountInformation(address, asset).catch(() => undefined))?.balance
  }
  const dog = async (asset: bigint) => (await kennel.state.box.dogs.value(asset))!
  const request = (asset: bigint) => kennel.state.box.requests.value(asset)
  const pool = async (asset: bigint) => decodePool((await kennel.state.box.pools.value(asset))!)
  const comboOwner = (traits: Uint8Array) => kennel.state.box.combos.value(traits).catch(() => undefined)

  async function mint(unitName: string, account: Account = creator) {
    const { assetId } = await algorand.send.assetCreate({
      ...as(account), total: 1n, decimals: 0, unitName, manager: account.addr, reserve: account.addr, freeze: account.addr, clawback: account.addr,
      url: 'template-ipfs://{ipfscid:0:dag-pb:reserve:sha2-256}',
    })
    return assetId
  }

  async function give(asset: bigint, from: Account, to: Account) {
    if ((await held(to, asset)) === undefined) await algorand.send.assetOptIn({ ...as(to), assetId: asset })
    await algorand.send.assetTransfer({ ...as(from), receiver: to.addr, assetId: asset, amount: 1n })
  }

  /** A minted Omnigem with its own combination, held by `owner`. Registered later, in one go. */
  async function newDog(owner: Account, traits: Partial<OmnigemTraits> = {}) {
    const asset = await mint(`AOG${String(serial++).padStart(4, '0')}`)
    await give(asset, creator, owner)
    const snouts = ['None', 'Bone', 'Bubblegum', 'Dagger', 'Dog Toy', 'Detective Pipe', 'Donut', 'Driftwood', 'Drool', 'Fake Beard', 'Football', 'Gas Mask']
    const backs = ['None', 'Anchor', 'Axe', 'Club', 'Skis']
    const n = snout++
    traitsOf.set(asset, { ...BASE, Snout: snouts[n % snouts.length], Back: backs[Math.floor(n / snouts.length)], ...traits })
    return asset
  }
  const combo = (asset: bigint) => encodeTraits(traitsOf.get(asset)!)

  async function register(assets: bigint[], artDue = false, traits = Buffer.concat(assets.map(combo))) {
    return signedBy(operator).send.register({ args: { deposit: await deposit(operator), assets, traits, artDue }, ...FEE })
  }

  async function tradeIn(owner: Account, asset: bigint, target: bigint): Promise<bigint> {
    const group = signedBy(owner).newGroup()
    group.optIn({ args: { deposit: await deposit(owner), asset }, ...FEE })
    group.tradeIn({
      args: { deposit: await deposit(owner), transfer: await send(owner, asset), traits: combo(asset), target, targetTraits: combo(target) },
      ...FEE,
    })
    return (await group.send({ populateAppCallResources: true })).returns[1]!
  }

  const claim = async (owner: Account, gems: bigint[], traits = Buffer.concat(gems.map(combo))) =>
    (await signedBy(owner).send.claimDiamond({
      args: { deposit: await deposit(owner), gems: gems as [bigint, bigint, bigint, bigint], traits }, ...FEE,
    })).return!

  async function shuffle(owner: Account, asset: bigint, price: bigint, boost: [bigint, bigint, bigint] = [0n, 0n, 0n]) {
    return signedBy(owner).send.requestShuffle({
      args: {
        deposit: await deposit(owner), fee: await send(owner, universe.aktaAssetId, price), asset,
        boostSlot: boost[0], boostTrait: boost[1], boostUnits: boost[2],
      },
      ...FEE,
    })
  }

  async function waitForRound(round: bigint) {
    for (;;) {
      const { lastRound } = await algorand.client.algod.status().do()
      if (BigInt(lastRound) >= round) return
      await algorand.send.payment({ ...as(dispenser), receiver: dispenser.addr, amount: microAlgo(0), note: randomBytes(8) })
    }
  }

  /** Wait for the committed round and draw with fresh randomness, as someone who owns nothing. */
  async function draw(asset: bigint) {
    await beacon.send.setSeed({ args: { seed: randomBytes(32) } })
    await waitForRound((await request(asset))!.round + 4n)
    await signedBy(publisher).send.draw({ args: { asset }, ...FEE })
    return decodeTraits((await dog(asset)).traits)
  }

  const reserve = () => algorand.account.random().addr.toString()
  const publish = (asset: bigint, traits: OmnigemTraits | Uint8Array, to: string, caller = publisher) =>
    universe.dao.wallet.usePlugin({ ...as(caller), escrow: 'collections', calls: [plugin.publish({ ...as(caller), asset, traits, reserve: to })] })

  /** Run `calls` from the DAO wallet's main account, approved by a proposal. */
  async function asDao(calls: PluginSDKReturn[], type: ProposalActionEnum.ExecutePlugin | ProposalActionEnum.UpgradeApp, app: bigint) {
    await algorand.account.ensureFunded(universe.dao.wallet.client.appAddress, dispenser.addr, algokit.algos(10))
    const build = await universe.dao.wallet.build.usePlugin({
      ...as(deployer), lease: `kennel_${randomBytes(4).toString('hex')}`, windowSize: 2000n, callerType: CallerType.Global, calls,
    })
    const execution = { executionKey: build.lease, groups: build.ids, firstValid: build.firstValid, lastValid: build.lastValid }
    await proposeAndExecute(algorand, universe.dao, [
      type === ProposalActionEnum.UpgradeApp
        ? { type, app, ...execution }
        : { type, plugin: app, caller: deployer.addr.toString(), escrow: '', ...execution },
    ])
    await sendPrepared(build.windows[0], algorand.client.algod)
  }

  const configure = (next: typeof config, cardUrl = CARD_URL) =>
    asDao([plugin.configure({ ...as(deployer), config: next, cardUrl })], ProposalActionEnum.ExecutePlugin, plugin.appId)

  /** The Kennel needs a revenue escrow of its own: the revenue manager lets only an escrow's source opt it in. */
  async function setUpRevenueEscrow(escrow: string) {
    const { dao, revenueManagerPlugin: manager, updatePlugin } = universe
    await proposeAndExecute(algorand, dao, [{ type: ProposalActionEnum.NewEscrow, escrow, address: ZERO }])
    await asDao([manager.newReceiveEscrowWithRef({
      escrow, source: kennel.appAddress.toString(), allocatable: true, optinAllowed: true,
      splitRef: { app: dao.appId, key: new Uint8Array(Buffer.from(AkitaDAOGlobalStateKeysRevenueSplits)) },
    })], ProposalActionEnum.ExecutePlugin, manager.appId)
    await proposeAndExecute(algorand, dao, [
      {
        type: ProposalActionEnum.AddPlugin, client: manager, callerType: CallerType.Global, escrow, sourceLink: '', useExecutionKey: false,
        methods: [
          { name: manager.optIn(), cooldown: 0n },
          { name: manager.startEscrowDisbursement(), cooldown: 0n },
          { name: manager.processEscrowAllocation(), cooldown: 0n },
          { name: manager.finalizeEscrowDisbursement(), cooldown: 0n },
        ],
      },
      { type: ProposalActionEnum.ToggleEscrowLock, escrow },
    ])
    const { id, address } = await dao.wallet.getEscrow(escrow)
    await asDao([updatePlugin.updateAkitaDaoEscrowForApp({ appId: kennel.appId, newEscrow: { name: escrow, app: id } })], ProposalActionEnum.UpgradeApp, kennel.appId)
    revenueEscrow = address
  }

  const d: Record<string, bigint> = {}
  let gemSets: bigint[][]
  let normals: bigint[]
  let fodder: bigint[]
  let slots: bigint[]
  let full: bigint[]
  let foreign: bigint
  let notOmnigem: bigint

  beforeAll(async () => {
    await fixture.newScope()
    algorand = fixture.context.algorand
    dispenser = (await algorand.account.dispenserFromEnvironment()) as unknown as Account
    const account = async (algos: number) => {
      const made = algorand.account.random() as unknown as Account
      await algorand.account.ensureFunded(made.addr, dispenser.addr, algokit.algos(algos))
      return made
    }
    deployer = await account(5_000)
    ;[creator, operator, publisher, alice, bob] = await Promise.all([account(100), account(100), account(100), account(100), account(100)])

    beacon = (await algorand.client.getTypedAppFactory(MockRandomnessBeaconFactory, { defaultSender: deployer.addr, defaultSigner: deployer.signer })
      .send.create.bare()).appClient
    universe = await buildAkitaUniverse({ fixture, ...as(deployer), apps: { vrfBeacon: beacon.appId } })
    config = { ...PRICES, operator: operator.addr.toString(), artPlugin: 0n, paused: false, gemUnlock: 1n, normalUnlock: 5n }
    kennel = (await algorand.client.getTypedAppFactory(OmnigemKennelFactory, { defaultSender: deployer.addr, defaultSigner: deployer.signer })
      .send.create.create({
        args: {
          version: '0.0.1', akitaDao: universe.dao.appId, akitaDaoEscrow: { name: '', app: 0n },
          omnigemCreator: creator.addr.toString(), config, cardUrl: CARD_URL,
        },
        extraProgramPages: 7,
        extraFee: microAlgo(5_000),
      })).appClient
    await algorand.account.ensureFunded(kennel.appAddress, dispenser.addr, microAlgo(0))

    const { appClient: pluginApp } = await algorand.client.getTypedAppFactory(OmnigemPluginFactory, { defaultSender: deployer.addr, defaultSigner: deployer.signer })
      .send.create.create({ args: { kennel: kennel.appId } })
    plugin = new OmnigemPluginSDK({ algorand, factoryParams: { appId: pluginApp.appId, defaultSender: deployer.addr, defaultSigner: deployer.signer } })

    for (const account of [alice, bob]) {
      await algorand.send.assetOptIn({ ...as(account), assetId: universe.aktaAssetId })
      await algorand.send.assetTransfer({ ...as(deployer), receiver: account.addr, assetId: universe.aktaAssetId, amount: 5_000_000_000n })
    }

    gemSets = []
    for (const heads of [['Third Eye', 'Mage Hat', 'Crown', 'Beanie'], ['Crown', 'None', 'Egg', 'Duck']]) {
      const set: bigint[] = []
      for (const [i, gem] of GEMS.entries()) {
        set.push(await newDog(alice, {
          Background: gem, Fur: gem, Head: heads[i], Eyes: ['Base', 'Bushy Brows', 'Snorkel', 'Tech Glasses'][i],
          Body: ['None', 'Ruby CyberTux', 'Toga', 'Scarf'][i],
        }))
      }
      // Crown with a Snorkel fits; the first set's Sapphire has the crown.
      gemSets.push(set)
    }
    normals = [await newDog(alice), await newDog(alice)]
    fodder = []
    for (let i = 0; i < 13; i++) fodder.push(await newDog(alice))
    d.goldFur = await newDog(alice, { Fur: 'Gold', Head: 'Crown', Back: 'Skis' })
    d.bobs = await newDog(bob)
    // Sixteen dogs that share no trait where the generator has 16 to give, and one more.
    full = []
    for (let i = 0; i < 17; i++) {
      full.push(await newDog(alice, {
        ...Object.fromEntries((['Back', 'Fur', 'Body', 'Head', 'Eyes', 'Snout'] as const).map((slot) => [slot, OMNIGEM_TRAITS[slot][i + (slot === 'Snout' ? 11 : 1)]])),
        ...(i === 0 ? { Background: 'Sapphire' } : {}),
      }))
    }
    slots = [await mint('AOG0001'), await mint('AOG0002')]
    for (const slot of slots) await give(slot, creator, operator)
    d.lateReveal = await newDog(operator)
    notOmnigem = await mint('OTHER01')
    foreign = await mint('AOG4000', bob)

    // The creator of every Omnigem is a sub-account of the DAO wallet, as on MainNet.
    await algorand.account.rekeyAccount(creator.addr, universe.dao.wallet.client.appAddress, { signer: creator.signer })
    await proposeAndExecute(algorand, universe.dao, [{ type: ProposalActionEnum.NewEscrow, escrow: 'collections', address: creator.addr.toString() }])
    await proposeAndExecute(algorand, universe.dao, [
      {
        type: ProposalActionEnum.AddPlugin, client: plugin, caller: publisher.addr.toString(), escrow: 'collections', sourceLink: '',
        useExecutionKey: false, methods: [{ name: plugin.publish(), cooldown: 0n }],
      },
    ])
    await proposeAndExecute(algorand, universe.dao, [
      {
        type: ProposalActionEnum.AddPlugin, client: plugin, callerType: CallerType.Global, escrow: '', sourceLink: '',
        useExecutionKey: true, fee: DEFAULT_CREATION, power: DEFAULT_UPGRADE_APP_PROPOSAL_POWER,
        duration: DEFAULT_UPGRADE_APP_VOTING_DURATION, participation: DEFAULT_UPGRADE_APP_PARTICIPATION, approval: DEFAULT_UPGRADE_APP_APPROVAL,
        methods: [{ name: plugin.configure(), cooldown: 0n }],
      },
    ])
    await setUpRevenueEscrow('rev_omnigems')
    config = { ...config, artPlugin: plugin.appId }
    await configure(config)

    await signedBy(operator).send.init({ args: { deposit: await deposit(operator) }, ...FEE })
    await signedBy(deployer).send.optIn({ args: { deposit: await deposit(deployer), asset: universe.aktaAssetId }, ...FEE })
  }, 900_000)

  describe('registration', () => {
    test('only the DAO wallet changes settings, and only the operator registers', async () => {
      expect((await kennel.state.global.config())?.artPlugin).toBe(plugin.appId)
      await expect(signedBy(operator).send.setConfig({ args: { config, cardUrl: '' } })).rejects.toThrow('errNdao')
      await expect(signedBy(alice).send.register({
        args: { deposit: await deposit(alice), assets: [normals[0]], traits: combo(normals[0]), artDue: false }, ...FEE,
      })).rejects.toThrow('errKop')
    })

    test('registers each Omnigem once, and returns what the deposit did not need', async () => {
      const before = await balance(operator.addr.toString())
      const result = await register([normals[0]])
      const fees = result.transactions.reduce((sum, txn) => sum + BigInt(txn.fee ?? 0), 0n)
      // one combination box
      expect(before - (await balance(operator.addr.toString())) - fees).toBe(9_700n)

      const rest = [...gemSets.flat(), normals[1], ...fodder, d.goldFur, d.bobs, ...full]
      for (let i = 0; i < rest.length; i += 4) await register(rest.slice(i, i + 4))
      expect(await comboOwner(combo(fodder[12]))).toBe(fodder[12])

      const free = encodeTraits({ ...BASE, Fur: 'Platinum' })
      await expect(register([normals[0]], false, Buffer.from(free))).rejects.toThrow('errKar')
      await expect(register([d.lateReveal], false, Buffer.from(combo(normals[0])))).rejects.toThrow('errKct')
      await expect(register([d.lateReveal], false, Buffer.from([0, 0, 0, 21, 0, 0, 0, 0, 0]))).rejects.toThrow('errKbt')
      await expect(register([d.lateReveal], false, Buffer.from(encodeTraits({ ...BASE, Background: 'Diamond' })))).rejects.toThrow('errKdi')
      await expect(register([slots[0]], false, Buffer.from(free))).rejects.toThrow('errKdi')
      await expect(register([notOmnigem], false, Buffer.from(free))).rejects.toThrow('errKno')
      await expect(register([foreign], false, Buffer.from(free))).rejects.toThrow('errKno')
    })
  })

  describe('diamonds', () => {
    let diamond: bigint

    test('the operator stocks only Diamond slots, each once', async () => {
      const stock = async (asset: bigint) => {
        const group = signedBy(operator).newGroup()
        group.optIn({ args: { deposit: await deposit(operator), asset }, ...FEE })
        group.stockDiamond({ args: { deposit: await deposit(operator), transfer: await send(operator, asset) }, ...FEE })
        return group.send({ populateAppCallResources: true })
      }
      await expect(claim(alice, gemSets[0])).rejects.toThrow('errKnd')
      await stock(slots[0])
      await stock(slots[1])
      await expect(stock(d.lateReveal)).rejects.toThrow('errKns')
    })

    test('a claim needs one unused gem of each color, held by the claimant', async () => {
      const [emerald, ruby, sapphire, topaz] = gemSets[0]
      await expect(claim(alice, [ruby, emerald, sapphire, topaz])).rejects.toThrow('errKwg')
      await expect(claim(alice, [emerald, ruby, sapphire, normals[0]])).rejects.toThrow('errKwg')
      await expect(claim(bob, gemSets[0])).rejects.toThrow('errKnh')
      await expect(claim(alice, gemSets[0], Buffer.concat(gemSets[1].map(combo)))).rejects.toThrow('errKtm')
    })

    test('claims the next diamond, keeps the gems, and draws its first traits', async () => {
      diamond = await claim(alice, gemSets[0])
      expect(diamond).toBe(slots[0])
      for (const gem of gemSets[0]) {
        expect(await held(alice, gem)).toBe(1n)
        expect((await dog(gem)).used).toBe(true)
      }
      const choices = await pool(diamond)
      expect([...choices.Fur].sort()).toEqual(['Diamond', 'Emerald', 'Ruby', 'Sapphire', 'Topaz'])
      expect([...choices.Head].sort()).toEqual(['Beanie', 'Crown', 'Mage Hat', 'Third Eye'])

      await expect(signedBy(publisher).send.draw({ args: { asset: diamond }, ...FEE })).rejects.toThrow('errKte')
      await expect(signedBy(alice).send.collect({ args: { asset: diamond }, ...FEE })).rejects.toThrow('errKro')
      await algorand.send.assetOptIn({ ...as(alice), assetId: diamond })
      await signedBy(publisher).send.collect({ args: { asset: diamond }, ...FEE })
      expect(await held(alice, diamond)).toBe(1n)
      expect(await held(kennel.appAddress.toString(), diamond)).toBeUndefined()

      const traits = await draw(diamond)
      expect(traits.Background).toBe('Diamond')
      for (const [slot, list] of Object.entries(choices)) expect(list).toContain(traits[slot as keyof OmnigemTraits])
      expect(await comboOwner(encodeTraits(traits))).toBe(diamond)
      expect(await dog(diamond)).toMatchObject({ tier: 5, unlocked: true, pending: false, artDue: true })
    })

    test('a used gem cannot claim again, whoever holds it', async () => {
      const [emerald, ruby, sapphire, topaz] = gemSets[1]
      await give(gemSets[0][0], alice, bob)
      for (const gem of [ruby, sapphire, topaz]) await give(gem, alice, bob)
      await expect(claim(bob, [gemSets[0][0], ruby, sapphire, topaz])).rejects.toThrow('errKgu')
      for (const gem of [ruby, sapphire, topaz, gemSets[0][0]]) await give(gem, bob, alice)
      expect((await kennel.state.box.dogs.value(emerald).catch(() => undefined))?.used ?? false).toBe(false)
    })

    test('a shuffle costs 50 AKTA, draws fitting combinations and frees the old one', async () => {
      let old = (await dog(diamond)).traits
      await expect(shuffle(alice, diamond, PRICES.diamondPrice - 1n)).rejects.toThrow('errIaam')
      await expect(shuffle(bob, diamond, PRICES.diamondPrice)).rejects.toThrow('errKnh')
      for (let i = 0; i < 8; i++) {
        await shuffle(alice, diamond, PRICES.diamondPrice)
        if (i === 0) {
          await expect(shuffle(alice, diamond, PRICES.diamondPrice)).rejects.toThrow('errKpe')
        }
        const traits = await draw(diamond)
        expect(eyesFit(traits.Eyes, traits.Head, traits.Body), JSON.stringify(traits)).toBe(true)
        expect(encodeTraits(traits)).not.toEqual(old)
        expect(await comboOwner(old)).toBeUndefined()
        old = encodeTraits(traits)
      }
      expect(await kennel.state.global.revenue()).toBe(8n * PRICES.diamondPrice)
      expect(await request(diamond).catch(() => undefined)).toBeUndefined()
      await expect(signedBy(publisher).send.draw({ args: { asset: diamond }, ...FEE })).rejects.toThrow('errKnp')
    })

    test('a boost raises the odds of one trait the dog can draw', async () => {
      await expect(shuffle(alice, diamond, PRICES.diamondPrice, [3n, 1n, 1n])).rejects.toThrow('errKbb')
      await expect(shuffle(alice, diamond, PRICES.diamondPrice, [3n, 7n, 1n])).rejects.toThrow('errIaam')
      await algorand.send.assetTransfer({ ...as(deployer), receiver: alice.addr, assetId: universe.aktaAssetId, amount: 10_000_000_000n })
      const units = 5_000n
      await shuffle(alice, diamond, PRICES.diamondPrice + units * PRICES.boostPrice, [3n, 7n, units])
      // 5,001 in 5,005: a wrong weighting would pass about one time in five
      expect((await draw(diamond)).Fur).toBe('Diamond')
    })

    test('an empty beacon read fails instead of moving the commitment', async () => {
      await shuffle(alice, diamond, PRICES.diamondPrice)
      const { round } = (await request(diamond))!
      await waitForRound(round + 4n)
      await beacon.send.setEmpty({ args: { empty: true } })
      await expect(signedBy(alice).send.draw({ args: { asset: diamond }, ...FEE })).rejects.toThrow('errKbn')
      await beacon.send.setEmpty({ args: { empty: false } })
      expect((await request(diamond))!.round).toBe(round)
      await draw(diamond)
    })

    test('the DAO gets the AKTA', async () => {
      const revenue = (await kennel.state.global.revenue())!
      expect(revenue).toBeGreaterThan(0n)
      const before = (await held(revenueEscrow, universe.aktaAssetId)) ?? 0n
      await signedBy(publisher).send.sweepRevenue({ args: {}, ...FEE })
      expect(await held(revenueEscrow, universe.aktaAssetId)).toBe(before + revenue)
      expect(await kennel.state.global.revenue()).toBe(0n)
    })

    test('only the art server publishes, only a due picture, and only the pointer changes', async () => {
      const traits = decodeTraits((await dog(diamond)).traits)
      const to = reserve()
      const before = await algorand.asset.getById(diamond)
      await expect(publish(diamond, { ...traits, Snout: 'Yo-yo' }, to)).rejects.toThrow('errKtm')
      await expect(publish(diamond, traits, to, alice)).rejects.toThrow()
      await expect(signedBy(operator).send.markPublished({ args: { asset: diamond, traits: encodeTraits(traits) } })).rejects.toThrow('errKap')

      await publish(diamond, traits, to)
      expect(await algorand.asset.getById(diamond)).toEqual({ ...before, reserve: to })
      expect((await dog(diamond)).artDue).toBe(false)
      await expect(publish(diamond, traits, reserve())).rejects.toThrow('errKnx')
      // never used here, so no picture is due
      await expect(publish(normals[1], traitsOf.get(normals[1])!, reserve())).rejects.toThrow('errKnx')
    })
  })

  describe('trade-ins and cards', () => {
    test('one trade-in unlocks a gem; the card joins its pool', async () => {
      const gem = gemSets[1][1]
      await expect(shuffle(alice, gem, PRICES.gemPrice)).rejects.toThrow('errKlk')
      await expect(tradeIn(alice, d.goldFur, d.bobs)).rejects.toThrow('errKnh')
      const card = await tradeIn(alice, d.goldFur, gem)
      expect((await dog(gem)).unlocked).toBe(true)
      expect((await pool(gem)).Fur).toEqual(['Ruby'])
      expect(await comboOwner(combo(d.goldFur))).toBeUndefined()
      expect(await dog(d.goldFur)).toMatchObject({ blank: true, artDue: true, traits: BLANK })
      await expect(tradeIn(alice, fodder[0], gem)).rejects.toThrow('errKau')

      await algorand.send.assetOptIn({ ...as(alice), assetId: card })
      await signedBy(alice).send.collect({ args: { asset: card }, ...FEE })
      await signedBy(alice).send.applyCard({ args: { transfer: await send(alice, card), asset: gem }, ...FEE })
      expect((await pool(gem)).Fur).toEqual(['Ruby', 'Gold'])
      expect((await pool(gem)).Back).toEqual([traitsOf.get(gem)!.Back, 'Skis'].filter((v, i, a) => a.indexOf(v) === i))
      await expect(algorand.asset.getById(card)).rejects.toThrow()

      await shuffle(alice, gem, PRICES.gemPrice)
      expect((await draw(gem)).Background).toBe('Ruby')
    })

    test('five trade-ins unlock a normal; with nothing to draw the fee comes back', async () => {
      const [target] = normals
      const cards: bigint[] = []
      for (let i = 0; i < 5; i++) {
        expect((await kennel.state.box.dogs.value(target).catch(() => undefined))?.unlocked ?? false).toBe(false)
        cards.push(await tradeIn(alice, fodder[i], target))
      }
      expect(await dog(target)).toMatchObject({ unlocked: true, credits: 5 })

      // Its pool holds only its own traits, so its own combination is the only one and is always taken.
      const akta = await held(alice, universe.aktaAssetId)
      await shuffle(alice, target, PRICES.normalPrice)
      expect(await held(alice, universe.aktaAssetId)).toBe(akta! - PRICES.normalPrice)
      await expect(signedBy(alice).send.applyUncollectedCard({ args: { card: cards[0], asset: target }, ...FEE })).rejects.toThrow('errKpe')
      expect(await draw(target)).toEqual(traitsOf.get(target))
      expect(await held(alice, universe.aktaAssetId)).toBe(akta)
      expect(await dog(target)).toMatchObject({ pending: false, artDue: false })

      // An uncollected card works for its owner only, and a card that adds nothing is kept.
      await expect(signedBy(bob).send.applyUncollectedCard({ args: { card: cards[0], asset: target }, ...FEE })).rejects.toThrow('errKnh')
      await signedBy(alice).send.applyUncollectedCard({ args: { card: cards[0], asset: target }, ...FEE })
      expect((await pool(target)).Snout).toEqual([traitsOf.get(target)!.Snout, traitsOf.get(fodder[0])!.Snout])

      // A card can be sold: the buyer uses it on a dog of their own.
      await algorand.send.assetOptIn({ ...as(alice), assetId: cards[1] })
      await signedBy(alice).send.collect({ args: { asset: cards[1] }, ...FEE })
      await give(cards[1], alice, bob)
      await expect(signedBy(bob).send.applyCard({ args: { transfer: await send(bob, cards[1]), asset: target }, ...FEE })).rejects.toThrow('errKnh')
    })

    test('a dog with 16 choices per trait still draws, and takes no 17th', async () => {
      const [target, ...others] = full
      const first = await tradeIn(alice, others[0], target)
      await signedBy(alice).send.applyUncollectedCard({ args: { card: first, asset: target }, ...FEE })
      // Each target takes one trade-in toward its unlock, so spread the rest over normals that stay locked.
      for (const [i, other] of others.slice(1).entries()) {
        const card = await tradeIn(alice, other, fodder[6 + Math.floor(i / 4)])
        const apply = signedBy(alice).send.applyUncollectedCard({ args: { card, asset: target }, ...FEE })
        if (i < 14) await apply
        else await expect(apply).rejects.toThrow('errKpf')
      }
      const choices = await pool(target)
      expect([choices.Back, choices.Fur, choices.Body, choices.Head, choices.Eyes, choices.Snout].map((list) => list.length)).toEqual([16, 16, 16, 16, 16, 16])
      for (let i = 0; i < 4; i++) {
        // boost the last eyes in the pool, the longest path
        const eyes = BigInt(OMNIGEM_TRAITS.Eyes.indexOf(choices.Eyes[15] as never))
        await shuffle(alice, target, PRICES.gemPrice + PRICES.boostPrice, [7n, eyes, 1n])
        const traits = await draw(target)
        expect(traits.Background).toBe('Sapphire')
        expect(eyesFit(traits.Eyes, traits.Head, traits.Body), JSON.stringify(traits)).toBe(true)
      }
    })

    test('a gem-only trait never joins a normal', async () => {
      const [target] = normals
      const gem = gemSets[1][0]
      const second = normals[1]
      // Trading in a Ruby CyberTux gem toward another normal makes a card with gem-only traits.
      const card = await tradeIn(alice, gemSets[0][1], second)
      await signedBy(alice).send.applyUncollectedCard({ args: { card, asset: target }, ...FEE })
      const choices = await pool(target)
      expect(choices.Fur).toEqual(['Black'])
      expect(choices.Body).toEqual(['None'])
      expect(choices.Head).toEqual(['None', 'Mage Hat'])
      expect(gem).toBeDefined()
    })

    test('a traded-in gem comes back blank, on its own tier, and still used', async () => {
      const asset = gemSets[0][1]
      expect(await dog(asset)).toMatchObject({ blank: true, used: true, tier: 2 })
      await algorand.send.assetOptIn({ ...as(bob), assetId: asset }).catch(() => undefined)
      const release = (to: Account) => signedBy(operator).send.releaseBlank({ args: { asset, receiver: to.addr.toString() }, ...FEE })
      await expect(release(bob)).rejects.toThrow('errKpd')
      await publish(asset, BLANK, reserve())
      const next = { ...traitsOf.get(asset)!, Snout: 'Yo-yo' }
      await expect(register([asset], true, Buffer.from(encodeTraits(next)))).rejects.toThrow('errKbl')
      await release(bob)
      expect(await held(bob, asset)).toBe(1n)

      await expect(register([asset], true, Buffer.from(encodeTraits({ ...next, Background: 'Topaz' })))).rejects.toThrow('errKtc')
      await register([asset], true, Buffer.from(encodeTraits(next)))
      expect(await dog(asset)).toMatchObject({ blank: false, used: true, unlocked: false, artDue: true, tier: 2 })
      await publish(asset, next, reserve())
    })

    test('a newly revealed Omnigem can be registered with its picture due', async () => {
      await register([d.lateReveal], true)
      await publish(d.lateReveal, traitsOf.get(d.lateReveal)!, reserve())
      expect((await dog(d.lateReveal)).artDue).toBe(false)
    })
  })

  test('the operator can pause; only the DAO resumes', async () => {
    await shuffle(alice, slots[0], PRICES.diamondPrice)
    await expect(signedBy(alice).send.pause({ args: {} })).rejects.toThrow('errKop')
    await signedBy(operator).send.pause({ args: {} })
    await expect(claim(alice, gemSets[1])).rejects.toThrow('errKpa')
    await expect(shuffle(alice, gemSets[1][1], PRICES.gemPrice)).rejects.toThrow('errKpa')
    // a paid shuffle still finishes
    await draw(slots[0])
    await configure(config)
    expect((await kennel.state.global.config())?.paused).toBe(false)
  })

  test('the contract keeps exactly what it owes', async () => {
    const info = await algorand.account.getInformation(kennel.appAddress)
    expect(info.balance.microAlgo - info.minBalance.microAlgo).toBe(0n)
    expect(await held(kennel.appAddress.toString(), universe.aktaAssetId)).toBe(await kennel.state.global.revenue())
  })
})
