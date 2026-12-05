#!/usr/bin/env node

/**
 * Register Social Extensions Script
 *
 * Registers extension ref types on the social contract via the DAO wallet's
 * social plugin. Currently registers:
 *
 *   - arc53_collection (RefType 5): NFT collections identified by collection ID
 *   - url (RefType 6): web pages, identified by their canonical URL (see the schema below)
 *
 * The contract numbers ref types in the order they are registered, and clients hard-code these
 * numbers (the app votes on a link with type 6). So the script reads what is already registered,
 * skips those, and refuses to register a type that would get a number other than its own.
 * Running it again registers nothing.
 *
 * Usage:
 *   Called by deploy-universe after setupSubscriptionServices.
 *   Can also be run standalone for testnet/mainnet:
 *     npx ts-node --transpile-only scripts/register-social-extensions.ts -n mainnet --dry-run
 *     npx ts-node --transpile-only scripts/register-social-extensions.ts -n mainnet -m "your mnemonic"
 */

import { microAlgo } from '@algorandfoundation/algokit-utils'
import { parseBaseArgs, createAlgorandClient, runScript } from './script-base'
import { proposeAndExecute, getAppFundingNeeded } from './utils'
import { getNetworkAppIds, sendPrepared, setCurrentNetwork } from 'akita-sdk'
import { AkitaDaoSDK, ProposalActionEnum } from 'akita-sdk/dao'
import { CallerType, SocialPluginSDK } from 'akita-sdk/wallet'
import {
  DEFAULT_CREATION,
  DEFAULT_UPGRADE_APP_PROPOSAL_POWER,
  DEFAULT_UPGRADE_APP_VOTING_DURATION,
  DEFAULT_UPGRADE_APP_PARTICIPATION,
  DEFAULT_UPGRADE_APP_APPROVAL,
} from '../smart_contracts/utils/defaults'
import { algorandFixture } from '@algorandfoundation/algokit-utils/testing'
import type { TransactionSigner } from 'algosdk';
import type { AkitaUniverse } from '../tests/fixtures/dao'

// ---------------------------------------------------------------------------
// Extension definitions
// ---------------------------------------------------------------------------

const EXTENSIONS = [
  {
    id: 5n,
    name: 'arc53_collection',
    schema: new TextEncoder().encode('sha256(nfd_app_id + collection_name)'),
    description: 'NFT collections (ARC-53)',
  },
  {
    // Links people open from posts and chats, voted, reacted to and commented on like posts.
    // The ref is the UTF-8 canonical URL; the app and the backend canonicalize it the same way.
    id: 6n,
    name: 'url',
    schema: new TextEncoder().encode(
      'utf8(canonical_url): https/http only, lowercase scheme and host, no userinfo, default port, fragment or tracking params (utm_*, fbclid, gclid, mc_cid, mc_eid, igshid, ref_src), path without trailing slash unless root',
    ),
    description: 'Web links',
  },
] as const

// ---------------------------------------------------------------------------
// On-chain state
// ---------------------------------------------------------------------------

type AlgorandClient = import('@algorandfoundation/algokit-utils').AlgorandClient

/** The contract's `refTypes` box prefix and its count of built-in ref types (constants.ts). */
const REF_TYPES_BOX_PREFIX = 't'
const BUILT_IN_REF_TYPE_COUNT = 4n

/** The registered (non-built-in) ref types on the social app, by id. */
export async function readRegisteredRefTypes(
  algorand: AlgorandClient,
  socialAppId: bigint,
): Promise<{ counter: bigint; names: Map<bigint, string> }> {
  const state = await algorand.app.getGlobalState(socialAppId)
  const counter = BigInt(state.ref_type_counter?.value ?? BUILT_IN_REF_TYPE_COUNT)
  const names = new Map<bigint, string>()
  for (let id = BUILT_IN_REF_TYPE_COUNT + 1n; id <= counter; id++) {
    const key = new Uint8Array(9)
    key[0] = REF_TYPES_BOX_PREFIX.charCodeAt(0)
    new DataView(key.buffer).setBigUint64(1, id)
    // RefTypeValue is the ARC-4 tuple (string name, byte[] schema): the name's offset, then its
    // length-prefixed bytes.
    const value = await algorand.app.getBoxValue(socialAppId, key)
    const view = new DataView(value.buffer, value.byteOffset, value.byteLength)
    const offset = view.getUint16(0)
    const length = view.getUint16(offset)
    names.set(id, new TextDecoder().decode(value.slice(offset + 2, offset + 2 + length)))
  }
  return { counter, names }
}

/**
 * The extensions still to register, in order. Throws when one is registered under another id, or
 * when registering the next one would give it an id other than its own.
 */
export function planRegistrations(
  counter: bigint,
  names: Map<bigint, string>,
): (typeof EXTENSIONS)[number][] {
  const plan: (typeof EXTENSIONS)[number][] = []
  let next = counter + 1n
  for (const ext of EXTENSIONS) {
    const registeredAs = [...names].find(([, name]) => name === ext.name)?.[0]
    if (registeredAs !== undefined) {
      if (registeredAs !== ext.id) {
        throw new Error(`${ext.name} is registered as ref type ${registeredAs}, but clients use ${ext.id}`)
      }
      continue
    }
    if (names.has(ext.id)) {
      throw new Error(`Ref type ${ext.id} is ${names.get(ext.id)}, not ${ext.name}`)
    }
    if (next !== ext.id) {
      throw new Error(`${ext.name} would be registered as ref type ${next}, but clients use ${ext.id}`)
    }
    plan.push(ext)
    next++
  }
  return plan
}

