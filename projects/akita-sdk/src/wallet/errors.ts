/**
 * ARC-65 error codes emitted by the AbstractedAccount (wallet) contracts.
 *
 * The contracts log `ERR:{code}` via `loggedAssert` / `loggedErr` before
 * failing, where `code` is one of the short alphanumeric tags in this file.
 * Keep this in sync with `akita-sc/smart_contracts/arc58/account/errors.ts` —
 * the short codes are the shared wire format between contract and SDK.
 * Tables include both current camelCase codes and legacy uppercase aliases.
 *
 * Use `translateWalletError(code)` to turn a code back into a human-readable
 * message for display in a UI or log.
 */

import { withErrorCodeAliases } from '../errors'

/**
 * Short code → human-readable message for every error the AbstractedAccount
 * contracts can emit. Ordered roughly the same way as the contract-side file.
 */
export const WALLET_ERROR_MESSAGES: Record<string, string> = withErrorCodeAliases({
  // --- Admin / authorization ---------------------------------------------
  ADMN: 'Admin only',
  FORB: 'Forbidden',
  ACBC: 'Admin and controlled address cannot be the same',
  SADM: 'Sender must be either controlledAddress or admin',
  SMAP: 'Sender must be admin plugin',
  OCCR: 'Only the creator can rekey a spend contract',
  OAPP: 'Only applications can create spending accounts',
  OWOP: 'Only the wallet or plugin can opt in',
  OFCD: 'Only the factory can delete the application',

  // --- Admin-gated setters -----------------------------------------------
  OACU: 'Only an admin can update the application',
  OACR: 'Only an admin can change the revocation app',
  OACD: 'Only an admin can change the Akita DAO',
  OACA: 'Only an admin can change the admin account',
  OACK: 'Only an admin can rekey the account',
  OAAP: 'Only an admin can add a plugin',
  OAMR: 'Only an admin can add a method restriction',
  OACN: 'Only an admin can change the nickname',
  OARP: 'Only an admin, the revocation app or the grant\'s own caller can remove a plugin',
  OARM: 'Only an admin or revocation app can remove method restrictions',
  OARA: 'Only an admin or revocation app can remove allowances',

  // --- Deployment / lifecycle --------------------------------------------
  BDEP: 'This contract must be deployed from a factory',
  IUPG: 'Invalid upgrade',
  WSUP: 'Wallet already set up',

  // --- Plugins ------------------------------------------------------------
  NPLG: 'Plugin does not exist',
  EPLG: 'Plugin already exists',
  ENPL: 'A plugin with this name already exists',
  PEXP: 'Plugin has expired',
  PCLD: 'Plugin is on cooldown',
  CFCD: 'Fee-covering plugins need a cooldown and a specific caller (or an execution key)',
  CNAP: 'An external controlled address must rekey itself to the factory in the same group',
  NWAL: 'Not a wallet created by this factory',
  IPCL: 'Invalid plugin call',
  SNAP: 'This sender is not allowed to trigger this plugin',
  PDCW: 'This plugin is not in control of the account',
  PDAP: 'This plugin does not have admin privileges',
  APNE: 'Admin plugins cannot use escrows',
  ZADT: 'Delegation type must not be self for global plugins',
  UEKG: 'Using an execution key requires a global plugin',
  CFGL: 'A plugin anyone can call cannot cover fees unless each use is approved with an execution key',

  // --- Methods ------------------------------------------------------------
  NMTH: 'Method does not exist',
  EMTH: 'Method already exists',
  MCLD: 'Method is on cooldown',
  IMSL: 'Invalid method signature length',
  MOFF: 'Malformed method offsets',

  // --- Rekey sandwich -----------------------------------------------------
  NRKB: 'Missing rekey back',
  CCOR: 'Cannot call other apps during rekey',
  IOCN: 'Invalid on-completion, must be NoOp',
  ISAG: 'Invalid sender arg, must be this app ID',
  ISVL: 'Invalid sender value, wrong app ID',
  AUAM: 'Auth address does not match this app',

  // --- Execution keys -----------------------------------------------------
  NEXK: 'Execution key not found',
  EXNR: 'Execution key not ready',
  EXXP: 'Execution key expired',
  NGRP: 'Group not found',
  EKFV: 'Execution key update must match first valid',
  EKLV: 'Execution key update must match last valid',

  // --- Escrows ------------------------------------------------------------
  ESCL: 'Escrow is locked',
  EESC: 'Escrow already exists',
  ENRQ: 'Escrow name is required',
  NESC: 'Escrow does not exist',
  WESC: 'Wrong escrow for this operation',
  ERSD: 'Escrow must be set if defaultToEscrow is true',
  NFRZ: 'The escrow\'s holding of this asset is not frozen: reclaim it instead',

  // --- Allowances ---------------------------------------------------------
  EALW: 'Allowance already exists',
  NALW: 'Allowance does not exist',
  ALEX: 'Allowance exceeded',
  IALT: 'Invalid allowance type',
  IALI: 'Window and drip allowances require a non-zero interval',

  // --- Domain keys --------------------------------------------------------
  DML0: 'Domain must not be length 0',
  NDMK: 'Domain key does not exist',

  // --- Payments -----------------------------------------------------------
  IPAY: 'Invalid payment',

  // --- Revenue manager ----------------------------------------------------
  NRES: 'Receive escrow does not exist',
  ERES: 'Receive escrow already exists',
  NESO: 'Receive escrow is not allowed to opt in',
  ENLG: 'Receive escrow name is too long',
  IAST: 'Invalid asset',
  AOPT: 'Account is already opted into the asset',
  SPEM: 'Revenue splits cannot be empty',
  SPGT: 'Revenue splits cannot contain more than 10 entries',
  SPVR: 'Split value must be positive, except for a zero-valued remainder',
  SPOR: 'Exactly one direct-splits or split-reference configuration is required',
  NSRF: 'Referenced revenue splits were not found',
  ISRF: 'Split reference is malformed',
  RMLT: 'Remainder split must be last',
  RMVZ: 'Remainder split value must be zero',
  PCGT: 'Split percentages exceed 100%',
  PCRM: 'A 100% percentage split cannot also have a remainder',
  FPRM: 'Flat splits require a trailing remainder',
  SPTR: 'Splits must total 100% or have a trailing remainder',
  ISPT: 'Invalid split distribution type',
  IWAL: 'App ID is not an ARC58 wallet for this DAO',
  RNES: 'Split receiver escrow does not exist',
  ENID: 'Receive escrow is not idle',
  ENAL: 'Receive escrow is not allocatable',
  ENRD: 'Receive escrow is not ready for another disbursement',
  ENAP: 'Receive escrow is not in allocation phase',
  ENFP: 'Receive escrow is not in finalization phase',
  ANAL: 'Asset was not allocated in this disbursement',
  AALA: 'Asset was already allocated in this disbursement',
  ANRG: 'Asset was not registered by this receive escrow',
  AARG: 'Asset is already registered by this receive escrow',
  ALEM: 'Asset list cannot be empty',
  TMAS: 'Asset batch exceeds the remaining disbursement count',
  MACM: 'Migrated asset identities do not match opt-in count',
  IMMD: 'Migrated receive-escrow metadata is invalid',
  OVAL: 'Revenue split over-allocates the available balance',
  CAME: 'Controlled address does not match the named receive escrow',
  NNOW: 'NFD is not owned by the wallet spending account',
})

