/**
 * The DAO launch, rehearsed end to end on LocalNet (docs/dao-launch/PLAYBOOK.md): drop first, no sale.
 *
 * AKTA holders lock AKTA; nobody holds BONES, so nobody can govern and the launch check refuses. A one-shot
 * IntervalAirdrop (the genesis drop) pays BONES pro rata to AKTA locked before its roll was committed. The
 * holders lock that BONES; the creator sets the launch thresholds; the check passes; the DAO is initialized.
 * Then a staker proposes, others vote, the vote is finalized after its duration and executed, while a holder
 * below the proposal threshold is refused. Real Staking, real ASAs; only the randomness beacon is a mock.
 */
import { algo, Config, microAlgo } from '@algorandfoundation/algokit-utils'
import { algorandFixture } from '@algorandfoundation/algokit-utils/testing'
import type { AlgorandClient } from '@algorandfoundation/algokit-utils'
import { AkitaDaoSDK, EMPTY_CID, ProposalActionEnum } from 'akita-sdk/dao'
import type { TransactionSigner } from 'algosdk'
import { createHash } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import {
  assessGovernance, LAUNCH_THRESHOLDS, planThresholds, readLocks, readProposalSettings, runThresholds,
} from '../scripts/lib/governance-readiness'
import { AbstractedAccountMbrFactory } from '../smart_contracts/artifacts/arc58/account/AbstractedAccountMBRClient'
import { IntervalAirdropClient, IntervalAirdropFactory } from '../smart_contracts/artifacts/interval-airdrop/IntervalAirdropClient'
import { StakingClient } from '../smart_contracts/artifacts/staking/StakingClient'
import { MockRandomnessBeaconClient, MockRandomnessBeaconFactory } from '../smart_contracts/artifacts/utils/types/MockRandomnessBeaconClient'
import { deployAbstractedAccountFactory } from './fixtures/abstracted-account'
import { deployAkitaDAO, deployAkitaDAOProposalValidator } from './fixtures/dao'
import { deployEscrowFactory } from './fixtures/escrow'
import { deployStaking } from './fixtures/staking'
import { logger } from './utils/logger'
import { TimeWarp } from './utils/time'

Config.configure({ populateAppCallResources: true })

const fixture = algorandFixture()

const TOKEN = 1_000_000n
const DAY = 86_400n
const LOCK = 40
const APPROVE = 10
const REJECT = 20
const STATUS_APPROVED = 40
const STATUS_EXECUTED = 50
const STAKES_MBR = 32_100n
const TOTALS_MBR = 15_700n
const ASSET_OPT_IN_MBR = 100_000n
const REGISTRATION_MBR = 2_500n + 400n * 49n
const GENESIS_BONES = 600_000n * TOKEN
const REGISTRATION = 600n
const CLAIM = 3_600n

type User = { addr: string; signer: TransactionSigner }

