#!/usr/bin/env node
/**
 * Deploy one IntervalAirdrop program (docs/dao-launch/PLAYBOOK.md, step L2; presets in
 * scripts/lib/airdrop-programs.ts). The program's admin is the DAO-wallet escrow that funds it; afterwards
 * the DAO opts it in, funds it and sets its payouts through the IntervalAirdropPlugin. Plans by default;
 * `--confirm` creates the app with the deployer key. Creating it moves no funds and needs no proposal.
 *
 * Usage (from projects/akita-sc):
 *   npm run deploy:interval-airdrop -- -n testnet --program genesis --admin <bones_akta escrow address> --start 1767225600 --dry-run
 *   npm run deploy:interval-airdrop -- -n testnet --program genesis --admin <address> --start 1767225600 --confirm
 */
import dotenv from 'dotenv'
import algosdk from 'algosdk'
import { parseBaseArgs, runScript, setupContext } from './script-base'
import { AIRDROP_PROGRAMS, programArgs } from './lib/airdrop-programs'
import { IntervalAirdropFactory } from '../smart_contracts/artifacts/interval-airdrop/IntervalAirdropClient'

runScript(async () => {
  const args = process.argv.slice(2)
  const value = (key: string) => { const i = args.indexOf(key); return i < 0 ? undefined : args[i + 1] }
  if (!args.includes('--network') && !args.includes('-n')) throw new Error('An explicit --network is required')
  dotenv.config({ path: `.env.${value('--network') ?? value('-n')}` })
  const options = parseBaseArgs('deploy-interval-airdrop.ts', `
  --program <key>             ${AIRDROP_PROGRAMS.map((p) => p.key).join(', ')}
  --admin <address>           The program's admin: the address of the DAO-wallet escrow that funds it
  --start <unix seconds>      When rolls may begin (default: now)
  --nft-gate <app id>         The NFT gate (the nft program only)
  --confirm                   Create the app (plans only without it)`)
  const program = AIRDROP_PROGRAMS.find((p) => p.key === value('--program'))
  if (!program) throw new Error(`--program must be one of ${AIRDROP_PROGRAMS.map((p) => p.key).join(', ')}`)
  const admin = value('--admin')
  if (!admin || !algosdk.isValidAddress(admin)) throw new Error(`--admin must be the address of the ${program.escrow} escrow`)
  const ctx = await setupContext(options, { minBalance: 3_000_000n })

  const { lastRound } = await ctx.algorand.client.algod.status().do()
  const now = BigInt((await ctx.algorand.client.algod.block(lastRound).do()).block.header.timestamp)
  const start = value('--start') ? BigInt(value('--start')!) : now
  const assets = await ctx.dao.client.state.global.akitaAssets()
  const ids = { akta: assets?.akta ?? 0n, bones: assets?.bones ?? 0n, usdc: ctx.appIds.usdc ?? 0n, nftGate: value('--nft-gate') ? BigInt(value('--nft-gate')!) : undefined }
  if (ids.akta === 0n || ids.bones === 0n) throw new Error('The DAO does not name AKTA and BONES')
  const created = programArgs(program, ids, start)

  console.log(`IntervalAirdrop "${program.key}" on ${options.network} for DAO ${ctx.dao.appId}: ${program.summary}`)
  console.log(`  admin ${admin} (${program.escrow}); start ${new Date(Number(start) * 1000).toISOString()}`)
  console.log(`  schedule ${JSON.stringify(created.schedule, (_k, v) => (typeof v === 'bigint' ? v.toString() : v))}`)
  console.log(`  windows ${JSON.stringify(created.windows, (_k, v) => (typeof v === 'bigint' ? v.toString() : v))}`)
  console.log(`  weight ${JSON.stringify(created.weightRule, (_k, v) => (typeof v === 'bigint' ? v.toString() : v))}`)
  console.log(`  payouts (set later by the DAO): ${created.payouts.map(([a, m, v]) => `${a}:${m === 1n ? 'fixed' : 'bps'}:${v}`).join(', ')}`)
  if (options.dryRun || !args.includes('--confirm')) { console.log('\nNothing was sent. Pass --confirm to create the app.'); return }

  const factory = ctx.algorand.client.getTypedAppFactory(IntervalAirdropFactory, { defaultSender: ctx.sender, defaultSigner: ctx.signer })
  const { appClient } = await factory.send.create.create({
    args: { version: options.version, akitaDao: ctx.dao.appId, admin, schedule: created.schedule, windows: created.windows, weightRule: created.weightRule },
  })
  // Not written to networks.ts: programs are DAO-owned instances, not protocol apps the SDK resolves.
  console.log(`\nCreated IntervalAirdrop ${appClient.appId} (${appClient.appAddress}). Record it in the launch log, and fund it with at least 0.2 ALGO before its first roll.`)
})
