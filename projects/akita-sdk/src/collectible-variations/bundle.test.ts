import { describe, expect, test } from 'vitest';
import {
  BUNDLE_PROFILE,
  cidFromBytes,
  cidToBytes,
  decodeFlatImage,
  decodeRenderBundleBody,
  encodeFlatImage,
  encodeMediaRef,
  encodeRenderBundleBody,
  sha256ToSri,
  sriToSha256,
} from './codec';

// AKC0713's bundle, as the bake recorded it.
const BUNDLE = 'bafybeiakxc2jc2i6ljvxv42w553n2j2h7o5fvbsulg3awibhzzpoijx73y';
const INTEGRITY = 'sha256-Vg/KK0f/s3oRWMVAAXzEaWfpkKh23pFSifUwreLNp5U=';

describe('render bundle codecs', () => {
  test('a base32 CIDv1 round-trips through its 36 binary bytes', () => {
    const bytes = cidToBytes(BUNDLE);
    expect(bytes.length).toBe(36);
    expect([...bytes.slice(0, 4)]).toEqual([0x01, 0x70, 0x12, 0x20]); // v1, dag-pb, sha2-256, 32 bytes
    expect(cidFromBytes(bytes)).toBe(BUNDLE);
    expect(() => cidToBytes('QmYwAPJzv5CZsnA625s3Xf2nemtYgPpHdWEz79ojWnPbdG')).toThrow();
  });

  test('SRI strings round-trip', () => {
    const digest = sriToSha256(INTEGRITY);
    expect(digest.length).toBe(32);
    expect(sha256ToSri(digest)).toBe(INTEGRITY);
  });

  test('the body is CID length, CID, manifest hash and major version', () => {
    const body = encodeRenderBundleBody({ bundle: `ipfs://${BUNDLE}`, integrity: INTEGRITY });
    expect(body.length).toBe(1 + 36 + 32 + 1);
    expect(body[0]).toBe(36);
    expect(body[69]).toBe(1);
    expect(decodeRenderBundleBody(body)).toEqual({ bundle: `ipfs://${BUNDLE}`, integrity: INTEGRITY, version: 1 });
    expect(BUNDLE_PROFILE).toEqual({ card: 1, pin: 2 });
  });

  test('a flat image with a path URI, dimensions and integrity', () => {
    const ref = { uri: `ipfs://${BUNDLE}/flat.jpg`, mime: 'image/jpeg', width: 750, height: 1050, sha256: INTEGRITY };
    const flat = encodeFlatImage([ref]);
    // count, then flags, mime, URI kind, URI length, URI (75), dimensions (4), sha256 (32)
    expect(flat.length).toBe(1 + 4 + 75 + 4 + 32);
    expect([...flat.slice(0, 5)]).toEqual([1, 0b101, 2, 2, 75]);
    const [decoded] = decodeFlatImage(flat);
    expect({ ...decoded, sha256: sha256ToSri(decoded.sha256 as Uint8Array) }).toEqual(ref);
  });

  test('a bare ipfs:// CID is stored as a binary CID, and custom mimes carry their name', () => {
    const bare = encodeMediaRef({ uri: `ipfs://${BUNDLE}`, mime: 'image/png', size: 1234 });
    expect([...bare.slice(0, 4)]).toEqual([0b010, 1, 1, 36]);
    expect(bare.length).toBe(4 + 36 + 4);
    const [decoded] = decodeFlatImage(concatCount(bare));
    expect(decoded).toEqual({ uri: `ipfs://${BUNDLE}`, mime: 'image/png', size: 1234 });

    const custom = encodeMediaRef({ uri: 'https://example.com/a.jxl', mime: 'image/jxl' });
    expect(decodeFlatImage(concatCount(custom))[0]).toEqual({ uri: 'https://example.com/a.jxl', mime: 'image/jxl' });
  });

  test('flat images are 1..15 refs and at most 768 bytes', () => {
    expect(() => encodeFlatImage([])).toThrow();
    const big = { uri: `https://example.com/${'x'.repeat(200)}`, mime: 'image/png' };
    expect(() => encodeFlatImage([big, big, big, big])).toThrow(/768/);
  });
});

const concatCount = (ref: Uint8Array) => new Uint8Array([1, ...ref]);
