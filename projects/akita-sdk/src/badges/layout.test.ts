import algosdk from 'algosdk';
import { describe, expect, test } from 'vitest';
import { badgeBoxName, BadgeHidden, BadgePermanent, consentBoxName, decodeBadge, issuerBoxName } from './layout';

const a = algosdk.generateAccount().addr.toString();
const b = algosdk.generateAccount().addr.toString();

describe('badge box layout', () => {
  test('box names', () => {
    expect(consentBoxName(a, b)).toHaveLength(64);
    expect(issuerBoxName(a)).toHaveLength(33);
    const name = badgeBoxName(a, 1234n);
    expect(name).toHaveLength(41);
    expect(name[0]).toBe('b'.charCodeAt(0));
  });

  test('decodes a badge value', () => {
    const value = new Uint8Array(57);
    value.set(algosdk.decodeAddress(b).publicKey, 0);
    const view = new DataView(value.buffer);
    view.setBigUint64(32, 7n);
    value[40] = BadgePermanent | BadgeHidden;
    view.setBigUint64(41, 99n);
    view.setBigUint64(49, 1_700_000_000n);
    expect(decodeBadge(badgeBoxName(a, 1234n), value)).toEqual({
      asset: 1234n,
      holder: a,
      issuer: b,
      classId: 7n,
      permanent: true,
      hidden: true,
      round: 99n,
      timestamp: 1_700_000_000n,
    });
  });

  test('rejects other boxes', () => {
    expect(() => decodeBadge(consentBoxName(a, b), new Uint8Array(1))).toThrow();
  });
});
