import * as algokit from '@algorandfoundation/algokit-utils'
import { microAlgo } from '@algorandfoundation/algokit-utils'
import { algorandFixture } from '@algorandfoundation/algokit-utils/testing'
import { TransactionSignerAccount } from '@algorandfoundation/algokit-utils/types/account'
import algosdk from 'algosdk'
import { beforeAll, describe, expect, test } from 'vitest'
import {
  BadgeRegistrySDK,
  BadgeVaultSDK,
  badgeBoxName,
} from '../../../akita-sdk/src/badges'
import { BadgeRegistryFactory } from '../artifacts/badges/BadgeRegistryClient'
import { BadgeVaultClient, BadgeVaultFactory } from '../artifacts/badges/BadgeVaultClient'
import { MockBadgeDaoClient, MockBadgeDaoFactory } from '../artifacts/mocks/badges/MockBadgeDaoClient'
import { MockBadgeIssuerClient, MockBadgeIssuerFactory } from '../artifacts/mocks/badges/MockBadgeIssuerClient'
import { errNotAkitaDao } from '../errors'
import {
  errBadArgument,
  errBadAsset,
  errAlreadyGranted,
  errBadPayment,
  errNoBadge,
  errNoIssuer,
  errNoTransfer,
  errNotIssuer,
  errPermanent,
  errTooLarge,
} from './errors'

algokit.Config.configure({ populateAppCallResources: true })

type Account = TransactionSignerAccount
const ZERO = algosdk.encodeAddress(new Uint8Array(32))
const SEND = { populateAppCallResources: true, coverAppCallInnerTransactionFees: true, maxFee: microAlgo(20_000) } as const
const mbr = (name: number, value: number) => 2500n + 400n * BigInt(name + value)
const BADGE_MBR = mbr(41, 57)
const ASSET_MBR = 100_000n
/** The vault's opt-in and unit count box, on an asset's first badge. */
const FIRST_MBR = ASSET_MBR + mbr(9, 8)

