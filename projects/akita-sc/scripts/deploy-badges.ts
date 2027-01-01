#!/usr/bin/env node
/**
 * Deploy the badge system: BadgeRegistry, BadgeVault and BadgesPluginContract. Plans only unless
 * --confirm is passed. See scripts/lib/badges-deployment.ts and docs/badges.md.
 *
 * Usage (from projects/akita-sc):
 *   npm run deploy:badges -- -n testnet -m "$MNEMONIC" -v 1.0.0                      # plan
 *   npm run deploy:badges -- -n testnet -m "$MNEMONIC" -v 1.0.0 \
 *     --manifest receipts/badges-testnet.json --register --confirm                  # send
 */
import { deployBadges } from './lib/badges-deployment'
import { parseBaseArgs, runScript, setupContext } from './script-base'

runScript(async () => {
  const options = parseBaseArgs('deploy-badges.ts', `
  --manifest <json>   Durable receipt (required with --confirm); rerun with it to resume
  --register          Record badgeRegistry, badgeVault and badgesPlugin in the SDK network map
  --confirm           Send (plans only without it)`)
  const value = (key: string) => { const i = process.argv.indexOf(key); return i < 0 ? undefined : process.argv[i + 1] }
  const ctx = await setupContext(options, { minBalance: 2_000_000n })
  await deployBadges(ctx, value('--manifest'), {
    confirm: process.argv.includes('--confirm'),
    register: process.argv.includes('--register'),
  })
})
