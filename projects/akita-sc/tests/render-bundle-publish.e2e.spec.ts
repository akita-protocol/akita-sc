import * as algokit from '@algorandfoundation/algokit-utils'
import { microAlgo } from '@algorandfoundation/algokit-utils'
import { algorandFixture } from '@algorandfoundation/algokit-utils/testing'
import { MetaSDK, SchemaPart } from 'akita-sdk/meta'
import {
  CollectibleVariationsSDK,
  decodeFlatImage,
  decodeRenderBundleBody,
  layout,
} from 'akita-sdk/collectible-variations'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { beforeAll, describe, expect, test } from 'vitest'
import { CollectibleVariationsFactory } from '../smart_contracts/artifacts/collectible-variations/CollectibleVariationsClient'
import { MetaFactory } from '../smart_contracts/artifacts/meta/MetaClient'
import { loadPlan, publishBundles } from '../scripts/lib/render-bundle-publish'

algokit.Config.configure({ populateAppCallResources: true })

const CIDS = [
  'bafybeiakxc2jc2i6ljvxv42w553n2j2h7o5fvbsulg3awibhzzpoijx73y',
  'bafybeidqoauuimbgmk6gwz5nt7xq7kdhrikt5g2n6jcvln6eg7vcbodf2e',
]
const INTEGRITY = 'sha256-Vg/KK0f/s3oRWMVAAXzEaWfpkKh23pFSifUwreLNp5U='
const FLAT_INTEGRITY = 'sha256-xMXOfs/xikpIfwDoT2VT+o3E1f2XJgJj+W3PvaYb/EU='

describe('publish render bundles', () => {
  const fixture = algorandFixture()
  let sdk: (sender: string) => CollectibleVariationsSDK
  let creator: string
  let publisher: string
  let assets: bigint[]
  let dir: string

  beforeAll(async () => {
    await fixture.newScope()
    const { algorand } = fixture
    const deployer = fixture.context.testAccount
    const dispenser = await algorand.account.dispenserFromEnvironment()
    await algorand.account.ensureFunded(deployer.addr, dispenser.addr, algokit.algos(300))
    const meta = await algorand.client
      .getTypedAppFactory(MetaFactory, { defaultSender: deployer.addr, defaultSigner: deployer.signer })
      .send.create.create({ args: { version: 'test', akitaDao: 1n } })
    await algorand.send.payment({ sender: deployer.addr, receiver: meta.appClient.appAddress, amount: algokit.algos(3) })
    const metaSdk = new MetaSDK({ factoryParams: { appId: meta.appClient.appId, defaultSender: deployer.addr, defaultSigner: deployer.signer }, algorand })
    await metaSdk.addType({ description: 'Unspecified', schemaList: [] })
    await metaSdk.addType({ description: 'Collectible writer list', schemaList: [SchemaPart.Address] })
    const registry = await algorand.client
      .getTypedAppFactory(CollectibleVariationsFactory, { defaultSender: deployer.addr, defaultSigner: deployer.signer })
      .send.create.create({ args: { metaApp: meta.appClient.appId, metaTreeType: 1n } })
    await algorand.send.payment({ sender: deployer.addr, receiver: registry.appClient.appAddress, amount: microAlgo(100_000) })

    creator = (await fixture.context.generateAccount({ initialFunds: algokit.algos(20) })).addr.toString()
    publisher = (await fixture.context.generateAccount({ initialFunds: algokit.algos(20) })).addr.toString()
    // generateAccount registers each signer with the client, so the SDK only needs the sender.
    sdk = (sender) =>
      new CollectibleVariationsSDK({
        factoryParams: { appId: registry.appClient.appId, defaultSender: sender, defaultSigner: algorand.account.getSigner(sender) },
        algorand,
      })

    assets = []
    for (const unit of ['AKC0001', 'AKC0002']) {
      const { assetId } = await algorand.send.assetCreate({ sender: creator, total: 1n, decimals: 0, unitName: unit, manager: creator })
      assets.push(assetId)
    }
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bundles-'))
    fs.mkdirSync(path.join(dir, 'records'))
    fs.mkdirSync(path.join(dir, 'manifests'))
    assets.forEach((asset, i) => {
      const label = `AKC000${i + 1}`
      fs.writeFileSync(path.join(dir, 'records', `${label}.json`), JSON.stringify({ asset_id: Number(asset), label, bundle_cid: CIDS[i], manifest_integrity: INTEGRITY }))
      fs.writeFileSync(path.join(dir, 'manifests', `${label}.json`), JSON.stringify({ version: '1.0', profile: 'card', flat: { path: 'flat.jpg', mime: 'image/jpeg', width: 750, height: 1050, integrity: FLAT_INTEGRITY } }))
    })
  })

  test('a publisher admitted by the manager policy writes each bundle once', async () => {
    await sdk(creator).setManagerPolicy({ sender: creator, collectible: { mode: 'allow', writers: [publisher] } })

    const plan = loadPlan(path.join(dir, 'records'), path.join(dir, 'manifests'), 'AKC', publisher)
    expect(plan).toHaveLength(2)
    expect(plan[0].mbr).toBe(100_500n)
    const receipt = path.join(dir, 'receipt.jsonl')
    const lines: string[] = []

    const dry = await publishBundles({ sdk: sdk(publisher), sender: publisher, plan, receipt, dryRun: true, log: (l) => lines.push(l) })
    expect(dry).toEqual({ pending: 2, deposits: 201_000n, written: 0 })
    expect(lines.join('\n')).toContain('manager, collectible set allow (admits the sender)')

    const run = await publishBundles({ sdk: sdk(publisher), sender: publisher, plan, receipt, dryRun: false, log: () => {} })
    expect(run.written).toBe(2)
    expect(fs.readFileSync(receipt, 'utf8').trim().split('\n')).toHaveLength(2)

    const stored = await sdk(publisher).getVariation({ asset: assets[1], writer: publisher, slot: 'card' })
    expect(stored?.kind).toBe(layout.KindRenderBundle)
    expect(stored?.sub).toBe(1)
    expect(decodeRenderBundleBody(stored!.body)).toEqual({ bundle: `ipfs://${CIDS[1]}`, integrity: INTEGRITY, version: 1 })
    expect(decodeFlatImage(stored!.flat)[0].uri).toBe(`ipfs://${CIDS[1]}/flat.jpg`)

    // Without the receipt, a rerun still finds both entries on chain.
    const again = await publishBundles({ sdk: sdk(publisher), sender: publisher, plan, dryRun: false, log: () => {} })
    expect(again).toEqual({ pending: 0, deposits: 0n, written: 0 })
  })
})
