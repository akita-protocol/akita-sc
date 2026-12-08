import { Config, microAlgo } from '@algorandfoundation/algokit-utils'
import { algorandFixture } from '@algorandfoundation/algokit-utils/testing'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { CallerType, newWallet, WalletFactorySDK, WalletSDK } from 'akita-sdk/wallet'
import { BadgeRegistrySDK, BadgeVaultSDK, designHash } from '../../../../../akita-sdk/src/badges'
import { BadgesPluginSDK } from '../../../../../akita-sdk/src/wallet/plugins/badges'
import { deployAbstractedAccountFactory } from '../../../../tests/fixtures/abstracted-account'
import { deployAkitaDAO } from '../../../../tests/fixtures/dao'
import { deployEscrowFactory } from '../../../../tests/fixtures/escrow'
import { AbstractedAccountMbrFactory } from '../../../artifacts/arc58/account/AbstractedAccountMBRClient'
import { BadgesPluginContractFactory } from '../../../artifacts/arc58/plugins/badges/BadgesPluginContractClient'
import { BadgeRegistryFactory } from '../../../artifacts/badges/BadgeRegistryClient'
import { BadgeVaultFactory } from '../../../artifacts/badges/BadgeVaultClient'
import { MockBadgeDaoClient, MockBadgeDaoFactory } from '../../../artifacts/mocks/badges/MockBadgeDaoClient'
import { errPermanent } from '../../../badges/errors'

