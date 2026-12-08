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
  designHash,
} from '../../../akita-sdk/src/badges'
import { BadgeRegistryFactory } from '../artifacts/badges/BadgeRegistryClient'
import { BadgeVaultClient, BadgeVaultFactory } from '../artifacts/badges/BadgeVaultClient'
import { MockBadgeDaoClient, MockBadgeDaoFactory } from '../artifacts/mocks/badges/MockBadgeDaoClient'
import { MockBadgeIssuerClient, MockBadgeIssuerFactory } from '../artifacts/mocks/badges/MockBadgeIssuerClient'
import { errNotAkitaDao } from '../errors'
import {
  errBadArgument,
  errBadAsset,
  errBadPayment,
  errDesignExists,
  errNoBadge,
  errNoDesign,
  errNoIssuer,
  errNoTransfer,
  errNotApproved,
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
  const grantArgs = (holder: Account | string, permanent = false, from: Account = issuer) => ({
    holder: typeof holder === 'string' ? holder : holder.addr.toString(),
    classId: 7n,
    permanent,
    assetName: 'Early supporter',
    unitName: 'BADGE',
    url: 'https://example.com/badge.json#arc3',
    metadataHash: design(from.addr),
  })
  const registryFor = (account: Account) =>
    new BadgeRegistrySDK({
      algorand,
      readerAccount: account.addr.toString(),
      factoryParams: { appId: registryApp, defaultSender: account.addr, defaultSigner: account.signer },
    })
  /** Each issuer's pin design: the hash of its ARC-3 metadata JSON. */
  const design = (owner: { toString(): string }, name = 'pin') =>
    designHash(JSON.stringify({ name, issuer: owner.toString(), properties: { pin: 'ipfs://pin/meta.json' } }))
  const approve = (hash: Uint8Array, approved = true) =>
    dao.send.approve({ args: { registry: registryApp, hash, approved }, ...SEND })
  /** Propose `owner`'s design and have the DAO approve it. */
  const approvedDesign = async (owner: Account, name = 'pin') => {
    const hash = design(owner.addr, name)
    await registryFor(owner).proposeDesign({ hash, uri: 'ipfs://pin' })
    await approve(hash)
    return hash
  }
  /** A badge NFT of `from`'s approved design; overrides make it invalid. */
  const mint = async (
    from: Account,
    overrides: { total?: bigint; decimals?: number; freeze?: string; clawback?: string; metadataHash?: Uint8Array } = {},
  ) =>
    (
      await algorand.send.assetCreate({
        sender: from.addr,
        signer: from.signer,
        total: 1n,
        decimals: 0,
        assetName: 'Early supporter',
        unitName: 'BADGE',
        url: 'https://example.com/badge.json#arc3',
        metadataHash: design(from.addr),
        manager: from.addr,
        ...overrides,
      })
    ).assetId
  /** The grant group built by hand, so each part can be left out or got wrong. */
  const rawGrant = async (
    from: Account,
    asset: bigint,
    holder: Account,
    { payment = BADGE_MBR + ASSET_MBR, transfer = true }: { payment?: bigint; transfer?: boolean } = {},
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
    const { appClient } = await factory.send.create.create({ args: { registry: registryApp } })
    await appClient.appClient.fundAppAccount({ amount: microAlgo(100_000) })
    vaultApp = appClient.appId
    vaultAddress = appClient.appAddress.toString()
    vault = vaultFor(deployer)
    await approvedDesign(issuer)
    await approvedDesign(stranger)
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
    })

    test('any account can grant any account a badge, with no opt-in', async () => {
      const holder = await newAccount()
      const asset = await vaultFor(stranger).mintAndGrant(grantArgs(holder, false, stranger))
      expect((await vault.getBadge(holder.addr.toString(), asset))?.issuer).toBe(stranger.addr.toString())
      await expect(vaultFor(stranger).grant({ ...grantArgs(ZERO), asset: await mint(stranger) })).rejects.toThrow(errBadArgument)
    })

    test('the vault holds a badge NFT its issuer minted', async () => {
      const holder = await newAccount()
      const asset = await mint(issuer)

      const before = await minBalance(vaultAddress)
      await vaultFor(issuer).grant({ ...grantArgs(holder), asset })
      expect((await minBalance(vaultAddress)) - before).toBe(BADGE_MBR + ASSET_MBR)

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

    test('rejects an NFT that is not a 1-of-1 with no freeze or clawback, or not the sender\'s', async () => {
      const holder = await newAccount()
      const address = issuer.addr.toString()
      for (const overrides of [{ total: 2n }, { total: 10n, decimals: 1 }, { freeze: address }, { clawback: address }]) {
        await expect(rawGrant(issuer, await mint(issuer, overrides), holder)).rejects.toThrow(errBadAsset)
      }

      // minted by someone else, even when the sender holds it
      const foreign = await mint(stranger)
      await algorand.send.assetOptIn({ sender: issuer.addr, signer: issuer.signer, assetId: foreign })
      await algorand.send.assetTransfer({ sender: stranger.addr, signer: stranger.signer, assetId: foreign, receiver: issuer.addr, amount: 1n })
      await expect(rawGrant(issuer, foreign, holder)).rejects.toThrow(errBadAsset)
    })

    test('takes only NFTs of an approved 3D pin design of the issuer', async () => {
      const holder = await newAccount()
      // no metadata hash, a design nobody proposed, another issuer's approved design
      for (const metadataHash of [undefined, design(issuer.addr, 'unknown'), design(stranger.addr)]) {
        const asset = await mint(issuer, { metadataHash })
        await expect(rawGrant(issuer, asset, holder)).rejects.toThrow(errNotApproved)
      }

      // proposed but not yet approved, then approved
      const hash = design(issuer.addr, 'pending')
      await registryFor(issuer).proposeDesign({ hash, uri: 'ipfs://pending' })
      const asset = await mint(issuer, { metadataHash: hash })
      await expect(rawGrant(issuer, asset, holder)).rejects.toThrow(errNotApproved)
      await approve(hash)
      await rawGrant(issuer, asset, holder)

      // withdrawing the approval stops new grants; the badge already granted stays
      await approve(hash, false)
      await expect(rawGrant(issuer, await mint(issuer, { metadataHash: hash }), holder)).rejects.toThrow(errNotApproved)
      expect(await vault.getBadge(holder.addr.toString(), asset)).toBeDefined()
    })

    test('the grant needs the exact deposit and the unit in the next transaction', async () => {
      const holder = await newAccount()
      const asset = await mint(issuer)
      await expect(rawGrant(issuer, asset, holder, { payment: BADGE_MBR })).rejects.toThrow(errBadPayment)
      await expect(rawGrant(issuer, asset, holder, { transfer: false })).rejects.toThrow(errNoTransfer)
      await rawGrant(issuer, asset, holder)
      // already in the vault, for this holder or another
      await expect(rawGrant(issuer, asset, await newAccount())).rejects.toThrow(errBadAsset)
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
      expect(result.return).toBe(BADGE_MBR + ASSET_MBR)
      const fee = BigInt(result.transaction.fee)
      expect((await algorand.account.getInformation(issuer.addr)).balance.microAlgo).toBe(issuerBefore + BADGE_MBR + ASSET_MBR - fee)
      expect(before - (await minBalance(vaultAddress))).toBe(BADGE_MBR + ASSET_MBR)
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
      const hash = design(issuerApp.appAddress)
      await issuerApp.send.proposeDesign({ args: { registry: registryApp, hash, uri: 'ipfs://pin' }, ...SEND })
      await approve(hash)

      const { return: asset } = await issuerApp.send.issue({
        args: { vault: vaultApp, holder: holder.addr.toString(), classId: 1n, permanent: false, hash },
        ...SEND,
      })
      expect(await vault.getBadge(holder.addr.toString(), asset!)).toMatchObject({
        issuer: issuerApp.appAddress.toString(),
        classId: 1n,
        permanent: false,
      })
      const { return: permanent } = await issuerApp.send.issue({
        args: { vault: vaultApp, holder: holder.addr.toString(), classId: 2n, permanent: true, hash },
        ...SEND,
      })
      expect((await vault.getBadge(holder.addr.toString(), permanent!))?.permanent).toBe(true)

      const { return: refund } = await issuerApp.send.revoke({
        args: { vault: vaultApp, holder: holder.addr.toString(), asset: asset! },
        ...SEND,
      })
      expect(refund).toBe(BADGE_MBR + ASSET_MBR)
      expect(await vault.getBadge(holder.addr.toString(), asset!)).toBeUndefined()
      expect(await balanceOf(issuerApp.appAddress.toString(), asset!)).toBe(1n)
    })
  })

  describe('registry', () => {
    test('an issuer proposes a design and pays exactly its box; only the DAO wallet approves', async () => {
      const account = await newAccount()
      const hash = design(account.addr)
      const registryAddress = algosdk.getApplicationAddress(registryApp).toString()
      const before = await minBalance(registryAddress)
      await registryFor(account).proposeDesign({ hash, uri: 'ipfs://pin-files' })
      // value: issuer (32) + approved (1) + offset (2) + length-prefixed uri
      expect((await minBalance(registryAddress)) - before).toBe(mbr(33, 32 + 1 + 2 + 2 + 16))
      expect(await registry.getDesign(hash)).toEqual({ issuer: account.addr.toString(), approved: false, uri: 'ipfs://pin-files' })
      expect(await registry.isApprovedDesign(account.addr.toString(), hash)).toBe(false)

      await expect(registryFor(stranger).proposeDesign({ hash, uri: 'ipfs://copy' })).rejects.toThrow(errDesignExists)
      await expect(registryFor(account).proposeDesign({ hash: new Uint8Array(32), uri: 'ipfs://x' })).rejects.toThrow(errBadArgument)
      await expect(registryFor(account).proposeDesign({ hash: design(account.addr, 'b'), uri: '' })).rejects.toThrow(errBadArgument)
      await expect(
        registry.client.send.setDesignApproved({ args: { hash, approved: true }, ...SEND }),
      ).rejects.toThrow(errNotAkitaDao)
      await expect(approve(design(account.addr, 'none'))).rejects.toThrow(errNoDesign)
      await approve(hash)
      expect(await registry.isApprovedDesign(account.addr.toString(), hash)).toBe(true)
      expect(await registry.isApprovedDesign(stranger.addr.toString(), hash)).toBe(false)
    })

    test('only its issuer removes a design, and is refunded', async () => {
      const account = await newAccount()
      const hash = await approvedDesign(account, 'removable')
      const registryAddress = algosdk.getApplicationAddress(registryApp).toString()
      const before = await minBalance(registryAddress)
      await expect(registryFor(stranger).removeDesign({ hash })).rejects.toThrow(errNotIssuer)
      expect(await registryFor(account).removeDesign({ hash })).toBe(before - (await minBalance(registryAddress)))
      expect(await registry.getDesign(hash)).toBeUndefined()
      await expect(registryFor(account).removeDesign({ hash })).rejects.toThrow(errNoDesign)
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