describe('DAO launch rehearsal: genesis BONES drop to AKTA lockers, launch thresholds, initialize, first voted proposal', () => {
  let algorand: AlgorandClient
  let creator: User
  let dao: AkitaDaoSDK
  let staking: StakingClient
  let beacon: MockRandomnessBeaconClient
  let airdrop: IntervalAirdropClient
  let timeWarp: TimeWarp
  let akta: bigint
  let bones: bigint
  let holders: User[]
  let small: User
  let previousWalletMbrAppId: string | undefined

  const as = (who: User) => ({ sender: who.addr, signer: who.signer })
  const extra = { extraFee: microAlgo(6_000) }
  const chainNow = async () => {
    const { lastRound } = await algorand.client.algod.status().do()
    return BigInt((await algorand.client.algod.block(lastRound).do()).block.header.timestamp)
  }
  const user = async (): Promise<User> => {
    const account = await algorand.account.random()
    await algorand.account.ensureFunded(account.addr, await algorand.account.dispenserFromEnvironment(), algo(60))
    const who = { addr: account.addr.toString(), signer: account.signer }
    for (const assetId of [akta, bones]) await algorand.send.assetOptIn({ ...as(who), assetId })
    return who
  }
  const assetBalance = async (address: string, asset: bigint) => (await algorand.asset.getAccountInformation(address, asset)).balance
  /** Lock `amount` of `asset` in Staking (type LOCK) for `days` days. */
  const lock = async (who: User, asset: bigint, amount: bigint, days: bigint) => {
    const payment = algorand.createTransaction.payment({ ...as(who), receiver: staking.appAddress, amount: microAlgo(STAKES_MBR) })
    const assetXfer = algorand.createTransaction.assetTransfer({ ...as(who), assetId: asset, receiver: staking.appAddress, amount })
    await staking.send.stakeAsa({ ...as(who), args: { payment, assetXfer, type: LOCK, amount, expiration: (await chainNow()) + days * DAY } })
  }
  const governance = async () => {
    const locks = await readLocks(algorand, staking.appId, [akta, bones])
    return assessGovernance(locks, akta, bones, await readProposalSettings(dao), await chainNow())
  }

  beforeAll(async () => {
    logger.setMode('silent')
    await fixture.newScope()
    algorand = fixture.context.algorand
    timeWarp = new TimeWarp(algorand)
    await timeWarp.resetTimeWarp()
    const dispenser = await algorand.account.dispenserFromEnvironment()
    creator = { addr: fixture.context.testAccount.toString(), signer: fixture.context.testAccount.signer }
    await algorand.account.ensureFunded(creator.addr, dispenser.addr, algo(2_000))

    previousWalletMbrAppId = process.env.WALLET_MBR_APP_ID
    const { appClient: walletMbr } = await algorand.client.getTypedAppFactory(AbstractedAccountMbrFactory, { defaultSender: creator.addr, defaultSigner: creator.signer }).send.create.bare()
    process.env.WALLET_MBR_APP_ID = walletMbr.appId.toString()

    beacon = (await algorand.client.getTypedAppFactory(MockRandomnessBeaconFactory, { defaultSender: creator.addr, defaultSigner: creator.signer }).send.create.bare()).appClient
    const escrowFactory = await deployEscrowFactory({ fixture, sender: creator.addr, signer: creator.signer })
    const validator = await deployAkitaDAOProposalValidator({ fixture, sender: creator.addr, signer: creator.signer })
    dao = await deployAkitaDAO({
      fixture, sender: creator.addr, signer: creator.signer,
      apps: { escrow: escrowFactory.appId, daoProposalValidator: validator.appId, vrfBeacon: beacon.appId },
    })
    await algorand.account.ensureFunded(dao.readerAccount, dispenser.addr, algo(1))
    staking = await deployStaking({ fixture, sender: creator.addr, signer: creator.signer, args: { akitaDao: dao.appId } })
    await algorand.account.ensureFunded(staking.appAddress, dispenser.addr, algo(1))

    const asset = async (name: string) => (await algorand.send.assetCreate({ ...as(creator), total: 10n ** 15n, decimals: 6, assetName: name, unitName: name })).assetId
    akta = await asset('AKTA')
    bones = await asset('BONES')
    for (const a of [akta, bones]) {
      const payment = algorand.createTransaction.payment({ ...as(creator), receiver: staking.appAddress, amount: microAlgo(TOTALS_MBR + ASSET_OPT_IN_MBR) })
      await staking.send.optIn({ ...as(creator), args: { payment, asset: a }, extraFee: microAlgo(1_000) })
    }

    const walletFactory = await deployAbstractedAccountFactory({
      fixture, sender: creator.addr, signer: creator.signer, args: { akitaDao: dao.appId, version: '0.0.1', escrowFactory: escrowFactory.appId },
    })
    const daoCreator = async (actions: Parameters<typeof dao.newProposal>[0]['actions']) => {
      const { total } = await dao.proposalCost({ actions })
      await dao.client.appClient.fundAppAccount({ amount: microAlgo(total) })
      const { return: id } = await dao.newProposal({ cid: EMPTY_CID, actions })
      await dao.client.send.executeProposal({ args: { proposalId: id! } })
    }
    await daoCreator([{ type: ProposalActionEnum.UpdateFields, field: 'aal', value: { wallet: walletFactory.appId, staking: staking.appId } }])
    await daoCreator([{ type: ProposalActionEnum.UpdateFields, field: 'akita_assets', value: { akta, bones } }])
    await dao.client.appClient.fundAppAccount({ amount: microAlgo(await dao.setupCost()) })
    await dao.setup()

    // Six AKTA holders; the last holds little.
    holders = []
    for (let i = 0; i < 5; i++) holders.push(await user())
    small = await user()
    for (const h of holders) await algorand.send.assetTransfer({ ...as(creator), assetId: akta, receiver: h.addr, amount: 120_000n * TOKEN })
    await algorand.send.assetTransfer({ ...as(creator), assetId: akta, receiver: small.addr, amount: 2_000n * TOKEN })
  })

  afterAll(async () => {
    await timeWarp.resetTimeWarp()
    if (previousWalletMbrAppId === undefined) delete process.env.WALLET_MBR_APP_ID
    else process.env.WALLET_MBR_APP_ID = previousWalletMbrAppId
    logger.setMode('full')
  })

  test('L1: AKTA locked but no BONES anywhere: nobody can govern, so the launch check blocks', async () => {
    for (const h of [...holders, small]) await lock(h, akta, await assetBalance(h.addr, akta), 364n)
    const report = await governance()
    expect(report.lockedAkta).toBe(602_000n * TOKEN)
    expect(report.lockedBones).toBe(0n)
    expect(report.voters).toBe(0)
    expect(report.problems[0]).toMatch(/No account has governance power/)
  })

  test('L2: the genesis drop pays BONES pro rata to AKTA locked before the roll', async () => {
    const now = await chainNow()
    const factory = algorand.client.getTypedAppFactory(IntervalAirdropFactory, { defaultSender: creator.addr, defaultSigner: creator.signer })
    airdrop = (await factory.send.create.create({
      args: {
        version: '1.0.0', akitaDao: dao.appId, admin: creator.addr,
        // one roll, certain to fire
        schedule: { start: now, interval: 100n, minGap: 0n, maxGap: 0n, oddsPpm: 1_000_000n, rampPpm: 0n, end: 0n, maxDrops: 1n },
        windows: { registration: REGISTRATION, claim: CLAIM },
        weightRule: { mode: 1n, assetA: akta, assetB: 0n, timeWeighted: true, minLockRemaining: 7n * DAY, gate: 0n, minVotes: 0n, voteWithin: 0n },
      },
    })).appClient
    await algorand.account.ensureFunded(airdrop.appAddress, await algorand.account.dispenserFromEnvironment(), algo(2))
    await airdrop.send.optIn({ ...as(creator), ...extra, args: { payment: algorand.createTransaction.payment({ ...as(creator), receiver: airdrop.appAddress, amount: microAlgo(ASSET_OPT_IN_MBR) }), asset: bones } })
    await algorand.send.assetTransfer({ ...as(creator), assetId: bones, receiver: airdrop.appAddress, amount: GENESIS_BONES })
    await airdrop.send.setPayouts({ args: { payouts: [[bones, 1n, GENESIS_BONES]] } })

    // A late locker, after the commit, gets nothing. (A lock in the commit's own block, with the same
    // timestamp, would count: harmless, as the beacon value the roll uses comes 8 or more rounds later.)
    await airdrop.send.commitRoll({ args: [] })
    await timeWarp.timeWarp(5n)
    const late = await user()
    await algorand.send.assetTransfer({ ...as(creator), assetId: akta, receiver: late.addr, amount: 500_000n * TOKEN })
    await lock(late, akta, 500_000n * TOKEN, 364n)
    const { pending } = (await airdrop.send.getState()).return!
    await beacon.send.setSeed({ args: { seed: new Uint8Array(createHash('sha256').update('genesis').digest()) } })
    await timeWarp.warpForwardRounds(pending.round + 4n - (await algorand.client.algod.status().do()).lastRound)
    expect((await airdrop.send.revealRoll({ args: [], ...extra })).return).toBe(true)

    for (const h of [...holders, small, late]) {
      const payment = algorand.createTransaction.payment({ ...as(h), receiver: airdrop.appAddress, amount: microAlgo(REGISTRATION_MBR) })
      const register = airdrop.send.register({ ...as(h), ...extra, args: { payment, id: 0n, account: h.addr, gateArgs: [] } })
      if (h === late) await expect(register).rejects.toThrow(/errNelg/)
      else await register
    }
    await timeWarp.timeWarp(REGISTRATION + 10n)
    for (const h of [...holders, small]) await airdrop.send.claim({ ...as(creator), ...extra, args: { id: 0n, account: h.addr } })
    await timeWarp.resetTimeWarp()

    // 120,000 / 602,000 of 600,000 BONES each, 2,000 / 602,000 to the small holder (time weighting and
    // rounding down can shave a base unit; the rest stays in the program).
    const near = async (address: string, expected: bigint) => {
      const got = await assetBalance(address, bones)
      expect(got).toBeLessThanOrEqual(expected)
      expect(got).toBeGreaterThanOrEqual(expected - 1n)
    }
    for (const h of holders) await near(h.addr, (GENESIS_BONES * 120_000n) / 602_000n)
    await near(small.addr, (GENESIS_BONES * 2_000n) / 602_000n)
    expect(await assetBalance(late.addr, bones)).toBe(0n)
  })

  test('L3-L4: holders lock their BONES, the creator sets the launch thresholds, and the check passes', async () => {
    for (const h of [...holders, small]) await lock(h, bones, await assetBalance(h.addr, bones), 364n)

    // The deployed defaults would let a few hundred tokens propose anything: replace them before launch.
    const changes = planThresholds(await readProposalSettings(dao), LAUNCH_THRESHOLDS)
    expect(changes.length).toBeGreaterThan(0)
    const { proposalActionLimit } = await dao.getGlobalState()
    await runThresholds(algorand, dao, changes, Number(proposalActionLimit), () => {})
    expect(planThresholds(await readProposalSettings(dao), LAUNCH_THRESHOLDS)).toEqual([])

    const report = await governance()
    expect(report.problems).toEqual([])
    expect(report.voters).toBe(6)
    const upgrade = report.classes.find((c) => c.field === 'upgrade_app_ps')!
    expect(upgrade.proposers).toBe(5)
    expect(upgrade.holdersForQuorum).toBe(2)
    expect(report.classes.find((c) => c.field === 'update_fields_ps')!.proposers).toBe(5)
  })

  test('L5: initialize, then only stakers propose and a vote decides', async () => {
    await dao.initialize()
    expect((await dao.getGlobalState()).state).toBe(2)

    const actions = [{ type: ProposalActionEnum.UpdateFields as const, field: 'min_rewards_impact' as const, value: 742 }]
    const { total, duration } = await dao.proposalCost({ actions })
    expect(duration).toBe(LAUNCH_THRESHOLDS.update_fields_ps.duration)

    // Below the 10,000 power threshold: refused.
    await expect(dao.newProposal({ ...as(small), cid: EMPTY_CID, actions })).rejects.toThrow(/errLpow/)
    // The creator holds no stake and no longer proposes.
    await expect(dao.newProposal({ ...as(creator), cid: EMPTY_CID, actions })).rejects.toThrow(/errLpow/)

    const [proposer, b, c, d] = holders
    expect(total).toBeGreaterThan(0n)
    const { return: id } = await dao.newProposal({ ...as(proposer), cid: EMPTY_CID, actions })
    await dao.submitProposal({ ...as(proposer), proposalId: id! })
    for (const [who, vote] of [[proposer, APPROVE], [b, APPROVE], [c, APPROVE], [d, REJECT]] as const) {
      await dao.voteProposal({ ...as(who), proposalId: id!, vote } as unknown as Parameters<typeof dao.voteProposal>[0])
    }
    const tally = await dao.getProposalTally(id!)
    expect(tally.voteCount).toBe(4n)

    // The two holders who have not voted could still swing it, so it cannot close early.
    await expect(dao.finalizeProposal({ ...as(proposer), proposalId: id! })).rejects.toThrow(/errVdur/)
    await timeWarp.timeWarp(duration + 10n)
    try {
      await dao.finalizeProposal({ ...as(proposer), proposalId: id! })
    } finally {
      await timeWarp.resetTimeWarp()
    }
    expect((await dao.getProposal(id!)).status).toBe(STATUS_APPROVED)
    await dao.client.send.executeProposal({ ...as(proposer), args: { proposalId: id! } })
    expect((await dao.getProposal(id!)).status).toBe(STATUS_EXECUTED)
    expect((await dao.getGlobalState()).minRewardsImpact).toBe(742n)
  })
})
