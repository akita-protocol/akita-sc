/**
 * PayPlugin grant policies on LocalNet: a grant with a policy pays only the receivers and assets it
 * lists (short lists, held in the policy) or that are in its merkle trees (any size, proved per
 * payment); a grant without one pays as before; admin executions are never limited.
 */
import { Config, microAlgo } from '@algorandfoundation/algokit-utils'
import { algorandFixture } from '@algorandfoundation/algokit-utils/testing'
import { randomBytes } from 'node:crypto'
import { ABIType, Address, ALGORAND_ZERO_ADDRESS_STRING } from 'algosdk'
import { beforeAll, beforeEach, describe, expect, test } from 'vitest'
import { CallerType, newWallet, PayPluginSDK, WalletFactorySDK, WalletSDK, encodeMerklePayPolicy, encodePayPolicy, decodePayPolicy, PAY_LIST_POLICY_MAX_BYTES, payPolicyNeedsTrees, PayLimitTrees, payLimitsDocument, payPolicyMatches, readPayPolicyFormat } from 'akita-sdk/wallet'
import { MetaFactory, MetaSDK, SchemaPart } from '../../../../../akita-sdk/src/meta'
import { MetaPluginSDK, newMetaPlugin } from '../../../../../akita-sdk/src/wallet/plugins/meta'
import { deployAbstractedAccountFactory } from '../../../../tests/fixtures/abstracted-account'
import { deployAkitaDAO } from '../../../../tests/fixtures/dao'
import { deployEscrowFactory } from '../../../../tests/fixtures/escrow'
import { deployPayPlugin } from '../../../../tests/fixtures/plugins/pay'
import { AbstractedAccountMbrFactory } from '../../../artifacts/arc58/account/AbstractedAccountMBRClient'
import { errPolicyMissing, errPolicyStale } from '../../../utils/errors'
import { errPayAsset, errPayPolicyAssets, errPayPolicyEncoding, errPayPolicyRecipients, errPayProofCount, errPayRecipient } from './errors'

