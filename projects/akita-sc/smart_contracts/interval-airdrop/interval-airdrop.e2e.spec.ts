import { algo, Config, microAlgo } from '@algorandfoundation/algokit-utils'
import { algorandFixture } from '@algorandfoundation/algokit-utils/testing'
import type { AlgorandClient } from '@algorandfoundation/algokit-utils'
import type { TransactionSigner } from 'algosdk'
import { createHash } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { deployAkitaDAO } from '../../tests/fixtures/dao'
import { logger } from '../../tests/utils/logger'
import { TimeWarp } from '../../tests/utils/time'
import { IntervalAirdropClient, IntervalAirdropFactory, type AirdropSchedule, type AirdropWeightRule } from '../artifacts/interval-airdrop/IntervalAirdropClient'
import { MockAirdropStakingClient, MockAirdropStakingFactory } from '../artifacts/mocks/airdrop-staking/MockAirdropStakingClient'
import { MockRandomnessBeaconClient, MockRandomnessBeaconFactory } from '../artifacts/utils/types/MockRandomnessBeaconClient'

Config.configure({ populateAppCallResources: true })

const fixture = algorandFixture()

const PPM = 1_000_000n
const DAY = 86_400n
const TOKEN = 1_000_000n
const LOCK = 40
const HEARTBEAT = 10
// Governance assets are only ids to the airdrop; the mock staking answers for any id.
const AKTA = 9_001n
const BONES = 9_002n
// 'r' + drop id + address -> weight, and the payer record a sponsor adds
const REGISTRATION_MBR = 2_500n + 400n * 49n
const PAYER_RECORD_MBR = 28_500n

const INTERVAL = 100n
const MIN_GAP = 300n
const MAX_GAP = 1_000n
const REGISTRATION = 600n
const CLAIM = 600n

type User = { addr: string; signer: TransactionSigner }

