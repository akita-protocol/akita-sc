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
  ConsentAll,
  ConsentPermanent,
  ConsentRevocable,
} from '../../../akita-sdk/src/badges'
import { BadgeRegistryFactory } from '../artifacts/badges/BadgeRegistryClient'
import { BadgeVaultClient, BadgeVaultFactory } from '../artifacts/badges/BadgeVaultClient'
import { MockBadgeDaoClient, MockBadgeDaoFactory } from '../artifacts/mocks/badges/MockBadgeDaoClient'
import { MockBadgeIssuerClient, MockBadgeIssuerFactory } from '../artifacts/mocks/badges/MockBadgeIssuerClient'
import { errNotAkitaDao } from '../errors'
import { errBadArgument, errBadPayment, errNoBadge, errNoConsent, errNoIssuer, errNotIssuer, errPermanent, errTooLarge } from './errors'

algokit.Config.configure({ populateAppCallResources: true })

type Account = TransactionSignerAccount
const enc = (s: string) => new TextEncoder().encode(s)
const ZERO = algosdk.encodeAddress(new Uint8Array(32))
const SEND = { populateAppCallResources: true, coverAppCallInnerTransactionFees: true, maxFee: microAlgo(20_000) } as const
const mbr = (name: number, value: number) => 2500n + 400n * BigInt(name + value)
const CONSENT_MBR = mbr(64, 1)
const BADGE_MBR = mbr(41, 57)
const ASSET_MBR = 100_000n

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

  beforeAll(async () => {
    await fixture.newScope()
    algorand = fixture.context.algorand
    dispenser = (await algorand.account.dispenserFromEnvironment()) as unknown as Account
    deployer = await newAccount(100)
    issuer = await newAccount()
    stranger = await newAccount()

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
      expect(await vault.grantCost()).toBe(BADGE_MBR + ASSET_MBR)
      expect(await vault.consentCost(stranger.addr.toString(), issuer.addr.toString())).toBe(CONSENT_MBR)
    })

    test('an issuer cannot grant without the holder\'s consent', async () => {
      const holder = await newAccount()
      await expect(vaultFor(issuer).grant(grantArgs(holder))).rejects.toThrow(errNoConsent)
    })

    test('consent takes exactly its deposit, rejects bad modes and changes for free', async () => {
      const holder = await newAccount()
      const client = rawVault(holder)
      const args = (payment: Promise<algosdk.Transaction>, modes: bigint) => ({ args: { payment, issuer: issuer.addr.toString(), modes }, ...SEND })
      await expect(client.send.setConsent(args(pay(holder, CONSENT_MBR - 1n), 1n))).rejects.toThrow(errBadPayment)
      await expect(client.send.setConsent(args(pay(holder, CONSENT_MBR), 0n))).rejects.toThrow(errBadArgument)
      await expect(client.send.setConsent(args(pay(holder, CONSENT_MBR), 4n))).rejects.toThrow(errBadArgument)

      const before = await minBalance(vaultAddress)
      await client.send.setConsent(args(pay(holder, CONSENT_MBR), 1n))
      expect((await minBalance(vaultAddress)) - before).toBe(CONSENT_MBR)
      expect(await vault.getConsent(holder.addr.toString(), issuer.addr.toString())).toBe(ConsentRevocable)

      // changing an existing consent takes a zero payment
      await expect(client.send.setConsent(args(pay(holder, CONSENT_MBR), 3n))).rejects.toThrow(errBadPayment)
      await client.send.setConsent(args(pay(holder, 0n), 3n))
      expect(await vault.getConsent(holder.addr.toString(), issuer.addr.toString())).toBe(ConsentAll)
      expect(await vault.consentCost(holder.addr.toString(), issuer.addr.toString())).toBe(0n)
    })

    test('a revocable grant: a 1-of-1 asset kept by the vault, with no freeze or clawback', async () => {
      const holder = await newAccount()
      await vaultFor(holder).setConsent({ issuer: issuer.addr.toString(), modes: ConsentRevocable })

      const client = rawVault(issuer)
      const wrongPay = client.send.grant({
        args: {
          ...grantArgs(holder),
          payment: pay(issuer, BADGE_MBR),
          assetName: enc('Early supporter'),
          unitName: enc('BADGE'),
          url: enc('https://example.com/badge.json#arc3'),
          metadataHash: new Uint8Array(32),
        },
        ...SEND,
      })
      await expect(wrongPay).rejects.toThrow(errBadPayment)

      const before = await minBalance(vaultAddress)
      const asset = await vaultFor(issuer).grant(grantArgs(holder))
      expect((await minBalance(vaultAddress)) - before).toBe(BADGE_MBR + ASSET_MBR)

      const info = await algorand.asset.getById(asset)
      expect(info.total).toBe(1n)
      expect(info.decimals).toBe(0)
      expect(info.creator).toBe(vaultAddress)
      expect(info.manager).toBe(vaultAddress)
      expect(info.reserve).toBe(holder.addr.toString())
      expect(info.freeze ?? ZERO).toBe(ZERO)
      expect(info.clawback ?? ZERO).toBe(ZERO)
      expect(info.unitName).toBe('BADGE')
      expect(info.url).toBe('https://example.com/badge.json#arc3')
      expect((await algorand.asset.getAccountInformation(vaultAddress, asset)).balance).toBe(1n)

      const badge = await vault.getBadge(holder.addr.toString(), asset)
      expect(badge).toMatchObject({ issuer: issuer.addr.toString(), classId: 7n, permanent: false, hidden: false })
      expect(await vault.listBadges(holder.addr.toString())).toEqual([badge])
      expect(await algorand.app.getBoxValue(vaultApp, badgeBoxName(holder.addr.toString(), asset))).toHaveLength(57)
    })

    test('a permanent grant needs permanent consent', async () => {
      const holder = await newAccount()
      await vaultFor(holder).setConsent({ issuer: issuer.addr.toString(), modes: ConsentRevocable })
      await expect(vaultFor(issuer).grant(grantArgs(holder, true))).rejects.toThrow(errNoConsent)
      await vaultFor(holder).setConsent({ issuer: issuer.addr.toString(), modes: ConsentPermanent })
      await expect(vaultFor(issuer).grant(grantArgs(holder, false))).rejects.toThrow(errNoConsent)
      const asset = await vaultFor(issuer).grant(grantArgs(holder, true))
      expect((await vault.getBadge(holder.addr.toString(), asset))?.permanent).toBe(true)
    })

    test('only its issuer revokes a revocable badge; the asset is destroyed and the issuer refunded', async () => {
      const holder = await newAccount()
      await vaultFor(holder).setConsent({ issuer: issuer.addr.toString(), modes: ConsentRevocable })
      const asset = await vaultFor(issuer).grant(grantArgs(holder))
      const before = await minBalance(vaultAddress)

      await expect(vaultFor(stranger).revoke({ holder: holder.addr.toString(), asset })).rejects.toThrow(errNotIssuer)
      await expect(vaultFor(holder).revoke({ holder: holder.addr.toString(), asset })).rejects.toThrow(errNotIssuer)

      const issuerBefore = (await algorand.account.getInformation(issuer.addr)).balance.microAlgo
      const result = await rawVault(issuer).send.revoke({ args: { holder: holder.addr.toString(), asset }, ...SEND })
      expect(result.return).toBe(BADGE_MBR + ASSET_MBR)
      const fee = BigInt(result.transaction.fee)
      expect((await algorand.account.getInformation(issuer.addr)).balance.microAlgo).toBe(issuerBefore + BADGE_MBR + ASSET_MBR - fee)
      expect(before - (await minBalance(vaultAddress))).toBe(BADGE_MBR + ASSET_MBR)
      await expect(algorand.asset.getById(asset)).rejects.toThrow()
      expect(await vault.getBadge(holder.addr.toString(), asset)).toBeUndefined()
      await expect(vaultFor(issuer).revoke({ holder: holder.addr.toString(), asset })).rejects.toThrow(errNoBadge)
    })

    test('a holder discards a revocable badge; the issuer gets the deposit', async () => {
      const holder = await newAccount()
      await vaultFor(holder).setConsent({ issuer: issuer.addr.toString(), modes: ConsentRevocable })
      const asset = await vaultFor(issuer).grant(grantArgs(holder))
      await expect(vaultFor(stranger).discard({ asset })).rejects.toThrow(errNoBadge)

      const issuerBefore = (await algorand.account.getInformation(issuer.addr)).balance.microAlgo
      expect(await vaultFor(holder).discard({ asset })).toBe(BADGE_MBR + ASSET_MBR)
      expect((await algorand.account.getInformation(issuer.addr)).balance.microAlgo).toBe(issuerBefore + BADGE_MBR + ASSET_MBR)
      await expect(algorand.asset.getById(asset)).rejects.toThrow()
    })

    test('a permanent badge cannot be revoked or discarded, only hidden', async () => {
      const holder = await newAccount()
      await vaultFor(holder).setConsent({ issuer: issuer.addr.toString(), modes: ConsentAll })
      const asset = await vaultFor(issuer).grant(grantArgs(holder, true))

      await expect(vaultFor(issuer).revoke({ holder: holder.addr.toString(), asset })).rejects.toThrow(errPermanent)
      await expect(vaultFor(holder).discard({ asset })).rejects.toThrow(errPermanent)

      await vaultFor(holder).setHidden({ asset, hidden: true })
      expect(await vault.getBadge(holder.addr.toString(), asset)).toMatchObject({ permanent: true, hidden: true })
      await vaultFor(holder).setHidden({ asset, hidden: false })
      expect(await vault.getBadge(holder.addr.toString(), asset)).toMatchObject({ permanent: true, hidden: false })
      // only the holder hides its badges
      await expect(vaultFor(issuer).setHidden({ asset, hidden: true })).rejects.toThrow(errNoBadge)

      // withdrawing consent leaves it in place
      await vaultFor(holder).withdrawConsent({ issuer: issuer.addr.toString() })
      expect((await vault.getBadge(holder.addr.toString(), asset))?.permanent).toBe(true)
      await expect(vaultFor(issuer).revoke({ holder: holder.addr.toString(), asset })).rejects.toThrow(errPermanent)
      expect((await algorand.asset.getAccountInformation(vaultAddress, asset)).balance).toBe(1n)
    })

    test('makePermanent is one-way and needs permanent consent', async () => {
      const holder = await newAccount()
      await vaultFor(holder).setConsent({ issuer: issuer.addr.toString(), modes: ConsentRevocable })
      const asset = await vaultFor(issuer).grant(grantArgs(holder))
      const target = { holder: holder.addr.toString(), asset }

      await expect(vaultFor(issuer).makePermanent(target)).rejects.toThrow(errNoConsent)
      await vaultFor(holder).setConsent({ issuer: issuer.addr.toString(), modes: ConsentAll })
      await expect(vaultFor(stranger).makePermanent(target)).rejects.toThrow(errNotIssuer)
      await vaultFor(issuer).makePermanent(target)
      expect((await vault.getBadge(target.holder, asset))?.permanent).toBe(true)
      await expect(vaultFor(issuer).makePermanent(target)).rejects.toThrow(errPermanent)
      await expect(vaultFor(issuer).revoke(target)).rejects.toThrow(errPermanent)
      await expect(vaultFor(holder).discard({ asset })).rejects.toThrow(errPermanent)
    })

    test('withdrawing consent refunds the holder and stops new grants; revocable badges stay revocable', async () => {
      const holder = await newAccount()
      await vaultFor(holder).setConsent({ issuer: issuer.addr.toString(), modes: ConsentRevocable })
      const asset = await vaultFor(issuer).grant(grantArgs(holder))

      await expect(vaultFor(stranger).withdrawConsent({ issuer: issuer.addr.toString() })).rejects.toThrow(errNoConsent)
      expect(await vaultFor(holder).withdrawConsent({ issuer: issuer.addr.toString() })).toBe(CONSENT_MBR)
      expect(await vault.getConsent(holder.addr.toString(), issuer.addr.toString())).toBe(0)
      await expect(vaultFor(issuer).grant(grantArgs(holder))).rejects.toThrow(errNoConsent)
      expect(await vaultFor(issuer).revoke({ holder: holder.addr.toString(), asset })).toBe(BADGE_MBR + ASSET_MBR)
    })

    test('consent is per issuer', async () => {
      const holder = await newAccount()
      await vaultFor(holder).setConsent({ issuer: issuer.addr.toString(), modes: ConsentAll })
      await expect(vaultFor(stranger).grant(grantArgs(holder))).rejects.toThrow(errNoConsent)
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
      await vaultFor(holder).setConsent({ issuer: issuerApp.appAddress.toString(), modes: ConsentRevocable })

      const { return: asset } = await issuerApp.send.issue({
        args: { vault: vaultApp, holder: holder.addr.toString(), classId: 1n, permanent: false },
        ...SEND,
      })
      expect(await vault.getBadge(holder.addr.toString(), asset!)).toMatchObject({
        issuer: issuerApp.appAddress.toString(),
        classId: 1n,
        permanent: false,
      })
      await expect(
        issuerApp.send.issue({ args: { vault: vaultApp, holder: holder.addr.toString(), classId: 1n, permanent: true }, ...SEND }),
      ).rejects.toThrow(errNoConsent)

      const { return: refund } = await issuerApp.send.revoke({
        args: { vault: vaultApp, holder: holder.addr.toString(), asset: asset! },
        ...SEND,
      })
      expect(refund).toBe(BADGE_MBR + ASSET_MBR)
      expect(await vault.getBadge(holder.addr.toString(), asset!)).toBeUndefined()
    })
  })

  describe('registry', () => {
    let registry: BadgeRegistrySDK
    let registryApp: bigint
    let dao: MockBadgeDaoClient

    const registryFor = (account: Account) =>
      new BadgeRegistrySDK({
        algorand,
        readerAccount: account.addr.toString(),
        factoryParams: { appId: registryApp, defaultSender: account.addr, defaultSigner: account.signer },
      })

    beforeAll(async () => {
      const daoFactory = algorand.client.getTypedAppFactory(MockBadgeDaoFactory, {
        defaultSender: deployer.addr,
        defaultSigner: deployer.signer,
      })
      const { appClient: daoClient } = await daoFactory.send.create.create({ args: {} })
      dao = daoClient

      const factory = algorand.client.getTypedAppFactory(BadgeRegistryFactory, {
        defaultSender: deployer.addr,
        defaultSigner: deployer.signer,
      })
      const { appClient } = await factory.send.create.create({ args: { version: 'test', akitaDao: daoClient.appId } })
      await appClient.appClient.fundAppAccount({ amount: microAlgo(100_000) })
      registryApp = appClient.appId
      registry = registryFor(deployer)
    })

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
