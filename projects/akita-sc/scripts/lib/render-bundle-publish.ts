import fs from 'node:fs'
import path from 'node:path'
import {
  BUNDLE_PROFILE,
  CollectibleVariationsSDK,
  encodeFlatImage,
  encodeRenderBundleBody,
  layout,
  variationBoxName,
} from 'akita-sdk/collectible-variations'

/**
 * Publish baked render bundles to the Collectible Variations registry: one
 * collectible-scope entry of kind 2 per asset, under `slot`, written by the
 * sender. Inputs are the bake's per-asset records and manifests (the
 * nft-shaders `work/records` and `work/manifests` folders).
 */

export type BundleRecord = {
  asset_id: number
  label: string
  bundle_cid: string
  manifest_integrity: string
}

export type BundleManifest = {
  version: string
  profile: 'card' | 'pin'
  flat: { path: string; mime: string; width?: number; height?: number; integrity?: string }
}

export type PlannedEntry = {
  asset: bigint
  label: string
  slot: string
  sub: number
  flat: Uint8Array
  body: Uint8Array
  /** Box MBR of the entry, which is the deposit of a first write. */
  mbr: bigint
}

export function planEntry(record: BundleRecord, manifest: BundleManifest, writer: string, slot: string = manifest.profile): PlannedEntry {
  const major = Number(manifest.version.split('.')[0])
  if (!Number.isInteger(major) || major < 1) throw new Error(`${record.label}: bad manifest version ${manifest.version}`)
  const flat = encodeFlatImage([
    {
      uri: `ipfs://${record.bundle_cid}/${manifest.flat.path}`,
      mime: manifest.flat.mime,
      width: manifest.flat.width,
      height: manifest.flat.height,
      sha256: manifest.flat.integrity,
    },
  ])
  const body = encodeRenderBundleBody({ bundle: record.bundle_cid, integrity: record.manifest_integrity, version: major })
  const asset = BigInt(record.asset_id)
  const name = variationBoxName(asset, writer, slot)
  const value = layout.VFlatCollectible + flat.length + body.length
  return { asset, label: record.label, slot, sub: BUNDLE_PROFILE[manifest.profile], flat, body, mbr: layout.boxMbr(name.length, value) }
}

/** Read every record whose label starts with `prefix`, with its manifest. */
export function loadPlan(recordsDir: string, manifestsDir: string, prefix: string, writer: string, slot?: string): PlannedEntry[] {
  return fs
    .readdirSync(recordsDir)
    .filter((f) => f.startsWith(prefix) && f.endsWith('.json'))
    .sort()
    .map((f) => {
      const record = JSON.parse(fs.readFileSync(path.join(recordsDir, f), 'utf8')) as BundleRecord
      const manifest = JSON.parse(fs.readFileSync(path.join(manifestsDir, `${record.label}.json`), 'utf8')) as BundleManifest
      return planEntry(record, manifest, writer, slot)
    })
}

const same = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((x, i) => x === b[i])

export type PublishOptions = {
  sdk: CollectibleVariationsSDK
  sender: string
  plan: PlannedEntry[]
  receipt?: string
  dryRun: boolean
  log?: (line: string) => void
}

/**
 * Write each planned entry that is not already stored with the same bytes.
 * The receipt is a JSON-lines file: one line per confirmed write, so a rerun
 * skips what it finds there and on chain.
 */
export async function publishBundles({ sdk, sender, plan, receipt, dryRun, log = console.log }: PublishOptions) {
  const done = new Set<string>()
  if (receipt && fs.existsSync(receipt)) {
    for (const line of fs.readFileSync(receipt, 'utf8').split('\n').filter(Boolean)) done.add(JSON.parse(line).asset)
  }
  const pending: PlannedEntry[] = []
  for (const entry of plan) {
    if (done.has(entry.asset.toString())) continue
    const stored = await sdk.getVariation({ asset: entry.asset, writer: sender, slot: entry.slot })
    if (stored && stored.kind === layout.KindRenderBundle && stored.sub === entry.sub && same(stored.flat, entry.flat) && same(stored.body, entry.body)) continue
    pending.push(entry)
  }
  const deposits = pending.reduce((n, e) => n + e.mbr, 0n)
  log(`${plan.length} planned, ${plan.length - pending.length} already stored, ${pending.length} to write; new-entry deposits ${Number(deposits) / 1e6} ALGO`)

  if (pending.length > 0) {
    const { policy, source } = await sdk.getEffectivePolicy({ asset: pending[0].asset })
    const set = policy.collectible
    const admitted = set.mode === 'open' || (set.mode === 'allow' && set.writers.includes(sender))
    log(`Effective policy of ${pending[0].label}: ${source}, collectible set ${set.mode}${admitted ? ' (admits the sender)' : ''}`)
    if (!admitted) log(`The collectible set does not list the sender, so only the creator${policy.managerWrites ? ' (the manager)' : ''} or a delegate/meta writer can write these entries`)
  }
  if (dryRun) return { pending: pending.length, deposits, written: 0 }

  let written = 0
  for (const entry of pending) {
    const { result, deposit } = await sdk.writeVariation({
      sender,
      asset: entry.asset,
      slot: entry.slot,
      kind: layout.KindRenderBundle,
      sub: entry.sub,
      flat: entry.flat,
      body: entry.body,
    })
    if (receipt) fs.appendFileSync(receipt, JSON.stringify({ asset: entry.asset.toString(), label: entry.label, revision: result.revision.toString(), deposit: deposit.toString() }) + '\n')
    written++
    log(`${entry.label} (${entry.asset}) revision ${result.revision}, deposit ${deposit}`)
  }
  return { pending: pending.length, deposits, written }
}