describe('IntervalAirdrop: random drops on a schedule, paid by locked or held stake', () => {
  let algorand: AlgorandClient
  let admin: User
  let airdrop: IntervalAirdropClient
  let beacon: MockRandomnessBeaconClient
  let staking: MockAirdropStakingClient
  let timeWarp: TimeWarp
  let payoutAsset: bigint
  let salt: Uint8Array
  let start: bigint

  const extra = { extraFee: microAlgo(6_000) }
  const chainNow = async () => {
    const { lastRound } = await algorand.client.algod.status().do()
    return BigInt((await algorand.client.algod.block(lastRound).do()).block.header.timestamp)
  }
  const chainRound = async () => (await algorand.client.algod.status().do()).lastRound
  const user = async (funds = 20): Promise<User> => {
    const account = await algorand.account.random()
    await algorand.account.ensureFunded(account.addr, await algorand.account.dispenserFromEnvironment(), algo(funds))
    return { addr: account.addr.toString(), signer: account.signer }
  }
  const as = (who: User) => ({ sender: who.addr, signer: who.signer })
  const state = async () => (await airdrop.send.getState()).return!
  const drop = async (id: bigint) => (await airdrop.send.getDrop({ args: { id } })).return!
  const oddsAt = async (gap: bigint) => (await airdrop.send.oddsAt({ args: { gap } })).return!
  const schedule = (over: Partial<AirdropSchedule> = {}): AirdropSchedule => ({
    start, interval: INTERVAL, minGap: MIN_GAP, maxGap: MAX_GAP, oddsPpm: 500_000n, rampPpm: 0n, end: 0n, maxDrops: 0n, ...over,
  })
  const lockRule = (over: Partial<AirdropWeightRule> = {}): AirdropWeightRule => ({
    mode: 1n, assetA: AKTA, assetB: BONES, timeWeighted: true, minLockRemaining: 7n * DAY, gate: 0n, minVotes: 0n, voteWithin: 0n, ...over,
  })

  /** The draw the contract makes from `seed` for `epoch`. */
  const draw = (seed: Uint8Array, epoch: bigint) => {
    const epochBytes = Buffer.alloc(8)
    epochBytes.writeBigUInt64BE(epoch)
    const digest = createHash('sha256').update(Buffer.concat([seed, salt, epochBytes])).digest()
    return digest.readBigUInt64BE(0) % PPM
  }
  /** A beacon value whose draw for `epoch` fires (or not) at `odds`. */
  const seedFor = (epoch: bigint, odds: bigint, fire: boolean) => {
    for (let i = 0; i < 10_000; i++) {
      const seed = createHash('sha256').update(`seed-${i}`).digest()
      if ((draw(seed, epoch) < odds) === fire) return new Uint8Array(seed)
    }
    throw new Error('no seed found')
  }
  const warpToRound = async (round: bigint) => {
    const now = await chainRound()
    if (round > now) await timeWarp.warpForwardRounds(round - now)
  }
  /** Commit a roll, steer the beacon so it fires or not, and reveal it. */
  const roll = async (fire: boolean) => {
    await airdrop.send.commitRoll({ args: [] })
    const { pending, lastDrop } = await state()
    const odds = await oddsAt(pending.ts - lastDrop)
    await beacon.send.setSeed({ args: { seed: seedFor(pending.epoch, odds, fire) } })
    await warpToRound(pending.round + 4n)
    const fired = (await airdrop.send.revealRoll({ args: [], ...extra })).return
    return { fired, pending }
  }
  const registrationPayment = (payer: User, amount: bigint) =>
    algorand.createTransaction.payment({ ...as(payer), receiver: airdrop.appAddress, amount: microAlgo(amount) })
  const register = (payer: User, id: bigint, account: string, amount = REGISTRATION_MBR) =>
    airdrop.send.register({ ...as(payer), ...extra, args: { payment: registrationPayment(payer, amount), id, account, gateArgs: [] } })
  const lock = (who: string, asset: bigint, tokens: bigint, lastUpdate: bigint, expiration: bigint) =>
    staking.send.setStake({ args: { address: who, asset, type: LOCK, amount: tokens * TOKEN, lastUpdate, expiration } })
  const balance = async (address: string) => (await algorand.account.getInformation(address)).balance.microAlgos
  const assetBalance = async (address: string, asset: bigint) => {
    try {
      return (await algorand.asset.getAccountInformation(address, asset)).balance
    } catch {
      return 0n
    }
  }

  beforeAll(async () => {
    logger.setMode('silent')
    await fixture.newScope()
    algorand = fixture.context.algorand
    timeWarp = new TimeWarp(algorand)
    await timeWarp.resetTimeWarp()
    const dispenser = await algorand.account.dispenserFromEnvironment()
    admin = { addr: fixture.context.testAccount.toString(), signer: fixture.context.testAccount.signer }
    await algorand.account.ensureFunded(admin.addr, dispenser.addr, algo(1_000))

    beacon = (await algorand.client.getTypedAppFactory(MockRandomnessBeaconFactory, { defaultSender: admin.addr, defaultSigner: admin.signer }).send.create.bare()).appClient
    staking = (await algorand.client.getTypedAppFactory(MockAirdropStakingFactory, { defaultSender: admin.addr, defaultSigner: admin.signer }).send.create.bare()).appClient
    await algorand.account.ensureFunded(staking.appAddress, dispenser.addr, algo(10))
    const dao = await deployAkitaDAO({ fixture, sender: admin.addr, signer: admin.signer, apps: { staking: staking.appId, vrfBeacon: beacon.appId } })

    payoutAsset = (await algorand.send.assetCreate({ sender: admin.addr, signer: admin.signer, total: 10_000_000n * TOKEN, decimals: 6 })).assetId

    start = await chainNow()
    const factory = algorand.client.getTypedAppFactory(IntervalAirdropFactory, { defaultSender: admin.addr, defaultSigner: admin.signer })
    const args = { version: '1.0.0', akitaDao: dao.appId, admin: admin.addr, schedule: schedule(), windows: { registration: REGISTRATION, claim: CLAIM }, weightRule: lockRule() }
    await expect(factory.send.create.create({ args: { ...args, schedule: schedule({ interval: 0n }) } })).rejects.toThrow(/errBsch/)
    await expect(factory.send.create.create({ args: { ...args, weightRule: lockRule({ mode: 3n }) } })).rejects.toThrow(/errBwgt/)
    airdrop = (await factory.send.create.create({ args })).appClient
    await algorand.account.ensureFunded(airdrop.appAddress, dispenser.addr, algo(1))

    const info = await algorand.client.algod.getApplicationByID(airdrop.appId).do()
    const saltEntry = info.params!.globalState!.find((kv) => Buffer.from(kv.key).toString() === 'salt')!
    salt = saltEntry.value.bytes
    expect(salt.length).toBe(32)
  })

  afterAll(async () => {
    await timeWarp.resetTimeWarp()
    logger.setMode('full')
  })

  test('only the admin configures; payouts must name opted-in assets', async () => {
    const outsider = await user()
    await expect(airdrop.send.setSchedule({ ...as(outsider), args: { schedule: schedule() } })).rejects.toThrow(/errAdrp/)
    await expect(airdrop.send.setPaused({ ...as(outsider), args: { paused: true } })).rejects.toThrow(/errAdrp/)
    await expect(airdrop.send.withdraw({ ...as(outsider), args: { asset: 0n, amount: 1n } })).rejects.toThrow(/errAdrp/)
    await expect(airdrop.send.setPayouts({ args: { payouts: [[payoutAsset, 1n, 1n]] } })).rejects.toThrow(/errBpay/)

    // Anyone may opt the program in by paying the minimum balance; the admin funds it like any account.
    await airdrop.send.optIn({ ...as(outsider), ...extra, args: { payment: registrationPayment(outsider, 100_000n), asset: payoutAsset } })
    await algorand.send.assetTransfer({ sender: admin.addr, signer: admin.signer, receiver: airdrop.appAddress, assetId: payoutAsset, amount: 1_000_000n * TOKEN })
    await algorand.send.payment({ sender: admin.addr, signer: admin.signer, receiver: airdrop.appAddress, amount: algo(100) })

    await expect(airdrop.send.setPayouts({ args: { payouts: [[0n, 2n, 10_001n]] } })).rejects.toThrow(/errBpay/)
    await expect(airdrop.send.setPayouts({ args: { payouts: [[0n, 1n, 1n], [0n, 1n, 2n]] } })).rejects.toThrow(/errBpay/)
    // 10 ALGO, and half of the free payout asset, each drop
    await airdrop.send.setPayouts({ args: { payouts: [[0n, 1n, 10_000_000n], [payoutAsset, 2n, 5_000n]] } })
  })

  test('odds: none before minGap, the base odds plus the ramp after it, certainty at maxGap', async () => {
    await airdrop.send.setSchedule({ args: { schedule: schedule({ oddsPpm: 200_000n, rampPpm: 50_000n }) } })
    expect(await oddsAt(MIN_GAP - 1n)).toBe(0n)
    expect(await oddsAt(MIN_GAP)).toBe(200_000n)
    expect(await oddsAt(MIN_GAP + INTERVAL - 1n)).toBe(200_000n)
    expect(await oddsAt(MIN_GAP + 3n * INTERVAL)).toBe(350_000n)
    expect(await oddsAt(MAX_GAP - 1n)).toBe(500_000n)
    expect(await oddsAt(MAX_GAP)).toBe(PPM)
    await airdrop.send.setSchedule({ args: { schedule: schedule({ maxGap: 0n, oddsPpm: 900_000n, rampPpm: 100_000n }) } })
    expect(await oddsAt(MIN_GAP + 5n * INTERVAL)).toBe(PPM)
    await airdrop.send.setSchedule({ args: { schedule: schedule() } })
  })

  test('one roll per epoch, revealed only after its beacon round, and a miss changes nothing', async () => {
    expect((await airdrop.send.canCommit({ args: [] })).return).toBe(true)
    await airdrop.send.commitRoll({ args: [] })
    expect((await airdrop.send.canCommit({ args: [] })).return).toBe(false)
    await expect(airdrop.send.commitRoll({ args: [], note: 'again' })).rejects.toThrow(/errRpnd/)
    await expect(airdrop.send.revealRoll({ args: [], ...extra })).rejects.toThrow(/errNetm/)

    const { pending, lastDrop } = await state()
    expect(pending.ts).toBeGreaterThanOrEqual(start)
    await beacon.send.setSeed({ args: { seed: seedFor(pending.epoch, await oddsAt(pending.ts - lastDrop), false) } })
    await warpToRound(pending.round + 4n)
    expect((await airdrop.send.revealRoll({ args: [], ...extra })).return).toBe(false)
    const after = await state()
    expect(after.drops).toBe(0n)
    expect(after.lastDrop).toBe(lastDrop)
    expect(after.pending.round).toBe(0n)

    // The same epoch cannot roll again; the next one can.
    if ((await chainNow() - start) / INTERVAL === pending.epoch) {
      await expect(airdrop.send.commitRoll({ args: [], note: 'same epoch' })).rejects.toThrow(/errRold/)
    }
    await timeWarp.timeWarp(INTERVAL)
    const second = await roll(false)
    expect(second.fired).toBe(false)
    expect(second.pending.epoch).toBeGreaterThan(pending.epoch)
  })

  let alice: User
  let bob: User
  let carol: User
  let dave: User
  let keeper: User
  let firstDrop: { commitTs: bigint; firedTs: bigint }

  test('a fired roll reserves the payouts and holds the next drop off for minGap', async () => {
    ;[alice, bob, carol, dave, keeper] = await Promise.all([user(), user(), user(), user(), user()])
    const now = await chainNow()
    // alice: long locks, BONES the smaller; dave: half a year left; carol: 3 days left.
    await lock(alice.addr, AKTA, 1_000n, now - 10n, now + 400n * DAY)
    await lock(alice.addr, BONES, 500n, now - 10n, now + 400n * DAY)
    await lock(dave.addr, AKTA, 800n, now - 10n, now + 182n * DAY + DAY / 2n)
    await lock(dave.addr, BONES, 800n, now - 10n, now + 182n * DAY + DAY / 2n)
    await lock(carol.addr, AKTA, 800n, now - 10n, now + 3n * DAY)
    await lock(carol.addr, BONES, 800n, now - 10n, now + 3n * DAY)

    await timeWarp.timeWarp(INTERVAL)
    const free = (await airdrop.send.getFree({ args: { asset: payoutAsset } })).return!
    const { fired, pending } = await roll(true)
    expect(fired).toBe(true)
    // bob locks only after the commit: his lock does not count for this drop.
    await lock(bob.addr, AKTA, 5_000n, pending.ts + 1n, pending.ts + 400n * DAY)
    await lock(bob.addr, BONES, 5_000n, pending.ts + 1n, pending.ts + 400n * DAY)

    const s = await state()
    expect(s.drops).toBe(1n)
    expect(s.lastDrop).toBe(pending.ts)
    const d = await drop(0n)
    firstDrop = d
    expect(d.commitTs).toBe(pending.ts)
    expect(d.registrationEnd).toBe(d.firedTs + REGISTRATION)
    expect(d.claimEnd).toBe(d.firedTs + REGISTRATION + CLAIM)
    expect(d.assets).toEqual([0n, payoutAsset])
    expect(d.amounts).toEqual([10_000_000n, free / 2n])
    expect((await airdrop.send.getReserved({ args: { asset: 0n } })).return).toBe(10_000_000n)
    expect((await airdrop.send.getReserved({ args: { asset: payoutAsset } })).return).toBe(free / 2n)

    await timeWarp.timeWarp(INTERVAL)
    expect((await airdrop.send.canCommit({ args: [] })).return).toBe(false)
    await expect(airdrop.send.commitRoll({ args: [], note: 'too early' })).rejects.toThrow(/errTery/)
  })

  test('registration reads locks as they stood before the commit, time-weighted like DAO power', async () => {
    const weightOf = async (who: string) => (await airdrop.send.weightOf({ args: { id: 0n, account: who, gateArgs: [] }, ...extra })).return!
    const daysLeft = (expiration: bigint) => { const d = (expiration - firstDrop.firedTs) / DAY; return d > 365n ? 365n : d }
    const aliceWeight = 500n * TOKEN // BONES is the smaller, and more than a year is left
    expect(await weightOf(alice.addr)).toBe(aliceWeight)
    expect(await weightOf(bob.addr)).toBe(0n)
    expect(await weightOf(carol.addr)).toBe(0n)
    const daveExpiry = (await staking.send.getInfo({ args: { address: dave.addr, stake: { asset: AKTA, type: LOCK } } })).return!.expiration
    const daveWeight = (800n * TOKEN * daysLeft(daveExpiry)) / 365n
    expect(await weightOf(dave.addr)).toBe(daveWeight)

    await expect(register(bob, 0n, bob.addr)).rejects.toThrow(/errNelg/)
    await expect(register(carol, 0n, carol.addr)).rejects.toThrow(/errNelg/)
    await expect(register(alice, 0n, alice.addr, REGISTRATION_MBR - 1n)).rejects.toThrow(/errIpay/)
    await register(alice, 0n, alice.addr)
    await expect(register(alice, 0n, alice.addr)).rejects.toThrow(/errArgd/)
    // A keeper registers dave and pays for it, with the payer record on top.
    await register(keeper, 0n, dave.addr, REGISTRATION_MBR + PAYER_RECORD_MBR)

    const d = await drop(0n)
    expect(d.totalWeight).toBe(aliceWeight + daveWeight)
    expect(d.registrants).toBe(2n)
    expect((await airdrop.send.getRegistration({ args: { id: 0n, account: dave.addr } })).return).toBe(daveWeight)
  })

  test('claims pay pro rata after registration ends; what cannot be paid returns at close', async () => {
    await expect(airdrop.send.claim({ args: { id: 0n, account: alice.addr }, ...extra })).rejects.toThrow(/errRgop/)
    await timeWarp.timeWarp(REGISTRATION + 1n)
    await expect(register(keeper, 0n, carol.addr)).rejects.toThrow(/errRgcl/)

    const d = await drop(0n)
    const aliceWeight = (await airdrop.send.getRegistration({ args: { id: 0n, account: alice.addr } })).return!
    const daveWeight = d.totalWeight - aliceWeight
    const share = (i: number, w: bigint) => (d.amounts[i] * w) / d.totalWeight

    // alice holds the payout asset; dave never opted in, so his share of it stays in the pool.
    await algorand.send.assetOptIn({ sender: alice.addr, signer: alice.signer, assetId: payoutAsset })
    const aliceAlgo = await balance(alice.addr)
    await airdrop.send.claim({ ...as(keeper), args: { id: 0n, account: alice.addr }, ...extra })
    expect(await assetBalance(alice.addr, payoutAsset)).toBe(share(1, aliceWeight))
    // her share plus her own registration deposit back
    expect((await balance(alice.addr)) - aliceAlgo).toBe(share(0, aliceWeight) + REGISTRATION_MBR)
    await expect(airdrop.send.claim({ args: { id: 0n, account: alice.addr }, ...extra, note: 'again' })).rejects.toThrow(/errNrgs/)

    const daveAlgo = await balance(dave.addr)
    const keeperAlgo = await balance(keeper.addr)
    await airdrop.send.claim({ args: { id: 0n, account: dave.addr }, ...extra })
    expect((await balance(dave.addr)) - daveAlgo).toBe(share(0, daveWeight))
    // the keeper paid the deposit, so it gets it back
    expect((await balance(keeper.addr)) - keeperAlgo).toBe(REGISTRATION_MBR + PAYER_RECORD_MBR)

    const after = await drop(0n)
    expect(after.paid).toEqual([share(0, aliceWeight) + share(0, daveWeight), share(1, aliceWeight)])
    expect(after.registrants).toBe(0n)

    await expect(airdrop.send.closeDrop({ args: { id: 0n } })).rejects.toThrow(/errDopn/)
    await timeWarp.timeWarp(CLAIM + 1n)
    await expect(airdrop.send.claim({ args: { id: 0n, account: dave.addr }, ...extra, note: 'late' })).rejects.toThrow(/errClcl/)
    await airdrop.send.closeDrop({ args: { id: 0n } })
    expect((await drop(0n)).closed).toBe(true)
    expect((await airdrop.send.getReserved({ args: { asset: 0n } })).return).toBe(0n)
    expect((await airdrop.send.getReserved({ args: { asset: payoutAsset } })).return).toBe(0n)

    // Free balance only: an overdraw is refused, the rest goes to the admin.
    const free = (await airdrop.send.getFree({ args: { asset: payoutAsset } })).return!
    await expect(airdrop.send.withdraw({ args: { asset: payoutAsset, amount: free + 1n }, ...extra })).rejects.toThrow(/errOvdr/)
    await airdrop.send.withdraw({ args: { asset: payoutAsset, amount: TOKEN }, ...extra })
  })

  test('a roll past maxGap fires for certain, and an empty drop can close once registration ends', async () => {
    // No odds at all between the gaps: only the forced draw can fire.
    await airdrop.send.setSchedule({ args: { schedule: schedule({ oddsPpm: 0n }) } })
    const { lastDrop } = await state()
    const now = await chainNow()
    expect(await oddsAt(MAX_GAP - 1n)).toBe(0n)
    expect(await oddsAt(MAX_GAP)).toBe(PPM)
    if (now - lastDrop < MAX_GAP) await timeWarp.timeWarp(MAX_GAP - (now - lastDrop) + 1n)
    const { fired, pending } = await roll(true)
    expect(fired).toBe(true)
    expect(pending.ts - lastDrop).toBeGreaterThanOrEqual(MAX_GAP)

    await expect(airdrop.send.closeDrop({ args: { id: 1n } })).rejects.toThrow(/errDopn/)
    await timeWarp.timeWarp(REGISTRATION + 1n)
    await airdrop.send.closeDrop({ args: { id: 1n } })
    expect((await airdrop.send.getReserved({ args: { asset: 0n } })).return).toBe(0n)
    await airdrop.send.setSchedule({ args: { schedule: schedule() } })
  })

  test('heartbeat weights take the smallest sample from before the commit', async () => {
    await airdrop.send.setWeightRule({ args: { weightRule: lockRule({ mode: 2n, assetA: AKTA, assetB: 0n }) } })
    const holder = await user()
    const late = await user()
    const enrolled = (await chainNow()) - 50n
    await staking.send.setStake({ args: { address: holder.addr, asset: AKTA, type: HEARTBEAT, amount: 0n, lastUpdate: enrolled, expiration: 0n } })

    await timeWarp.timeWarp(MIN_GAP)
    const { fired, pending } = await roll(true)
    expect(fired).toBe(true)
    const id = (await state()).drops - 1n
    const t = pending.ts
    // 300 and 500 sampled before the commit, 900 after it (a balance bought on the news does not count).
    await staking.send.setHeartbeats({ args: { address: holder.addr, asset: AKTA, held: [500n, 300n, 900n, 0n], timestamps: [t - 300n, t - 100n, t + 10n, 0n] } })
    // enrolled for heartbeats only after the commit
    await staking.send.setStake({ args: { address: late.addr, asset: AKTA, type: HEARTBEAT, amount: 0n, lastUpdate: t + 1n, expiration: 0n } })
    await staking.send.setHeartbeats({ args: { address: late.addr, asset: AKTA, held: [900n, 900n, 900n, 900n], timestamps: [t - 300n, t - 200n, t - 100n, t - 50n] } })

    expect((await airdrop.send.weightOf({ args: { id, account: holder.addr, gateArgs: [] }, ...extra })).return).toBe(300n)
    expect((await airdrop.send.weightOf({ args: { id, account: late.addr, gateArgs: [] }, ...extra })).return).toBe(0n)
    await register(holder, id, holder.addr)
    expect((await drop(id)).totalWeight).toBe(300n)
  })

  test('a vote requirement filters registrations, and a paused program takes no commits', async () => {
    const id = (await state()).drops - 1n
    await airdrop.send.setWeightRule({ args: { weightRule: lockRule({ minVotes: 1n }) } })
    // alice still has her locks, but has never voted in the DAO.
    expect((await airdrop.send.weightOf({ args: { id, account: alice.addr, gateArgs: [] }, ...extra })).return).toBe(0n)
    await airdrop.send.setWeightRule({ args: { weightRule: lockRule() } })

    await airdrop.send.setPaused({ args: { paused: true } })
    await timeWarp.timeWarp(MIN_GAP + INTERVAL)
    await expect(airdrop.send.commitRoll({ args: [] })).rejects.toThrow(/errPaus/)
    await airdrop.send.setPaused({ args: { paused: false } })

    // The schedule's end and drop cap stop commits too.
    await airdrop.send.setSchedule({ args: { schedule: schedule({ maxDrops: (await state()).drops }) } })
    await expect(airdrop.send.commitRoll({ args: [], note: 'capped' })).rejects.toThrow(/errEndd/)
    await airdrop.send.setSchedule({ args: { schedule: schedule({ end: (await chainNow()) - 1n }) } })
    await expect(airdrop.send.commitRoll({ args: [], note: 'ended' })).rejects.toThrow(/errEndd/)
  })
})