/** Prefix the contracts write to the log ahead of the code (ARC-65). */
const ARC65_PREFIX = 'ERR:'
/** Alternate prefix ARC-65 allows for application errors. */
const ARC65_ALT_PREFIX = 'AER:'

/**
 * Extracts the short code from an ARC-65 log entry.
 *
 * Accepts either the raw code (`NPLG`), a full ARC-65 log line
 * (`ERR:NPLG` / `AER:NPLG`), or an entry with an appended message
 * (`ERR:NPLG:Plugin does not exist`).
 *
 * Returns `undefined` if the input isn't a recognizable ARC-65 error string.
 */
export function parseWalletErrorCode(input: string): string | undefined {
  if (!input) return undefined

  let rest = input
  if (rest.startsWith(ARC65_PREFIX)) rest = rest.slice(ARC65_PREFIX.length)
  else if (rest.startsWith(ARC65_ALT_PREFIX)) rest = rest.slice(ARC65_ALT_PREFIX.length)

  const code = rest.split(':', 1)[0]?.trim()
  if (!code) return undefined
  return code in WALLET_ERROR_MESSAGES ? code : undefined
}

/**
 * Translates a short wallet error code (or raw ARC-65 log entry) into a
 * human-readable message. Unknown codes pass through as-is so the caller
 * still sees *something* useful.
 */
export function translateWalletError(input: string): string {
  const code = parseWalletErrorCode(input)
  if (code !== undefined) return WALLET_ERROR_MESSAGES[code]
  return input
}

/**
 * Thrown when a wallet has no grant under a plugin key or name.
 *
 * `arc58_getPlugins` and `arc58_getNamedPlugins` answer a missing key with an all-zero entry rather
 * than failing, so the SDK checks `start` and throws this instead of handing back an empty grant.
 */
export class PluginNotFoundError extends Error {
  constructor(readonly key: { plugin: bigint, caller: string, escrow: string } | { name: string }) {
    super('name' in key
      ? `Plugin '${key.name}' is not installed on this wallet`
      : `Plugin ${key.plugin} is not installed for caller ${key.caller}${key.escrow === '' ? '' : ` on escrow '${key.escrow}'`}`)
    this.name = 'PluginNotFoundError'
  }
}

/**
 * Thrown when a wallet has no escrow by that name.
 *
 * `arc58_getEscrows` answers a missing name with an all-zero entry rather than failing, so the SDK
 * checks `id` and throws this instead of handing back app 0 and the zero address.
 */
export class EscrowNotFoundError extends Error {
  constructor(readonly escrow: string) {
    super(`Escrow '${escrow}' does not exist`)
    this.name = 'EscrowNotFoundError'
  }
}

/** Whether an `arc58_getPlugins` / `arc58_getNamedPlugins` entry is a real grant (not the all-zero answer for a missing key). */
export function pluginInfoExists(info: { start: bigint | number } | undefined): boolean {
  return !!info && BigInt(info.start) !== 0n
}

/** Whether an `arc58_getEscrows` entry is a real escrow (not the all-zero answer for a missing name). */
export function escrowInfoExists(info: { id: bigint | number } | undefined): boolean {
  return !!info && BigInt(info.id) !== 0n
}