// ---------------------------------------------------------------------------
// Exported setup function (used by deploy-universe and standalone CLI)
// ---------------------------------------------------------------------------

interface RegisterSocialExtensionsParams {
  algorand: AlgorandClient
  universe: AkitaUniverse
  /** The AkitaSocial app the ref types are registered on. */
  socialAppId: bigint
  sender: string
  signer: TransactionSigner
  network: string
}

export async function registerSocialExtensions({
  algorand,
  universe,
  socialAppId,
  sender,
  signer,
  network,
}: RegisterSocialExtensionsParams): Promise<void> {
  console.log('\n📦 Registering social extensions (ref types)...\n')

  const { counter, names } = await readRegisteredRefTypes(algorand, socialAppId)
  const plan = planRegistrations(counter, names)
  for (const ext of EXTENSIONS) {
    if (!plan.includes(ext)) console.log(`   ${ext.name} is already ref type ${ext.id}`)
  }
  if (plan.length === 0) {
    console.log()
    return
  }

  const dao = universe.dao
  dao.setSendParams({ sender, signer })

  const daoWallet = await dao.getWallet()
  const socialPluginSdk = universe.socialPlugin

  for (const ext of plan) {
    console.log(`   Registering ${ext.name} (ref type ${ext.id}) — ${ext.description}...`)

    // Fund the wallet if needed for the MBR payment
    const walletFunding = await getAppFundingNeeded(
      algorand, daoWallet.client.appAddress.toString(), 100_000n, // ref type MBR + buffer
    )
    if (walletFunding > 0n) {
      await daoWallet.client.appClient.fundAppAccount({ amount: microAlgo(walletFunding) })
    }

    // The social plugin was installed with CallerType.Global, so the lookup
    // key in the wallet's `plugins` box is `{plugin, caller: ZeroAddress, escrow: ''}`.
    // Using a non-`Global` caller type here results in a 404 box-not-found from
    // the wallet's plugin map lookup before the txn group is even built.
    const execution = await daoWallet.build.usePlugin({
      sender,
      signer,
      lease: `reg_ref_${ext.name.slice(0, 16)}`,
      windowSize: 2000n,
      callerType: CallerType.Global,
      calls: [
        socialPluginSdk.registerRefType({
          sender,
          signer,
          name: ext.name,
          schema: ext.schema,
        }),
      ],
    })

    await proposeAndExecute(algorand, dao, [
      {
        type: ProposalActionEnum.ExecutePlugin,
        plugin: socialPluginSdk.appId,
        caller: sender,
        escrow: '',
        executionKey: execution.lease,
        groups: execution.ids,
        firstValid: execution.firstValid,
        lastValid: execution.lastValid,
      },
    ])

    for (const window of execution.windows) {
      await sendPrepared(window, algorand.client.algod)
    }

    const after = await readRegisteredRefTypes(algorand, socialAppId)
    if (after.names.get(ext.id) !== ext.name) {
      throw new Error(`Registered ${ext.name}, but ref type ${ext.id} reads ${after.names.get(ext.id) ?? 'nothing'}`)
    }
    console.log(`   ✅ Registered ${ext.name} as ref type ${ext.id}`)
  }

  console.log()
}

// ---------------------------------------------------------------------------
// CLI entry point (for standalone use on testnet/mainnet)
// ---------------------------------------------------------------------------

if (require.main === module) {
  runScript(async () => {
    const options = parseBaseArgs('register-social-extensions.ts')
    console.log(`\nRegistering social extensions on ${options.network}...\n`)

    const algorand = createAlgorandClient(options.network, options.algodToken)
    const socialAppId = getNetworkAppIds(options.network).social

    if (options.dryRun) {
      const { counter, names } = await readRegisteredRefTypes(algorand, socialAppId)
      console.log(`DRY RUN - AkitaSocial ${socialAppId} has ref types up to ${counter}:`)
      for (const [id, name] of names) console.log(`   ${id}: ${name}`)
      const plan = planRegistrations(counter, names)
      console.log(plan.length ? '\nWould register:' : '\nNothing to register.')
      for (const ext of plan) console.log(`   ${ext.id}: ${ext.name} — ${ext.description}`)
      console.log()
      return
    }
    let sender: string
    let signer: TransactionSigner

    if (options.network === 'localnet') {
      const fixture = algorandFixture()
      await fixture.newScope()
      const account = fixture.context.testAccount
      sender = account.addr.toString()
      signer = account.signer

      const dispenser = await algorand.account.dispenserFromEnvironment()
      await algorand.account.ensureFunded(sender, dispenser.addr, (500).algos())
    } else if (options.mnemonic) {
      const account = algorand.account.fromMnemonic(options.mnemonic)
      sender = account.addr.toString()
      signer = account.signer
    } else {
      throw new Error('Mnemonic is required for non-localnet networks')
    }

    setCurrentNetwork(options.network)

    const dao = new AkitaDaoSDK({
      algorand,
      factoryParams: { defaultSender: sender, defaultSigner: signer },
    })

    // SocialPluginSDK names no app id environment variable, so it can't find the network's id by
    // itself: pass the latest deployment.
    const socialPluginSdk = new SocialPluginSDK({
      algorand,
      factoryParams: {
        appId: getNetworkAppIds(options.network).socialPlugin,
        defaultSender: sender,
        defaultSigner: signer,
      },
    })

    const universe = {
      dao,
      socialPlugin: socialPluginSdk,
    } as unknown as AkitaUniverse

    await registerSocialExtensions({ algorand, universe, socialAppId, sender, signer, network: options.network })
  })
}
