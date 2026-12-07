import { Config, microAlgo } from '@algorandfoundation/algokit-utils'
import { algorandFixture } from '@algorandfoundation/algokit-utils/testing'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { CallerType, newWallet, WalletFactorySDK, WalletSDK } from 'akita-sdk/wallet'
import { BadgeRegistrySDK, BadgeVaultSDK, ConsentAll, ConsentRevocable } from '../../../../../akita-sdk/src/badges'
import { BadgesPluginSDK } from '../../../../../akita-sdk/src/wallet/plugins/badges'
import { deployAbstractedAccountFactory } from '../../../../tests/fixtures/abstracted-account'
import { deployAkitaDAO } from '../../../../tests/fixtures/dao'
import { deployEscrowFactory } from '../../../../tests/fixtures/escrow'
import { AbstractedAccountMbrFactory } from '../../../artifacts/arc58/account/AbstractedAccountMBRClient'
import { BadgesPluginContractFactory } from '../../../artifacts/arc58/plugins/badges/BadgesPluginContractClient'
import { BadgeRegistryFactory } from '../../../artifacts/badges/BadgeRegistryClient'
import { BadgeVaultFactory } from '../../../artifacts/badges/BadgeVaultClient'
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

    const { appClient: vaultClient } = await algorand.client
      .getTypedAppFactory(BadgeVaultFactory, { defaultSender: owner, defaultSigner: signer })
      .send.create.create({ args: {} })
    await vaultClient.appClient.fundAppAccount({ amount: microAlgo(100_000) })
    const { appClient: registryClient } = await algorand.client
      .getTypedAppFactory(BadgeRegistryFactory, { defaultSender: owner, defaultSigner: signer })
      .send.create.create({ args: { version: 'test', akitaDao: dao.appId } })
    await registryClient.appClient.fundAppAccount({ amount: microAlgo(100_000) })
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

  test('a wallet consents, an issuer wallet grants, and each side manages the badge', async () => {
    await use(holderWallet, plugin.setConsent({ issuer, modes: BigInt(ConsentRevocable) }))
    expect(await vault.getConsent(holder, issuer)).toBe(ConsentRevocable)

    const grant = (permanent: boolean) =>
      plugin.grant({
        holder,
        classId: 3n,
        permanent,
        assetName: new TextEncoder().encode('Wallet badge'),
        unitName: new TextEncoder().encode('WB'),
        url: new TextEncoder().encode('https://example.com/b.json#arc3'),
        metadataHash: new Uint8Array(32),
      })
    await use(issuerWallet, grant(false))
    const [revocable] = await vault.listBadges(holder)
    expect(revocable).toMatchObject({ issuer, classId: 3n, permanent: false })

    await use(holderWallet, plugin.setHidden({ asset: revocable.asset, hidden: true }))
    expect((await vault.getBadge(holder, revocable.asset))?.hidden).toBe(true)
    await use(holderWallet, plugin.discard({ asset: revocable.asset }))
    expect(await vault.getBadge(holder, revocable.asset)).toBeUndefined()

    await use(holderWallet, plugin.setConsent({ issuer, modes: BigInt(ConsentAll) }))
    await use(issuerWallet, grant(false))
    const [second] = await vault.listBadges(holder)
    await use(issuerWallet, plugin.makePermanent({ holder, asset: second.asset }))
    expect((await vault.getBadge(holder, second.asset))?.permanent).toBe(true)
    await expect(use(issuerWallet, plugin.revoke({ holder, asset: second.asset }))).rejects.toThrow(errPermanent)
    await expect(use(holderWallet, plugin.discard({ asset: second.asset }))).rejects.toThrow(errPermanent)

    await use(issuerWallet, grant(false))
    const third = (await vault.listBadges(holder)).find(({ asset }) => asset !== second.asset)!
    await use(issuerWallet, plugin.revoke({ holder, asset: third.asset }))
    expect(await vault.getBadge(holder, third.asset)).toBeUndefined()

    await use(holderWallet, plugin.withdrawConsent({ issuer }))
    expect(await vault.getConsent(holder, issuer)).toBe(0)
    expect((await vault.listBadges(holder)).map(({ asset }) => asset)).toEqual([second.asset])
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
