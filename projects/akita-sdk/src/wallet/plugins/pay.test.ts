import { randomBytes } from 'node:crypto'
import algosdk from 'algosdk'
import { describe, expect, test } from 'vitest'
import { MerkleTree } from '../../meta/tree'
import { SchemaPart } from '../../meta/types'
import {
  decodePayPolicy,
  fetchPayLimitsDocument,
  parsePayLimitsDocument,
  payLimitsDocument,
  payLimitsDocumentUrls,
  encodeListPayPolicy,
  encodePayPolicy,
  PAY_LIST_POLICY_MAX_BYTES,
  payListPolicyBytes,
  payPolicyNeedsTrees,
  PayLimitTree,
  PayLimitTrees,
  payAssetValue,
  payPolicyMatches,
  payRecipientValue,
  verifyPayProof,
} from './pay'

// Random 32-byte keys: generating real accounts is far slower and the trees only see the bytes.
const addresses = (n: number) => Array.from({ length: n }, () => new algosdk.Address(randomBytes(32)).toString())

describe('Pay limit trees', () => {
  test('prove every entry, for any size', () => {
    for (const n of [1, 2, 3, 5, 8, 9, 100, 257]) {
      const recipients = addresses(n)
      const tree = PayLimitTree.of(recipients.map(payRecipientValue))
      expect(tree.size).toBe(n)
      for (const recipient of recipients) {
        const value = payRecipientValue(recipient)
        const proof = tree.proof(value)!
        expect(proof.length).toBeLessThanOrEqual(Math.ceil(Math.log2(n)))
        expect(verifyPayProof(value, proof, tree.root)).toBe(true)
      }
      const outsider = payRecipientValue(addresses(1)[0])
      expect(tree.proof(outsider)).toBeUndefined()
      if (n > 1) expect(verifyPayProof(outsider, tree.proof(payRecipientValue(recipients[0]))!, tree.root)).toBe(false)
    }
  })

  test('one entry is its own root and needs no proof', () => {
    const tree = PayLimitTree.of([payAssetValue(0n)])
    expect(tree.proof(payAssetValue(0n))).toEqual([])
  })

  test('give the same root in any order, with repeats dropped', () => {
    const recipients = addresses(20)
    const a = PayLimitTrees.of({ recipients, assets: [0n, 31566704n] })
    const b = PayLimitTrees.of({ recipients: [...recipients].reverse().concat(recipients[3]), assets: [31566704n, 0n, 0n] })
    expect(b.policy()).toEqual(a.policy())
  })

  test('hash like Meta, so a Meta tree of the same sorted values has the same root', () => {
    const recipients = addresses(13).map(payRecipientValue).sort(Buffer.compare)
    const meta = MerkleTree.ofSimple(recipients, SchemaPart.Address)
    expect(PayLimitTree.of(recipients).root).toEqual(meta.root)
  })

  test('build in chunks with the same result, and stop when asked', async () => {
    const recipients = addresses(20_000)
    let yields = 0
    const built = await PayLimitTrees.build({ recipients, assets: [0n] }, { chunk: 2_000, yieldTo: async () => { yields++ } })
    expect(yields).toBeGreaterThanOrEqual(10)
    expect(built.policy()).toEqual(PayLimitTrees.of({ recipients, assets: [0n] }).policy())
    const controller = new AbortController()
    controller.abort()
    await expect(PayLimitTree.build(recipients.map(payRecipientValue), { chunk: 100, signal: controller.signal })).rejects.toThrow(/stopped/)
  })

  test('make the proofs a payment carries, and refuse what the policy does not allow', () => {
    const [labs, other] = addresses(2)
    const trees = PayLimitTrees.of({ recipients: [labs, ...addresses(30)], assets: [0n, 7n, 9n] })
    const proof = trees.proof(labs, 7n)
    expect(verifyPayProof(payRecipientValue(labs), proof.recipient, trees.recipients.root)).toBe(true)
    expect(verifyPayProof(payAssetValue(7n), proof.asset, trees.assets.root)).toBe(true)
    expect(trees.allows(other, 7n)).toBe(false)
    expect(() => trees.proof(other, 7n)).toThrow(/receivers/)
    expect(() => trees.proof(labs, 8n)).toThrow(/Asset 8/)
  })
})

