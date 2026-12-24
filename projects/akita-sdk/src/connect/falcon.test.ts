import { falcon1024 } from '@algorandfoundation/falcon-wasm'
import { sha256 } from '@noble/hashes/sha2.js'
import { bytesToHex, hexToBytes } from '@noble/hashes/utils.js'
import algosdk from 'algosdk'
import { describe, expect, it } from 'vitest'
import { postQuantumEmptySigner } from '../simulate/post-quantum'
import {
  SITE_FALCON_PRF_SALT,
  createSiteFalconSigner,
  deriveSiteFalconAccount,
  deriveSiteFalconSeed,
  falconPublicKeyFromBase64Url,
  signTransactionsWithSiteFalcon,
  withSiteFalconFees,
  type Falcon1024Binding,
} from './falcon'
import { validateWalletConnectFinalizeRequest, validateWalletConnectSession } from './protocol'
import type { WalletConnectFalconCredential, WalletConnectSession } from './types'

const falcon: Falcon1024Binding = falcon1024
const SITE_PRF_HEX = '000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'
const sitePrf = () => hexToBytes(SITE_PRF_HEX)

function payment(sender: string, note: string): algosdk.Transaction {
  return algosdk.makePaymentTxnWithSuggestedParamsFromObject({
    sender,
    receiver: sender,
    amount: 0,
    note: new TextEncoder().encode(note),
    suggestedParams: {
      fee: 1000,
      minFee: 1000,
      firstValid: 1,
      lastValid: 1000,
      genesisID: 'localnet-v1',
      genesisHash: new Uint8Array(32).fill(1),
      flatFee: true,
    },
  })
}

function credential(): WalletConnectFalconCredential {
  const account = deriveSiteFalconAccount(falcon, sitePrf())
  return {
    scheme: 'falcon-1024',
    id: 'AAECAwQFBgcICQoLDA0ODw',
    rpId: 'subscriptions.akita.community',
    falconPublicKey: account.publicKeyBase64Url,
    caller: account.address,
    provider: 'akita-hyperspace',
  }
}

describe('site Falcon caller', () => {
  it('uses its own PRF salt and seed label, apart from the wallet admin', () => {
    expect(bytesToHex(SITE_FALCON_PRF_SALT)).toBe(bytesToHex(sha256(new TextEncoder().encode('akita/falcon-1024-site-prf-salt/v1'))))
    expect(bytesToHex(SITE_FALCON_PRF_SALT)).not.toBe('2b89a95e0271b4946733a9ced24912c287ad43c07d7b774f18fd1801261d0f8e')
  })

  it('derives the same key from the same PRF output, and a different one from another', () => {
    const first = deriveSiteFalconAccount(falcon, sitePrf())
    const again = deriveSiteFalconAccount(falcon, sitePrf())
    const other = deriveSiteFalconAccount(falcon, new Uint8Array(32).fill(7))
    expect(first.publicKey).toHaveLength(1793)
    expect(again.address).toBe(first.address)
    expect(other.address).not.toBe(first.address)
    expect(falconPublicKeyFromBase64Url(first.publicKeyBase64Url)).toEqual(first.publicKey)
  })

  it('refuses a PRF output of the wrong length', () => {
    expect(() => deriveSiteFalconSeed(new Uint8Array(31))).toThrow(/32 bytes/)
  })

  it('signs a group with Falcon signatures that verify', async () => {
    const account = deriveSiteFalconAccount(falcon, sitePrf())
    const group = algosdk.assignGroupID([payment(account.address, 'a'), payment(account.address, 'b')])
    const signed = await signTransactionsWithSiteFalcon({
      falcon,
      sitePrf: sitePrf(),
      expectedPublicKey: account.publicKey,
      txnGroup: group,
      indexesToSign: [0, 1],
    })
    expect(signed).toHaveLength(2)
    for (const [index, bytes] of signed.entries()) {
      const stxn = algosdk.decodeSignedTransaction(bytes)
      expect(stxn.txn.txID()).toBe(group[index].txID())
      expect(stxn.pqsig).toBeDefined()
    }
  })

  it('refuses a PRF output that unlocks another key', async () => {
    const account = deriveSiteFalconAccount(falcon, sitePrf())
    await expect(signTransactionsWithSiteFalcon({
      falcon,
      sitePrf: new Uint8Array(32).fill(9),
      expectedPublicKey: account.publicKey,
      txnGroup: [payment(account.address, 'x')],
      indexesToSign: [0],
    })).rejects.toThrow(/does not unlock/)
  })

  it('asks the passkey once per group, wipes the PRF output, and carries its empty signer', async () => {
    const account = deriveSiteFalconAccount(falcon, sitePrf())
    const outputs: Uint8Array[] = []
    const signer = createSiteFalconSigner({
      falcon: async () => falcon,
      publicKey: account.publicKey,
      unlock: async () => {
        const output = sitePrf()
        outputs.push(output)
        return output
      },
    })
    expect(postQuantumEmptySigner(signer)).toBeDefined()
    const group = algosdk.assignGroupID([payment(account.address, 'a'), payment(account.address, 'b')])
    await signer(group, [0, 1])
    await signer([payment(account.address, 'c')], [0])
    expect(outputs).toHaveLength(2)
    expect(outputs.every((output) => output.every((byte) => byte === 0))).toBe(true)
  })

  it('marks another signer as a Falcon signer for fee simulation', () => {
    const account = deriveSiteFalconAccount(falcon, sitePrf())
    const plain: algosdk.TransactionSigner = async () => []
    expect(postQuantumEmptySigner(plain)).toBeUndefined()
    expect(postQuantumEmptySigner(withSiteFalconFees(plain, account.publicKey))).toBeDefined()
  })
})

