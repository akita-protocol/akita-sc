#!/usr/bin/env node

import { CollectibleVariationsSDK } from 'akita-sdk/collectible-variations'
import { loadPlan, publishBundles } from './lib/render-bundle-publish'
import { parseBaseArgs, runScript, setupContext } from './script-base'

runScript(async () => {
  const options = parseBaseArgs('publish-render-bundles.ts', `
  --records <dir>     The bake's per-asset records (nft-shaders work/records)
  --manifests <dir>   The bake's manifests (nft-shaders work/manifests)
  --prefix <label>    Only records whose label starts with this, e.g. AKC
  --slot <name>       Slot to write (default: the manifest's profile, card or pin)
  --receipt <file>    JSON-lines receipt; rerun with it to resume (required unless --dry-run)
  --limit <n>         Write at most n entries this run`)
  const value = (key: string) => { const i = process.argv.indexOf(key); return i < 0 ? undefined : process.argv[i + 1] }
  const records = value('--records')
  const manifests = value('--manifests')
  const prefix = value('--prefix') ?? ''
  const receipt = value('--receipt')
  if (!records || !manifests) throw new Error('--records and --manifests are required')
  if (!options.dryRun && !receipt) throw new Error('--receipt is required unless --dry-run')

  const ctx = await setupContext(options, { minBalance: 1_000_000n })
  const appId = (ctx.appIds as unknown as Record<string, bigint | undefined>).collectibleVariations
  if (!appId) throw new Error(`No collectibleVariations app recorded for ${options.network}`)
  const sdk = new CollectibleVariationsSDK({
    factoryParams: { appId, defaultSender: ctx.sender, defaultSigner: ctx.signer },
    algorand: ctx.algorand,
  })
  let plan = loadPlan(records, manifests, prefix, ctx.sender, value('--slot'))
  const limit = value('--limit')
  if (limit) plan = plan.slice(0, Number(limit))
  console.log(`Registry ${appId} on ${options.network}, writer ${ctx.sender}`)
  await publishBundles({ sdk, sender: ctx.sender, plan, receipt, dryRun: !!options.dryRun })
})