describe('Pay policy bodies', () => {
  test('hold the lists in the policy while they fit, and use trees past that', () => {
    // 31 receivers and 2 assets fill the list policy exactly.
    const recipients = addresses(31)
    const fits = { recipients, assets: [0n, 5n] }
    expect(payListPolicyBytes(fits)).toBe(PAY_LIST_POLICY_MAX_BYTES)
    expect(payPolicyNeedsTrees(fits)).toBe(false)
    const list = encodePayPolicy(fits)
    expect(list).toEqual(encodeListPayPolicy(fits, 'merkle'))
    expect(decodePayPolicy(list)).toMatchObject({ format: 'list', assets: [0n, 5n] })
    expect(payPolicyMatches(list, { recipients: [...recipients].reverse(), assets: [5n, 0n, 5n] })).toBe(true)

    const longer = { recipients: [...recipients, ...addresses(9)], assets: [0n, 5n] }
    expect(payPolicyNeedsTrees(longer)).toBe(true)
    const body = encodePayPolicy(longer, 'merkle', 'ipfs://bafy/pay-limits.json')
    expect(decodePayPolicy(body)).toMatchObject({ format: 'merkle', listUri: 'ipfs://bafy/pay-limits.json' })
    expect(payPolicyMatches(body, longer)).toBe(true)
    expect(payPolicyMatches(body, fits)).toBe(false)
    expect(() => encodeListPayPolicy(longer, 'merkle')).toThrow(/use merkle trees/)
  })

  test('cap a deployment that reads only lists at 8 of each', () => {
    const recipients = addresses(9)
    expect(payPolicyNeedsTrees({ recipients, assets: [0n] }, 'list')).toBe(false)
    expect(encodePayPolicy({ recipients: recipients.slice(0, 2), assets: [0n] }, 'list')).toEqual(encodeListPayPolicy({ recipients: recipients.slice(0, 2), assets: [0n] }))
    expect(() => encodePayPolicy({ recipients, assets: [0n] }, 'list')).toThrow(/1 to 8/)
    expect(() => encodeListPayPolicy({ recipients: [], assets: [0n] }, 'merkle')).toThrow(/at least one recipient/)
  })
})

describe('Published Pay lists', () => {
  test('a policy can end with where its lists are published', () => {
    const limits = { recipients: addresses(3), assets: [0n] }
    const body = PayLimitTrees.of(limits).policy('ipfs://bafyexample/pay-limits.json')
    const decoded = decodePayPolicy(body)
    expect(decoded).toMatchObject({ format: 'merkle', listUri: 'ipfs://bafyexample/pay-limits.json' })
    expect(payPolicyMatches(body, limits)).toBe(true)
    expect(() => PayLimitTrees.of(limits).policy(`ipfs://${'a'.repeat(250)}`)).toThrow(/256 bytes/)
  })

  test('the document lists both, sorted, and parses back', () => {
    const recipients = addresses(4)
    const doc = payLimitsDocument({ recipients: [...recipients, recipients[0]], assets: [7n, 0n] })
    expect(doc.assets).toEqual(['0', '7'])
    expect(doc.recipients).toHaveLength(4)
    expect(parsePayLimitsDocument(JSON.parse(JSON.stringify(doc)))).toEqual({ recipients: doc.recipients, assets: [0n, 7n] })
    expect(() => parsePayLimitsDocument({ ...doc, assets: ['-1'] })).toThrow(/asset ID/)
    expect(() => parsePayLimitsDocument({ ...doc, recipients: ['nope'] })).toThrow(/Algorand address/)
    expect(() => parsePayLimitsDocument({ recipients: [] })).toThrow(/Pay limits document/)
  })

  test('an ipfs URI is fetched through each gateway in turn', async () => {
    expect(payLimitsDocumentUrls('ipfs://bafy/pay.json', ['https://a.example/', 'https://b.example'])).toEqual([
      'https://a.example/ipfs/bafy/pay.json', 'https://b.example/ipfs/bafy/pay.json',
    ])
    expect(() => payLimitsDocumentUrls('ipfs://bafy/../x')).toThrow(/Unsupported/)
    expect(() => payLimitsDocumentUrls('http://plain.example/x')).toThrow(/Unsupported/)
    const doc = payLimitsDocument({ recipients: addresses(2), assets: [0n] })
    const seen: string[] = []
    const fetch = (async (url: string) => {
      seen.push(url)
      return url.startsWith('https://a.example') ? new Response('nope', { status: 502 }) : Response.json(doc)
    }) as typeof globalThis.fetch
    const limits = await fetchPayLimitsDocument('ipfs://bafy/pay.json', { gateways: ['https://a.example', 'https://b.example'], fetch })
    expect(limits.recipients).toEqual(doc.recipients)
    expect(seen).toHaveLength(2)
  })

  test('match the SDK-independent vector the apps check against', () => {
    const recipients = Array.from({ length: 5 }, (_, i) => new algosdk.Address(new Uint8Array(32).fill(i + 1)).toString())
    const body = PayLimitTrees.of({ recipients, assets: [0n, 31566704n, 7n] }).policy()
    expect(Buffer.from(body).toString('hex')).toBe('0141e2d6bdb54b194234fdf9d80e1104b9e6a2ab1e2df4b4c2f27a6d9aed44539a869fe93161dc0c94c5b3fae12a6714ca7664f5ea6c38d643fa753a9a58345435')
  })
})