describe('PayPlugin grant policies (LocalNet)', () => {
  const fixture = algorandFixture()
  let owner: string
  let factory: WalletFactorySDK
  let writer: MetaPluginSDK
  let pay: PayPluginSDK
  let wallet: WalletSDK
  let asset: bigint
  const previousMbrApp = process.env.WALLET_MBR_APP_ID

  const account = async () => {
    const a = fixture.algorand.account.random()
    await fixture.algorand.account.ensureFunded(a.addr, owner, microAlgo(5_000_000))
    return a
  }
  const balance = async (address: string, id = 0n) => {
    const info = await fixture.algorand.account.getInformation(address)
    if (id === 0n) return info.balance.microAlgos
    return (await fixture.algorand.asset.getAccountInformation(address, id)).balance
  }
  const configure = (caller: string, body: Uint8Array, expectedRevision = 0n) => wallet.usePlugin({
    callerType: CallerType.Admin,
    calls: [writer.configurePolicy({ plugin: pay.appId, caller, body, expectedRevision })],
  })
  const payAs = (who: { addr: { toString(): string }; signer: any }, receiver: string, amount: bigint, assetId = 0n, callerType: CallerType = CallerType.Other, limits?: PayLimitTrees) =>
    wallet.usePlugin({
      sender: who.addr.toString(), signer: who.signer, callerType,
      calls: [pay.pay({ sender: who.addr.toString(), signer: who.signer, payments: [{ receiver, amount, asset: assetId }], limits })],
    })
  /** Addresses that only fill a tree: random keys, never funded. */
  const filler = (n: number) => Array.from({ length: n }, () => new Address(randomBytes(32)).toString())

  beforeAll(async () => {
    Config.configure({ populateAppCallResources: true })
    await fixture.newScope()
    const { algorand, testAccount } = fixture.context
    owner = testAccount.toString()
    const signer = testAccount.signer
    const dispenser = await algorand.account.dispenserFromEnvironment()
    await algorand.account.ensureFunded(owner, dispenser.addr, microAlgo(1_000_000_000))
    const { appClient: mbr } = await algorand.client.getTypedAppFactory(AbstractedAccountMbrFactory, { defaultSender: owner, defaultSigner: signer }).send.create.bare()
    process.env.WALLET_MBR_APP_ID = mbr.appId.toString()
    const dao = await deployAkitaDAO({ fixture, sender: owner, signer, apps: {} })
    const escrowFactory = await deployEscrowFactory({ fixture, sender: owner, signer })
    factory = await deployAbstractedAccountFactory({ fixture, sender: owner, signer, args: { akitaDao: dao.appId, escrowFactory: escrowFactory.appId } })
    const { appClient } = await algorand.client.getTypedAppFactory(MetaFactory, { defaultSender: owner, defaultSigner: signer }).deploy({
      onUpdate: 'append', onSchemaBreak: 'append', createParams: { method: 'create', args: ['pay-policy-test', dao.appId] },
    })
    await appClient.appClient.fundAppAccount({ amount: microAlgo(100_000) })
    const meta = new MetaSDK({ algorand, readerAccount: owner, factoryParams: { appId: appClient.appId, defaultSender: owner, defaultSigner: signer } })
    await meta.addType({ description: 'Pay policy tests', schemaList: [SchemaPart.Uint64] })
    writer = await newMetaPlugin({ algorand, sender: owner, signer, registry: meta.appId })
    await meta.client.send.setPolicyWriter({ args: { writer: writer.appId } })
    pay = await deployPayPlugin({ fixture, sender: owner, signer, registry: meta.appId })
    asset = (await algorand.send.assetCreate({ sender: owner, total: 1_000_000n, decimals: 0 })).assetId
    return () => {
      if (previousMbrApp === undefined) delete process.env.WALLET_MBR_APP_ID
      else process.env.WALLET_MBR_APP_ID = previousMbrApp
    }
  })

  beforeEach(async () => {
    wallet = await newWallet({ algorand: fixture.algorand, readerAccount: owner,
      factoryParams: { appId: factory.appId, defaultSender: owner, defaultSigner: fixture.context.testAccount.signer }, nickname: 'Pay policy' })
    await wallet.client.appClient.fundAppAccount({ amount: microAlgo(20_000_000) })
    await wallet.addPlugin({ client: writer, callerType: CallerType.Admin })
  })

  test('an admin grant pays anyone without a policy', async () => {
    await wallet.addPlugin({ client: pay, callerType: CallerType.Admin })
    const receiver = (await account()).addr.toString()
    const before = await balance(receiver)
    await wallet.usePlugin({ callerType: CallerType.Admin, calls: [pay.pay({ payments: [{ receiver, amount: 1_000n, asset: 0n }] })] })
    expect(await balance(receiver)).toBe(before + 1_000n)
  })

  test('this deployment reads list and merkle policies', async () => {
    expect(await readPayPolicyFormat(fixture.algorand, pay.appId)).toBe('merkle')
  })

  test('a delegated grant pays only the receivers and assets in its trees, however many', async () => {
    const billing = await account()
    const revenue = await account()
    const other = await account()
    await wallet.addPlugin({ client: pay, callerType: CallerType.Other, caller: billing.addr.toString() })

    // No policy: the grant pays as before.
    const otherBefore = await balance(other.addr.toString())
    await payAs(billing, other.addr.toString(), 1_000n)
    expect(await balance(other.addr.toString())).toBe(otherBefore + 1_000n)

    // Far past the old 8-entry cap: 5,000 receivers and 300 assets.
    const limits = { recipients: [revenue.addr.toString(), ...filler(4_999)], assets: [0n, asset, ...Array.from({ length: 298 }, (_, i) => 10_000_000n + BigInt(i))] }
    const trees = PayLimitTrees.of(limits)
    await configure(billing.addr.toString(), trees.policy())
    const policy = await writer.getPolicy({ wallet: wallet.appId, plugin: pay.appId, caller: billing.addr.toString() })
    expect(decodePayPolicy(policy.body).format).toBe('merkle')
    expect(payPolicyMatches(policy.body, limits)).toBe(true)

    const before = await balance(revenue.addr.toString())
    await payAs(billing, revenue.addr.toString(), 1_000n, 0n, CallerType.Other, trees)
    expect(await balance(revenue.addr.toString())).toBe(before + 1_000n)

    // Without proofs a multi-entry tree refuses: the leaf alone is not its root.
    await expect(payAs(billing, revenue.addr.toString(), 1_000n)).rejects.toThrow(errPayRecipient)

    // A receiver outside the tree can't borrow a listed receiver's proof.
    const borrowed = trees.proof(revenue.addr.toString(), 0n)
    const forged = { allows: () => true, proof: () => borrowed } as unknown as PayLimitTrees
    await expect(payAs(billing, other.addr.toString(), 1_000n, 0n, CallerType.Other, forged)).rejects.toThrow(errPayRecipient)

    // The asset check runs before any transfer, so the wallet need not hold the unlisted asset.
    const otherAsset = (await fixture.algorand.send.assetCreate({ sender: owner, total: 10n, decimals: 0 })).assetId
    const assetForged = { allows: () => true, proof: () => trees.proof(revenue.addr.toString(), asset) } as unknown as PayLimitTrees
    await expect(payAs(billing, revenue.addr.toString(), 1n, otherAsset, CallerType.Other, assetForged)).rejects.toThrow(errPayAsset)
  })

  test('a caller finds the lists from the policy, rebuilds the trees and pays with proofs', async () => {
    const agent = await account()
    const vendor = (await account()).addr.toString()
    await wallet.addPlugin({ client: pay, callerType: CallerType.Other, caller: agent.addr.toString() })
    const limits = { recipients: [vendor, ...filler(2_000)], assets: [0n, asset] }
    const uri = 'ipfs://bafkreipaylimits/pay-limits.json'
    await configure(agent.addr.toString(), PayLimitTrees.of(limits).policy(uri))
    expect(decodePayPolicy((await pay.readPolicy({ wallet: wallet.appId, caller: agent.addr.toString() })).body)).toMatchObject({ listUri: uri })

    const published = JSON.parse(JSON.stringify(payLimitsDocument(limits)))
    const urls: string[] = []
    const fetch = (async (url: string) => { urls.push(url); return Response.json(published) }) as typeof globalThis.fetch
    const resolved = await pay.resolveLimits({ wallet: wallet.appId, caller: agent.addr.toString(), gateways: ['https://gateway.example'], fetch })
    expect(urls).toEqual(['https://gateway.example/ipfs/bafkreipaylimits/pay-limits.json'])
    const before = await balance(vendor)
    await payAs(agent, vendor, 1_000n, 0n, CallerType.Other, resolved)
    expect(await balance(vendor)).toBe(before + 1_000n)

    // A document that doesn't rebuild the policy's roots is refused before anything is sent.
    const tampered = (async () => Response.json({ ...published, recipients: published.recipients.slice(1) })) as typeof globalThis.fetch
    await expect(pay.resolveLimits({ wallet: wallet.appId, caller: agent.addr.toString(), fetch: tampered })).rejects.toThrow(/don't match/)
    // No policy: nothing to prove.
    expect(await pay.resolveLimits({ wallet: wallet.appId, caller: vendor, fetch })).toBeUndefined()
  })

  test('one proof per payment, in order', async () => {
    const billing = await account()
    const [a, b] = [(await account()).addr.toString(), (await account()).addr.toString()]
    await wallet.addPlugin({ client: pay, callerType: CallerType.Other, caller: billing.addr.toString() })
    const trees = PayLimitTrees.of({ recipients: [a, b, ...filler(50)], assets: [0n, asset] })
    await configure(billing.addr.toString(), trees.policy())
    const send = (proofs: ReturnType<PayLimitTrees['proof']>[]) => wallet.usePlugin({
      sender: billing.addr.toString(), signer: billing.signer, callerType: CallerType.Other,
      calls: [pay.pay({
        sender: billing.addr.toString(), signer: billing.signer,
        payments: [{ receiver: a, amount: 1_000n, asset: 0n }, { receiver: b, amount: 1_000n, asset: 0n }],
        limits: { allows: () => true, proof: () => proofs.shift()! } as unknown as PayLimitTrees,
      })],
    })
    const before = [await balance(a), await balance(b)]
    await send([trees.proof(a, 0n), trees.proof(b, 0n)])
    expect([await balance(a), await balance(b)]).toEqual([before[0] + 1_000n, before[1] + 1_000n])
    // Swapped proofs prove the wrong receivers.
    await expect(send([trees.proof(b, 0n), trees.proof(a, 0n)])).rejects.toThrow(errPayRecipient)
    // A proof list that doesn't match the payments is refused.
    const short = pay.pay({ sender: billing.addr.toString(), signer: billing.signer, payments: [{ receiver: a, amount: 1n, asset: 0n }] })
    await expect(wallet.usePlugin({
      sender: billing.addr.toString(), signer: billing.signer, callerType: CallerType.Other,
      calls: [(spendingAddress?: string) => ({
        ...short(spendingAddress),
        getTxns: async ({ wallet: walletId }: { wallet: bigint }) => [{
          type: 'methodCall' as const,
          ...(await pay.client.params.payWithProofs({ sender: billing.addr.toString(), signer: billing.signer, args: {
            wallet: walletId, rekeyBack: true,
            payments: [[a, 0n, 1n], [b, 0n, 1n]],
            proofs: [[trees.proof(a, 0n).recipient, trees.proof(a, 0n).asset]],
          } })),
        }],
      })] as never,
    })).rejects.toThrow(errPayProofCount)
  })

  test('a list that fits is held in the policy itself, and plain pay checks it', async () => {
    const billing = await account()
    const revenue = (await account()).addr.toString()
    const other = (await account()).addr.toString()
    await wallet.addPlugin({ client: pay, callerType: CallerType.Other, caller: billing.addr.toString() })
    // The largest list that fits: 31 receivers and 2 assets, exactly PAY_LIST_POLICY_MAX_BYTES.
    const limits = { recipients: [...filler(30), revenue], assets: [0n, asset] }
    expect(payPolicyNeedsTrees(limits)).toBe(false)
    const body = encodePayPolicy(limits)
    expect(body.length).toBe(PAY_LIST_POLICY_MAX_BYTES)
    expect(decodePayPolicy(body).format).toBe('list')
    await configure(billing.addr.toString(), body)
    expect(payPolicyMatches((await writer.getPolicy({ wallet: wallet.appId, plugin: pay.appId, caller: billing.addr.toString() })).body, limits)).toBe(true)
    // No list to fetch and no proofs to make: the SDK resolves no trees, and pay is checked against the list.
    expect(await pay.resolveLimits({ wallet: wallet.appId, caller: billing.addr.toString() })).toBeUndefined()
    const before = await balance(revenue)
    await payAs(billing, revenue, 1_000n)
    expect(await balance(revenue)).toBe(before + 1_000n)
    await expect(payAs(billing, other, 1_000n)).rejects.toThrow(errPayRecipient)
    const unlisted = (await fixture.algorand.send.assetCreate({ sender: owner, total: 10n, decimals: 0 })).assetId
    await expect(payAs(billing, revenue, 1n, unlisted)).rejects.toThrow(errPayAsset)
    // One more entry and the lists become trees.
    expect(payPolicyNeedsTrees({ ...limits, assets: [...limits.assets, 7n] })).toBe(true)
    expect(decodePayPolicy(encodePayPolicy({ ...limits, assets: [...limits.assets, 7n] })).format).toBe('merkle')
  })

  test('one-entry trees need no proofs, so plain pay works', async () => {
    const billing = await account()
    const revenue = (await account()).addr.toString()
    const other = (await account()).addr.toString()
    await wallet.addPlugin({ client: pay, callerType: CallerType.Other, caller: billing.addr.toString() })
    await configure(billing.addr.toString(), PayLimitTrees.of({ recipients: [revenue], assets: [0n] }).policy())
    const before = await balance(revenue)
    await payAs(billing, revenue, 1_000n)
    expect(await balance(revenue)).toBe(before + 1_000n)
    await expect(payAs(billing, other, 1_000n)).rejects.toThrow(errPayRecipient)
    await expect(payAs(billing, revenue, 1n, asset)).rejects.toThrow(errPayAsset)
  })

  test('a reinstalled grant does not use the policy written for its earlier install', async () => {
    const billing = await account()
    const revenue = (await account()).addr.toString()
    // Round-stamped installs: LocalNet's clock may not tick between the two installs; its rounds do.
    const install = () => wallet.addPlugin({ client: pay, callerType: CallerType.Other, caller: billing.addr.toString(), useRounds: true })
    await install()
    await configure(billing.addr.toString(), encodePayPolicy({ recipients: [revenue], assets: [0n] }))
    await payAs(billing, revenue, 1_000n)
    await wallet.removePlugin({ plugin: pay.appId, caller: billing.addr.toString(), escrow: '' })
    await install()
    await expect(payAs(billing, revenue, 1_000n)).rejects.toThrow(errPolicyStale)
  })

  test('a global grant with a policy lets anyone pay, but only to receivers in its tree', async () => {
    const stranger = await account()
    const labs = (await account()).addr.toString()
    await wallet.addPlugin({ client: pay, callerType: CallerType.Global })
    // Without a policy a grant anyone may call pays nothing.
    await expect(payAs(stranger, labs, 1_000n, 0n, CallerType.Global)).rejects.toThrow(errPolicyMissing)
    const trees = PayLimitTrees.of({ recipients: [labs, ...filler(1_000)], assets: [0n] })
    await configure(ALGORAND_ZERO_ADDRESS_STRING, trees.policy())
    await payAs(stranger, labs, 1_000n, 0n, CallerType.Global, trees)
    await expect(payAs(stranger, stranger.addr.toString(), 1_000n, 0n, CallerType.Global)).rejects.toThrow(errPayRecipient)
  })

  test('clearing the policy lifts the limit', async () => {
    const billing = await account()
    const revenue = (await account()).addr.toString()
    const other = (await account()).addr.toString()
    await wallet.addPlugin({ client: pay, callerType: CallerType.Other, caller: billing.addr.toString() })
    await configure(billing.addr.toString(), encodePayPolicy({ recipients: [revenue], assets: [0n] }))
    await expect(payAs(billing, other, 1_000n)).rejects.toThrow(errPayRecipient)
    const { revision } = await writer.getPolicy({ wallet: wallet.appId, plugin: pay.appId, caller: billing.addr.toString() })
    await wallet.usePlugin({ callerType: CallerType.Admin, calls: [writer.clearPolicy({ plugin: pay.appId, caller: billing.addr.toString(), expectedRevision: revision })] })
    await payAs(billing, other, 1_000n)
  })

  test('the writer refuses a malformed policy', async () => {
    const billing = await account()
    await wallet.addPlugin({ client: pay, callerType: CallerType.Other, caller: billing.addr.toString() })
    const caller = billing.addr.toString()
    const root = new Uint8Array(randomBytes(32))
    const zero = new Uint8Array(32)
    const good = encodeMerklePayPolicy({ recipients: root, assets: root })
    await expect(configure(caller, good.slice(0, 64))).rejects.toThrow(errPayPolicyEncoding)
    // A list URI may follow the roots, up to 256 bytes.
    await expect(configure(caller, new Uint8Array([...good, ...new Uint8Array(257).fill(97)]))).rejects.toThrow(errPayPolicyEncoding)
    await expect(configure(caller, new Uint8Array([2, ...good.slice(1)]))).rejects.toThrow(errPayPolicyEncoding)
    // A list must be canonical, sorted, not empty, and fit in one Meta read.
    const list = ABIType.from('(address[],uint64[])')
    const [low, high] = [new Address(new Uint8Array(32).fill(1)).toString(), new Address(new Uint8Array(32).fill(2)).toString()]
    await expect(configure(caller, list.encode([[high, low], [0n]]))).rejects.toThrow(errPayPolicyRecipients)
    await expect(configure(caller, list.encode([[low], [5n, 0n]]))).rejects.toThrow(errPayPolicyAssets)
    await expect(configure(caller, list.encode([[], [0n]]))).rejects.toThrow(errPayPolicyRecipients)
    await expect(configure(caller, list.encode([[low], []]))).rejects.toThrow(errPayPolicyAssets)
    await expect(configure(caller, new Uint8Array([...list.encode([[low], [0n]]), 0]))).rejects.toThrow(errPayPolicyEncoding)
    const tooLong = list.encode([filler(31).sort((a, b) => Buffer.compare(Address.fromString(a).publicKey, Address.fromString(b).publicKey)), [0n, 1n, 2n]])
    expect(tooLong.length).toBe(PAY_LIST_POLICY_MAX_BYTES + 8)
    await expect(configure(caller, tooLong)).rejects.toThrow(errPayPolicyEncoding)
    await configure(caller, list.encode([[low, high], [0n, 5n]]), 0n)
    const { revision } = await writer.getPolicy({ wallet: wallet.appId, plugin: pay.appId, caller })
    await expect(configure(caller, encodeMerklePayPolicy({ recipients: zero, assets: root }))).rejects.toThrow(errPayPolicyRecipients)
    await expect(configure(caller, encodeMerklePayPolicy({ recipients: root, assets: zero }))).rejects.toThrow(errPayPolicyAssets)
    await configure(caller, good, revision)
  })
})