describe('Badges plugin (LocalNet)', () => {
  const fixture = algorandFixture()
  const previousMbrApp = process.env.WALLET_MBR_APP_ID
  let owner: string
  let vault: BadgeVaultSDK
  let registry: BadgeRegistrySDK
  let plugin: BadgesPluginSDK
  let holderWallet: WalletSDK
  let issuerWallet: WalletSDK
  let holder: string
  let issuer: string
  let badgeDao: MockBadgeDaoClient
  let registryApp: bigint

  const use = (wallet: WalletSDK, call: ReturnType<BadgesPluginSDK['grant']>) =>
    wallet.usePlugin({ callerType: CallerType.Global, calls: [call] })

  beforeAll(async () => {
    Config.configure({ populateAppCallResources: true })
    await fixture.newScope()
    const { algorand, testAccount } = fixture.context
    owner = testAccount.toString()
    const signer = testAccount.signer
    const dispenser = await algorand.account.dispenserFromEnvironment()
    await algorand.account.ensureFunded(owner, dispenser.addr, microAlgo(1_000_000_000))

    const mbrFactory = algorand.client.getTypedAppFactory(AbstractedAccountMbrFactory, { defaultSender: owner, defaultSigner: signer })
    const { appClient: mbr } = await mbrFactory.send.create.bare()
    process.env.WALLET_MBR_APP_ID = mbr.appId.toString()
    const dao = await deployAkitaDAO({ fixture, sender: owner, signer, apps: {} })
    const escrowFactory = await deployEscrowFactory({ fixture, sender: owner, signer })
    const factory: WalletFactorySDK = await deployAbstractedAccountFactory({
      fixture,
      sender: owner,
      signer,
      args: { akitaDao: dao.appId, escrowFactory: escrowFactory.appId },
    })

    // The registry answers to a stand-in DAO, so the test can approve designs without a proposal.
    const { appClient: daoClient } = await algorand.client
      .getTypedAppFactory(MockBadgeDaoFactory, { defaultSender: owner, defaultSigner: signer })
      .send.create.create({ args: {} })
    badgeDao = daoClient
    const { appClient: registryClient } = await algorand.client
      .getTypedAppFactory(BadgeRegistryFactory, { defaultSender: owner, defaultSigner: signer })
      .send.create.create({ args: { version: 'test', akitaDao: daoClient.appId } })
    await registryClient.appClient.fundAppAccount({ amount: microAlgo(100_000) })
    registryApp = registryClient.appId
    const { appClient: vaultClient } = await algorand.client
      .getTypedAppFactory(BadgeVaultFactory, { defaultSender: owner, defaultSigner: signer })
      .send.create.create({ args: { registry: registryClient.appId } })
    await vaultClient.appClient.fundAppAccount({ amount: microAlgo(100_000) })
    const { appClient: pluginClient } = await algorand.client
      .getTypedAppFactory(BadgesPluginContractFactory, { defaultSender: owner, defaultSigner: signer })
      .send.create.create({
        args: { version: 'test', vault: vaultClient.appId, registry: registryClient.appId, akitaDao: dao.appId },
      })
    await pluginClient.appClient.fundAppAccount({ amount: microAlgo(100_000) })

    const params = { algorand, readerAccount: owner }
    const defaults = { defaultSender: owner, defaultSigner: signer }
    vault = new BadgeVaultSDK({ ...params, factoryParams: { appId: vaultClient.appId, ...defaults } })
    registry = new BadgeRegistrySDK({ ...params, factoryParams: { appId: registryClient.appId, ...defaults } })
    plugin = new BadgesPluginSDK({ ...params, factoryParams: { appId: pluginClient.appId, ...defaults } })

    const wallet = async (nickname: string) => {
      const created = await newWallet({
        algorand: fixture.algorand,
        readerAccount: owner,
        factoryParams: { appId: factory.appId, defaultSender: owner, defaultSigner: signer },
        nickname,
      })
      await created.client.appClient.fundAppAccount({ amount: microAlgo(10_000_000) })
      await created.addPlugin({ client: plugin, callerType: CallerType.Global })
      return created
    }
    holderWallet = await wallet('Badge holder')
    issuerWallet = await wallet('Badge issuer')
    holder = (await holderWallet.client.state.global.controlledAddress())!.toString()
    issuer = (await issuerWallet.client.state.global.controlledAddress())!.toString()
  })

  afterAll(() => {
    if (previousMbrApp === undefined) delete process.env.WALLET_MBR_APP_ID
    else process.env.WALLET_MBR_APP_ID = previousMbrApp
  })

  test('an issuer wallet mints, grants, makes permanent and revokes badges', async () => {
    const hash = designHash('{"name":"Wallet pin"}')
    await use(issuerWallet, plugin.proposeDesign({ hash, uri: 'ipfs://wallet-pin' }))
    expect(await registry.getDesign(hash)).toEqual({ issuer, approved: false, uri: 'ipfs://wallet-pin' })
    await badgeDao.send.approve({
      args: { registry: registryApp, hash, approved: true },
      populateAppCallResources: true,
      coverAppCallInnerTransactionFees: true,
      maxFee: microAlgo(10_000),
    })

    const grant = (permanent: boolean) =>
      plugin.mintAndGrant({
        holder,
        classId: 3n,
        permanent,
        assetName: new TextEncoder().encode('Wallet badge'),
        unitName: new TextEncoder().encode('WB'),
        url: new TextEncoder().encode('https://example.com/b.json#arc3'),
        metadataHash: hash,
      })
    await use(issuerWallet, grant(false))
    const [revocable] = await vault.listBadges(holder)
    expect(revocable).toMatchObject({ issuer, classId: 3n, permanent: false })

    await use(issuerWallet, plugin.makePermanent({ holder, asset: revocable.asset }))
    expect((await vault.getBadge(holder, revocable.asset))?.permanent).toBe(true)
    await expect(use(issuerWallet, plugin.revoke({ holder, asset: revocable.asset }))).rejects.toThrow(errPermanent)

    await use(issuerWallet, grant(false))
    const second = (await vault.listBadges(holder)).find(({ asset }) => asset !== revocable.asset)!
    await use(issuerWallet, plugin.revoke({ holder, asset: second.asset }))
    expect(await vault.getBadge(holder, second.asset)).toBeUndefined()
    expect((await fixture.algorand.asset.getAccountInformation(issuer, second.asset)).balance).toBe(1n)
    expect((await vault.listBadges(holder)).map(({ asset }) => asset)).toEqual([revocable.asset])

    // The revoked NFT is back with its issuer, which can grant it again with plain grant.
    await use(issuerWallet, plugin.grant({ asset: second.asset, holder, classId: 4n, permanent: false }))
    expect(await vault.getBadge(holder, second.asset)).toMatchObject({ issuer, classId: 4n })

    await use(issuerWallet, plugin.removeDesign({ hash }))
    expect(await registry.getDesign(hash)).toBeUndefined()
  })

  test('an issuer wallet manages its registry profile', async () => {
    await use(issuerWallet, plugin.setIssuer({ name: 'Wallet issuer', image: '', criteria: 'ipfs://criteria' }))
    // A plugin call is not the issuer app registering itself, so no app ID is recorded.
    expect(await registry.getIssuer(issuer)).toMatchObject({ app: 0n, name: 'Wallet issuer', listed: false })
    await use(issuerWallet, plugin.setIssuer({ name: 'W', image: '', criteria: '' }))
    expect((await registry.getIssuer(issuer))?.name).toBe('W')
    await use(issuerWallet, plugin.removeIssuer({}))
    expect(await registry.getIssuer(issuer)).toBeUndefined()
  })
})