describe('Falcon site credential validation', () => {
  it('accepts a credential whose caller is its key address', () => {
    expect(() => validateWalletConnectFinalizeRequest({
      type: 'wallet-connect-finalize',
      v: 3,
      sessionId: 'session',
      account: 'A'.repeat(58),
      credential: credential(),
      transactionPreview: 'optional',
    })).not.toThrow()
  })

  it('refuses a caller that is not the key address', () => {
    expect(() => validateWalletConnectFinalizeRequest({
      type: 'wallet-connect-finalize',
      v: 3,
      sessionId: 'session',
      account: 'A'.repeat(58),
      credential: { ...credential(), caller: algosdk.generateAccount().addr.toString() },
      transactionPreview: 'optional',
    })).toThrow(/not the address of its public key/)
  })

  it('refuses a P-256 credential on a new connection', () => {
    expect(() => validateWalletConnectFinalizeRequest({
      type: 'wallet-connect-finalize',
      v: 3,
      sessionId: 'session',
      account: 'A'.repeat(58),
      credential: {
        id: 'AAECAwQFBgcICQoLDA0ODw',
        rpId: 'subscriptions.akita.community',
        publicKeyX: '0'.repeat(64),
        publicKeyY: '0'.repeat(64),
        caller: 'A'.repeat(58),
        provider: 'akita-hyperspace',
      } as unknown as WalletConnectFalconCredential,
      transactionPreview: 'optional',
    })).toThrow(/not a Falcon-1024 credential/)
  })

  it('still reads sessions with either credential', () => {
    const now = Math.floor(Date.now() / 1000)
    const base: Omit<WalletConnectSession, 'credential'> = {
      v: 3,
      sessionId: 'session',
      network: 'localnet',
      dapp: { name: 'Subscriptions', origin: 'https://subscriptions.akita.community' },
      account: { address: algosdk.generateAccount().addr.toString(), walletAppId: '1001' },
      plugins: [],
      transactionPreview: 'optional',
      createdAt: now,
      expiresAt: now + 3600,
    }
    expect(() => validateWalletConnectSession({ ...base, credential: credential() })).not.toThrow()
    expect(() => validateWalletConnectSession({
      ...base,
      credential: {
        id: 'AAECAwQFBgcICQoLDA0ODw',
        rpId: 'subscriptions.akita.community',
        publicKeyX: '1'.repeat(64),
        publicKeyY: '2'.repeat(64),
        caller: algosdk.generateAccount().addr.toString(),
        provider: 'akita-hyperspace',
      },
    })).not.toThrow()
  })
})
