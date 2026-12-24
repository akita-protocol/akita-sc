/**
 * Falcon-1024 site callers, unlocked by a site passkey's WebAuthn PRF output.
 *
 * A website connected to an Akita wallet calls its granted plugins as a native
 * Falcon-1024 account whose key is derived from the site passkey:
 *
 *   sitePrf = PRF(site passkey, SITE_FALCON_PRF_SALT)       (user verification)
 *   seed    = HKDF-SHA256(sitePrf, info = SITE_FALCON_SEED_INFO, 32 bytes)
 *   keypair = Falcon-1024 deterministic keygen(seed)
 *   caller  = algosdk.addressFromPQKey("f1", publicKey)
 *
 * The passkey only unlocks the key: nothing P-256 reaches the chain. The PRF
 * output is never cached. Every transaction group asks the passkey again, and
 * the seed and private key are zeroed before signing returns.
 *
 * Falcon itself comes from a {@link Falcon1024Binding}, such as
 * `@algorandfoundation/falcon-wasm` in a browser or the native module in the
 * Akita app. Every binding wraps the same deterministic Falcon-1024 C code that
 * go-algorand uses, so a seed gives the same key everywhere.
 */
import { hkdf } from '@noble/hashes/hkdf.js'
import { sha256 } from '@noble/hashes/sha2.js'
import algosdk from 'algosdk'
import { withPostQuantumSimulation } from '../simulate/post-quantum'

export const SITE_FALCON_SCHEME = 'falcon-1024' as const
export const SITE_FALCON_PRF_SALT_LABEL = 'akita/falcon-1024-site-prf-salt/v1'
export const SITE_FALCON_SEED_INFO = 'akita/falcon-1024-site-seed/v1'
export const FALCON_PRF_LENGTH = 32
export const FALCON_SEED_LENGTH = 32
export const FALCON_1024_PUBLIC_KEY_LENGTH = 1793

const encoder = new TextEncoder()

/**
 * The PRF input that unlocks a site's Falcon caller. Public and the same for
 * every site; the authenticator mixes in the credential's own secret.
 */
export const SITE_FALCON_PRF_SALT: Uint8Array = sha256(encoder.encode(SITE_FALCON_PRF_SALT_LABEL))

/** The Falcon-1024 primitives this module needs. */
export interface Falcon1024Binding {
  /** Generates a keypair, deterministically from `seed` when given. */
  generateKey(seed?: Uint8Array): { publicKey: Uint8Array; privateKey: Uint8Array }
  /** Signs `message` with a compressed (variable-length) Falcon-1024 signature. */
  signCompressed(privateKey: Uint8Array, message: Uint8Array): Uint8Array
  /** Verifies a compressed signature. May return false or throw when invalid. */
  verifyCompressed(publicKey: Uint8Array, signature: Uint8Array, message: Uint8Array): boolean
}

/** The public half of a site's Falcon caller, safe to store and send. */
export interface SiteFalconAccount {
  scheme: typeof SITE_FALCON_SCHEME
  publicKey: Uint8Array
  /** Unpadded base64url of {@link publicKey}. */
  publicKeyBase64Url: string
  /** The native Falcon-1024 Algorand address. */
  address: string
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

export function falconPublicKeyFromBase64Url(value: string): Uint8Array {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) throw new Error('Invalid Falcon public key encoding')
  const padded = value.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(value.length / 4) * 4, '=')
  const binary = atob(padded)
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0))
  if (bytes.length !== FALCON_1024_PUBLIC_KEY_LENGTH) {
    throw new Error(`Falcon-1024 public key must be ${FALCON_1024_PUBLIC_KEY_LENGTH} bytes`)
  }
  return bytes
}

function bytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i += 1) diff |= a[i] ^ b[i]
  return diff === 0
}

/** The 32-byte Falcon keygen seed for a site passkey's PRF output. The caller zeroes it. */
export function deriveSiteFalconSeed(sitePrf: Uint8Array): Uint8Array {
  if (!(sitePrf instanceof Uint8Array) || sitePrf.length !== FALCON_PRF_LENGTH) {
    throw new Error(`Site PRF output must be ${FALCON_PRF_LENGTH} bytes`)
  }
  return hkdf(sha256, sitePrf, new Uint8Array(0), encoder.encode(SITE_FALCON_SEED_INFO), FALCON_SEED_LENGTH)
}

/** The native Algorand address of a Falcon-1024 public key. */
export function falconAddress(publicKey: Uint8Array): string {
  if (publicKey.length !== FALCON_1024_PUBLIC_KEY_LENGTH) {
    throw new Error(`Falcon-1024 public key must be ${FALCON_1024_PUBLIC_KEY_LENGTH} bytes`)
  }
  return algosdk.addressFromPQKey(algosdk.FALCON_1024_SCHEME, publicKey).address.toString()
}