describe('Badge vault and registry', () => {
  const fixture = algorandFixture()
  let algorand: algokit.AlgorandClient
  let dispenser: Account
  let deployer: Account
  let vault: BadgeVaultSDK
  let vaultApp: bigint
  let vaultAddress: string
  let issuer: Account
  let stranger: Account
  let registry: BadgeRegistrySDK
  let registryApp: bigint
  let dao: MockBadgeDaoClient

  const newAccount = async (algos = 50) => {
    const account = algorand.account.random()
    await algorand.account.ensureFunded(account.addr, dispenser.addr, algokit.algos(algos))
    return account as unknown as Account
  }
  const vaultFor = (account: Account) =>
    new BadgeVaultSDK({
      algorand,
      readerAccount: account.addr.toString(),
      factoryParams: { appId: vaultApp, defaultSender: account.addr, defaultSigner: account.signer },
    })
  const rawVault = (account: Account) =>
    algorand.client.getTypedAppClientById(BadgeVaultClient, {
      appId: vaultApp,
      defaultSender: account.addr,
      defaultSigner: account.signer,
    })
  const minBalance = async (address: string) => (await algorand.account.getInformation(address)).minBalance.microAlgo
  const pay = (from: Account, amount: bigint) =>
    algorand.createTransaction.payment({ sender: from.addr, receiver: vaultAddress, amount: microAlgo(amount) })
  const grantArgs = (holder: Account | string, permanent = false) => ({
    holder: typeof holder === 'string' ? holder : holder.addr.toString(),
    classId: 7n,
    permanent,
    assetName: 'Early supporter',
    unitName: 'BADGE',
    url: 'https://example.com/badge.json#arc3',
  })
  const registryFor = (account: Account) =>
    new BadgeRegistrySDK({
      algorand,
      readerAccount: account.addr.toString(),
      factoryParams: { appId: registryApp, defaultSender: account.addr, defaultSigner: account.signer },
    })
  /** A badge asset created by `from`. */
  const mint = async (from: Account, overrides: { total?: bigint; decimals?: number; freeze?: string; clawback?: string } = {}) =>
    (
      await algorand.send.assetCreate({
        sender: from.addr,
        signer: from.signer,
        total: 1n,
        decimals: 0,
        assetName: 'Early supporter',
        unitName: 'BADGE',
        url: 'https://example.com/badge.json#arc3',
        manager: from.addr,
        ...overrides,
      })
    ).assetId
  /** The grant group built by hand, so each part can be left out or got wrong. */
  const rawGrant = async (
    from: Account,
    asset: bigint,
    holder: Account,
    { payment = BADGE_MBR + FIRST_MBR, transfer = true }: { payment?: bigint; transfer?: boolean } = {},
  ) => {
    let group = rawVault(from)
      .newGroup()
      .grant({
        args: { payment: pay(from, payment), asset, holder: holder.addr.toString(), classId: 7n, permanent: false },
        maxFee: microAlgo(20_000),
      })
    if (transfer) {
      const axfer = await algorand.createTransaction.assetTransfer({ sender: from.addr, assetId: asset, receiver: vaultAddress, amount: 1n })
      group = group.addTransaction(axfer, from.signer)
    }
    return group.send({ populateAppCallResources: true, coverAppCallInnerTransactionFees: true })
  }
  const balanceOf = async (address: string, asset: bigint) => {
    try {
      return (await algorand.asset.getAccountInformation(address, asset)).balance
    } catch {
      return undefined
    }
  }

  beforeAll(async () => {
    await fixture.newScope()
    algorand = fixture.context.algorand
    dispenser = (await algorand.account.dispenserFromEnvironment()) as unknown as Account
    deployer = await newAccount(100)
    issuer = await newAccount()
    stranger = await newAccount()

    const daoFactory = algorand.client.getTypedAppFactory(MockBadgeDaoFactory, {
      defaultSender: deployer.addr,
      defaultSigner: deployer.signer,
    })
    const { appClient: daoClient } = await daoFactory.send.create.create({ args: {} })
    dao = daoClient
    const registryFactory = algorand.client.getTypedAppFactory(BadgeRegistryFactory, {
      defaultSender: deployer.addr,
      defaultSigner: deployer.signer,
    })
    const { appClient: registryClient } = await registryFactory.send.create.create({ args: { version: 'test', akitaDao: daoClient.appId } })
    await registryClient.appClient.fundAppAccount({ amount: microAlgo(100_000) })
    registryApp = registryClient.appId
    registry = registryFor(deployer)

    const factory = algorand.client.getTypedAppFactory(BadgeVaultFactory, {
      defaultSender: deployer.addr,
      defaultSigner: deployer.signer,
    })
    const { appClient } = await factory.send.create.create({ args: {} })
    await appClient.appClient.fundAppAccount({ amount: microAlgo(100_000) })
    vaultApp = appClient.appId
    vaultAddress = appClient.appAddress.toString()
    vault = vaultFor(deployer)
  })

  describe('vault', () => {
    test('can never be updated or deleted', async () => {
      await expect(
        algorand.send.appUpdate({
          sender: deployer.addr,
          signer: deployer.signer,
          appId: vaultApp,
          approvalProgram: new Uint8Array([0x0d, 0x81, 0x01]),
          clearStateProgram: new Uint8Array([0x0d, 0x81, 0x01]),
        }),
      ).rejects.toThrow()
      await expect(algorand.send.appDelete({ sender: deployer.addr, signer: deployer.signer, appId: vaultApp })).rejects.toThrow()
    })

    test('quotes its deposits', async () => {
      const asset = await mint(issuer, { total: 2n })
      expect(await vault.grantCost(asset)).toBe(BADGE_MBR + FIRST_MBR)
      await rawGrant(issuer, asset, await newAccount())
      expect(await vault.grantCost(asset)).toBe(BADGE_MBR)
    })

    test('any account can grant any account a badge, with no opt-in', async () => {
      const holder = await newAccount()
      const asset = await vaultFor(stranger).mintAndGrant(grantArgs(holder))
      expect((await vault.getBadge(holder.addr.toString(), asset))?.issuer).toBe(stranger.addr.toString())
      await expect(vaultFor(stranger).grant({ ...grantArgs(ZERO), asset: await mint(stranger) })).rejects.toThrow(errBadArgument)
    })

    test('the vault holds a badge NFT its issuer minted', async () => {
      const holder = await newAccount()
      const asset = await mint(issuer)

      const before = await minBalance(vaultAddress)
      await vaultFor(issuer).grant({ ...grantArgs(holder), asset })
      expect((await minBalance(vaultAddress)) - before).toBe(BADGE_MBR + FIRST_MBR)

      const info = await algorand.asset.getById(asset)
      expect(info.creator).toBe(issuer.addr.toString())
      expect(info.manager).toBe(issuer.addr.toString())
      expect(await balanceOf(vaultAddress, asset)).toBe(1n)
      expect(await balanceOf(issuer.addr.toString(), asset)).toBe(0n)

      const badge = await vault.getBadge(holder.addr.toString(), asset)
      expect(badge).toMatchObject({ issuer: issuer.addr.toString(), classId: 7n, permanent: false })
      expect(await vault.listBadges(holder.addr.toString())).toEqual([badge])
      expect(await algorand.app.getBoxValue(vaultApp, badgeBoxName(holder.addr.toString(), asset))).toHaveLength(57)
    })

    test('takes any asset the sender created with no clawback: freeze, many units and decimals are fine', async () => {
      const holder = await newAccount()
      const address = issuer.addr.toString()
      await expect(rawGrant(issuer, await mint(issuer, { clawback: address }), holder)).rejects.toThrow(errBadAsset)
      for (const overrides of [{ freeze: address }, { total: 5n }, { total: 10n, decimals: 1 }]) {
        const asset = await mint(issuer, overrides)
        await rawGrant(issuer, asset, holder)
        expect(await balanceOf(vaultAddress, asset)).toBe(1n)
      }

      // created by someone else, even when the sender holds it
      const foreign = await mint(stranger)
      await algorand.send.assetOptIn({ sender: issuer.addr, signer: issuer.signer, assetId: foreign })
      await algorand.send.assetTransfer({ sender: stranger.addr, signer: stranger.signer, assetId: foreign, receiver: issuer.addr, amount: 1n })
      await expect(rawGrant(issuer, foreign, holder)).rejects.toThrow(errBadAsset)
    })

    test('one asset badges many holders, once each; the last revoke closes the vault out', async () => {
      const [first, second] = [await newAccount(), await newAccount()]
      const asset = await vaultFor(issuer).mintAndGrant({ ...grantArgs(first), total: 3n })
      await vaultFor(issuer).grant({ ...grantArgs(second), asset })
      expect(await balanceOf(vaultAddress, asset)).toBe(2n)
      await expect(rawGrant(issuer, asset, first)).rejects.toThrow(errAlreadyGranted)

      // someone sends a unit outside a grant; it goes back to the issuer with the last revoke
      const outsider = await newAccount()
      await algorand.send.assetOptIn({ sender: outsider.addr, signer: outsider.signer, assetId: asset })
      await algorand.send.assetTransfer({ sender: issuer.addr, signer: issuer.signer, assetId: asset, receiver: outsider.addr, amount: 1n })
      await algorand.send.assetTransfer({ sender: outsider.addr, signer: outsider.signer, assetId: asset, receiver: vaultAddress, amount: 1n })

      expect(await vaultFor(issuer).revoke({ holder: first.addr.toString(), asset })).toBe(BADGE_MBR)
      expect(await balanceOf(vaultAddress, asset)).toBe(2n)
      expect(await vaultFor(issuer).revoke({ holder: second.addr.toString(), asset })).toBe(BADGE_MBR + FIRST_MBR)
      expect(await balanceOf(vaultAddress, asset)).toBeUndefined()
      expect(await balanceOf(issuer.addr.toString(), asset)).toBe(3n)
    })

    test('the grant needs the exact deposit and the unit in the next transaction', async () => {
      const holder = await newAccount()
      const asset = await mint(issuer)
      await expect(rawGrant(issuer, asset, holder, { payment: BADGE_MBR })).rejects.toThrow(errBadPayment)
      await expect(rawGrant(issuer, asset, holder, { transfer: false })).rejects.toThrow(errNoTransfer)
      await rawGrant(issuer, asset, holder)
      await expect(rawGrant(issuer, asset, holder)).rejects.toThrow(errAlreadyGranted)
    })

    test('the issuer picks the mode for each badge', async () => {
      const holder = await newAccount()
      const revocable = await vaultFor(issuer).mintAndGrant(grantArgs(holder, false))
      const permanent = await vaultFor(issuer).mintAndGrant(grantArgs(holder, true))
      expect((await vault.getBadge(holder.addr.toString(), revocable))?.permanent).toBe(false)
      expect((await vault.getBadge(holder.addr.toString(), permanent))?.permanent).toBe(true)
    })

    test('only its issuer revokes a revocable badge; the NFT and the deposit go back to the issuer', async () => {
      const holder = await newAccount()
      const asset = await vaultFor(issuer).mintAndGrant(grantArgs(holder))
      const before = await minBalance(vaultAddress)

      await expect(vaultFor(stranger).revoke({ holder: holder.addr.toString(), asset })).rejects.toThrow(errNotIssuer)
      await expect(vaultFor(holder).revoke({ holder: holder.addr.toString(), asset })).rejects.toThrow(errNotIssuer)

      const issuerBefore = (await algorand.account.getInformation(issuer.addr)).balance.microAlgo
      const result = await rawVault(issuer).send.revoke({ args: { holder: holder.addr.toString(), asset }, ...SEND })
      expect(result.return).toBe(BADGE_MBR + FIRST_MBR)
      const fee = BigInt(result.transaction.fee)
      expect((await algorand.account.getInformation(issuer.addr)).balance.microAlgo).toBe(issuerBefore + BADGE_MBR + FIRST_MBR - fee)
      expect(before - (await minBalance(vaultAddress))).toBe(BADGE_MBR + FIRST_MBR)
      expect(await balanceOf(issuer.addr.toString(), asset)).toBe(1n)
      expect(await balanceOf(vaultAddress, asset)).toBeUndefined()
      expect(await vault.getBadge(holder.addr.toString(), asset)).toBeUndefined()
      await expect(vaultFor(issuer).revoke({ holder: holder.addr.toString(), asset })).rejects.toThrow(errNoBadge)
    })

    test('a permanent badge cannot be removed, by its issuer or anyone', async () => {
      const holder = await newAccount()
      const asset = await vaultFor(issuer).mintAndGrant(grantArgs(holder, true))
      await expect(vaultFor(issuer).revoke({ holder: holder.addr.toString(), asset })).rejects.toThrow(errPermanent)
      await expect(vaultFor(holder).revoke({ holder: holder.addr.toString(), asset })).rejects.toThrow(errNotIssuer)
      expect(await balanceOf(vaultAddress, asset)).toBe(1n)
    })

    test('holders have no methods: no opt-in, discard or hide', async () => {
      const methods = rawVault(deployer).appClient.appSpec.methods.map(({ name }) => name).sort()
      expect(methods).toEqual(['create', 'getBadge', 'grant', 'grantCost', 'makePermanent', 'revoke'])
    })

    test('makePermanent is one-way and only for the issuer', async () => {
      const holder = await newAccount()
      const asset = await vaultFor(issuer).mintAndGrant(grantArgs(holder))
      const target = { holder: holder.addr.toString(), asset }

      await expect(vaultFor(stranger).makePermanent(target)).rejects.toThrow(errNotIssuer)
      await vaultFor(issuer).makePermanent(target)
      expect((await vault.getBadge(target.holder, asset))?.permanent).toBe(true)
      await expect(vaultFor(issuer).makePermanent(target)).rejects.toThrow(errPermanent)
      await expect(vaultFor(issuer).revoke(target)).rejects.toThrow(errPermanent)
    })

    test('an issuer app grants and revokes through inner calls', async () => {
      const factory = algorand.client.getTypedAppFactory(MockBadgeIssuerFactory, {
        defaultSender: deployer.addr,
        defaultSigner: deployer.signer,
      })
      const { appClient: app } = await factory.send.create.bare()
      await app.appClient.fundAppAccount({ amount: microAlgo(1_000_000) })
      const issuerApp: MockBadgeIssuerClient = app
      const holder = await newAccount()

      const { return: asset } = await issuerApp.send.issue({
        args: { vault: vaultApp, holder: holder.addr.toString(), classId: 1n, permanent: false },
        ...SEND,
      })
      expect(await vault.getBadge(holder.addr.toString(), asset!)).toMatchObject({
        issuer: issuerApp.appAddress.toString(),
        classId: 1n,
        permanent: false,
      })
      const { return: permanent } = await issuerApp.send.issue({
        args: { vault: vaultApp, holder: holder.addr.toString(), classId: 2n, permanent: true },
        ...SEND,
      })
      expect((await vault.getBadge(holder.addr.toString(), permanent!))?.permanent).toBe(true)

      const { return: refund } = await issuerApp.send.revoke({
        args: { vault: vaultApp, holder: holder.addr.toString(), asset: asset! },
        ...SEND,
      })
      expect(refund).toBe(BADGE_MBR + FIRST_MBR)
      expect(await vault.getBadge(holder.addr.toString(), asset!)).toBeUndefined()
      expect(await balanceOf(issuerApp.appAddress.toString(), asset!)).toBe(1n)
    })
  })

  describe('registry', () => {
    test('an issuer registers itself and pays exactly the box', async () => {
      const account = await newAccount()
      const before = await minBalance(algosdk.getApplicationAddress(registryApp).toString())
      await registryFor(account).setIssuer({ name: 'Akita reviewer', image: 'ipfs://image', criteria: 'ipfs://criteria' })
      const info = await registry.getIssuer(account.addr.toString())
      expect(info).toEqual({ app: 0n, listed: false, name: 'Akita reviewer', image: 'ipfs://image', criteria: 'ipfs://criteria' })
      // value: app (8) + listed (1) + three offsets (6) + three length-prefixed strings
      const value = 15 + 2 + 14 + 2 + 12 + 2 + 15
      expect((await minBalance(algosdk.getApplicationAddress(registryApp).toString())) - before).toBe(mbr(33, value))
    })

    test('rejects an empty or oversized profile', async () => {
      const account = await newAccount()
      await expect(registryFor(account).setIssuer({ name: '' })).rejects.toThrow(errBadArgument)
      await expect(registryFor(account).setIssuer({ name: 'x'.repeat(65) })).rejects.toThrow(errTooLarge)
      await expect(registryFor(account).setIssuer({ name: 'ok', criteria: 'x'.repeat(257) })).rejects.toThrow(errTooLarge)
    })

    test('records an issuer app\'s ID when the app registers itself', async () => {
      const factory = algorand.client.getTypedAppFactory(MockBadgeIssuerFactory, {
        defaultSender: deployer.addr,
        defaultSigner: deployer.signer,
      })
      const { appClient: app } = await factory.send.create.bare()
      await app.appClient.fundAppAccount({ amount: microAlgo(1_000_000) })
      await app.send.register({ args: { registry: registryApp, name: 'Issuer app' }, ...SEND })
      expect((await registry.getIssuer(app.appAddress.toString()))?.app).toBe(app.appId)
    })

    test('only the DAO wallet lists; any profile change clears the listing', async () => {
      const account = await newAccount()
      await registryFor(account).setIssuer({ name: 'Listed issuer' })
      await expect(
        registry.client.send.setListed({ args: { issuer: account.addr.toString(), listed: true }, ...SEND }),
      ).rejects.toThrow(errNotAkitaDao)

      const list = (listed: boolean, target = account.addr.toString()) =>
        dao.send.list({ args: { registry: registryApp, issuer: target, listed }, ...SEND })
      await expect(list(true, stranger.addr.toString())).rejects.toThrow(errNoIssuer)
      await list(true)
      expect((await registry.getIssuer(account.addr.toString()))?.listed).toBe(true)

      await registryFor(account).setIssuer({ name: 'Listed issuer, renamed' })
      expect((await registry.getIssuer(account.addr.toString()))?.listed).toBe(false)
    })

    test('a smaller profile refunds the difference; removing refunds the rest', async () => {
      const account = await newAccount()
      const registryAddress = algosdk.getApplicationAddress(registryApp).toString()
      const start = await minBalance(registryAddress)
      await registryFor(account).setIssuer({ name: 'A long issuer name', criteria: 'ipfs://criteria' })
      const large = await minBalance(registryAddress)

      expect(await registry.client.issuerCost({ args: { issuer: account.addr.toString(), name: 'Short', image: '', criteria: '' } })).toBe(0n)
      const balanceBefore = (await algorand.account.getInformation(account.addr)).balance.microAlgo
      await registryFor(account).setIssuer({ name: 'Short' })
      const small = await minBalance(registryAddress)
      expect(small).toBeLessThan(large)
      // refund less the two fees (payment and call, with one inner payment)
      expect((await algorand.account.getInformation(account.addr)).balance.microAlgo).toBe(balanceBefore + (large - small) - 3_000n)

      expect(await registryFor(account).removeIssuer()).toBe(small - start)
      expect(await minBalance(registryAddress)).toBe(start)
      expect(await registry.getIssuer(account.addr.toString())).toBeUndefined()
      await expect(registryFor(account).removeIssuer()).rejects.toThrow(errNoIssuer)
    })
  })
})