export function siteFalconAccountFromPublicKey(publicKey: Uint8Array): SiteFalconAccount {
  const key = new Uint8Array(publicKey)
  return { scheme: SITE_FALCON_SCHEME, publicKey: key, publicKeyBase64Url: toBase64Url(key), address: falconAddress(key) }
}

/** Derives the public Falcon caller for a site passkey's PRF output. */
export function deriveSiteFalconAccount(falcon: Falcon1024Binding, sitePrf: Uint8Array): SiteFalconAccount {
  const seed = deriveSiteFalconSeed(sitePrf)
  let keyPair: { publicKey: Uint8Array; privateKey: Uint8Array } | undefined
  try {
    keyPair = falcon.generateKey(seed)
    return siteFalconAccountFromPublicKey(keyPair.publicKey)
  } finally {
    seed.fill(0)
    keyPair?.privateKey.fill(0)
  }
}

/**
 * Signs `indexesToSign` of `txnGroup` with the Falcon key unlocked by
 * `sitePrf`. A PRF output that derives a different key than `expectedPublicKey`
 * is refused. Each signature is verified before it is returned, and the seed
 * and private key are zeroed before this returns.
 */
export async function signTransactionsWithSiteFalcon(params: {
  falcon: Falcon1024Binding
  sitePrf: Uint8Array
  expectedPublicKey: Uint8Array
  txnGroup: algosdk.Transaction[]
  indexesToSign: number[]
}): Promise<Uint8Array[]> {
  const { falcon, sitePrf, expectedPublicKey, txnGroup, indexesToSign } = params
  const seed = deriveSiteFalconSeed(sitePrf)
  let keyPair: { publicKey: Uint8Array; privateKey: Uint8Array } | undefined
  try {
    keyPair = falcon.generateKey(seed)
    const { publicKey, privateKey } = keyPair
    if (!bytesEqual(publicKey, expectedPublicKey)) {
      throw new Error('This passkey does not unlock this site connection')
    }
    const signers = algosdk.addressWithSignersFromRawFalcon1024Signer({
      falcon1024PublicKey: publicKey,
      falcon1024Signer: async (bytesToSign: Uint8Array) => {
        const signature = falcon.signCompressed(privateKey, bytesToSign)
        let valid = false
        try {
          valid = falcon.verifyCompressed(publicKey, signature, bytesToSign)
        } catch {
          valid = false
        }
        if (!valid) throw new Error('Falcon signature failed its own verification')
        return signature
      },
    })
    return await signers.txnSigner(txnGroup, indexesToSign)
  } finally {
    seed.fill(0)
    keyPair?.privateKey.fill(0)
  }
}

/**
 * A signer that attaches the Falcon public key with an empty signature, for
 * simulating a group so algod charges the post-quantum fee without a prompt.
 */
export function siteFalconEmptySigner(publicKey: Uint8Array): algosdk.TransactionSigner {
  return algosdk.addressWithSignersFromRawFalcon1024Signer({
    falcon1024PublicKey: publicKey,
    falcon1024Signer: () => Promise.reject(new Error('The empty Falcon signer never signs')),
  }).emptyTxnSigner
}

/**
 * The transaction signer for a site's Falcon caller. `unlock` returns the
 * site passkey's PRF output for {@link SITE_FALCON_PRF_SALT}; it is called once
 * per group signed, so each group gets its own passkey prompt. The signer
 * carries its empty signer, so the SDK simulates and pays the PQ fee.
 */
export function createSiteFalconSigner(params: {
  falcon: Falcon1024Binding | (() => Promise<Falcon1024Binding>)
  publicKey: Uint8Array
  unlock: (txnGroup: algosdk.Transaction[], indexesToSign: number[]) => Promise<Uint8Array>
}): algosdk.TransactionSigner {
  const publicKey = new Uint8Array(params.publicKey)
  falconAddress(publicKey)
  const signer: algosdk.TransactionSigner = async (txnGroup, indexesToSign) => {
    const falcon = typeof params.falcon === 'function' ? await params.falcon() : params.falcon
    const sitePrf = await params.unlock(txnGroup, indexesToSign)
    try {
      return await signTransactionsWithSiteFalcon({ falcon, sitePrf, expectedPublicKey: publicKey, txnGroup, indexesToSign })
    } finally {
      sitePrf.fill(0)
    }
  }
  return withPostQuantumSimulation(signer, siteFalconEmptySigner(publicKey))
}

/**
 * Marks any signer (a wallet adapter's, say) as signing for the Falcon key
 * `publicKey`, so SDK groups simulate with its envelope and pay the
 * post-quantum fee.
 */
export function withSiteFalconFees(signer: algosdk.TransactionSigner, publicKey: Uint8Array): algosdk.TransactionSigner {
  return withPostQuantumSimulation(signer, siteFalconEmptySigner(publicKey))
}
