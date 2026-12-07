import algosdk from 'algosdk';

/**
 * Box layouts of the BadgeVault and BadgeRegistry. Mirrors
 * `akita-sc/smart_contracts/badges/constants.ts`.
 */

/** Consent modes, a bitmask a holder sets per issuer. */
export const ConsentRevocable = 1;
export const ConsentPermanent = 2;
export const ConsentAll = 3;

/** Badge flags. */
export const BadgePermanent = 1;
export const BadgeHidden = 2;

export const BADGE_VALUE_BYTES = 57;

const enc = (s: string) => new TextEncoder().encode(s);
const be64 = (n: bigint) => {
  const out = new Uint8Array(8);
  new DataView(out.buffer).setBigUint64(0, n);
  return out;
};
const concat = (...parts: Uint8Array[]) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
};
const pk = (address: string) => algosdk.decodeAddress(address).publicKey;

/** `holder || issuer`: 64 bytes, no prefix, since a box name is at most 64 bytes. */
export const consentBoxName = (holder: string, issuer: string) => concat(pk(holder), pk(issuer));
/** `'b' || holder`, the prefix every badge box of `holder` shares. */
export const badgePrefix = (holder: string) => concat(enc('b'), pk(holder));
/** `'b' || holder || asset` */
export const badgeBoxName = (holder: string, asset: bigint) => concat(badgePrefix(holder), be64(asset));
/** `'i' || issuer` */
export const issuerBoxName = (issuer: string) => concat(enc('i'), pk(issuer));

export type Badge = {
  asset: bigint;
  holder: string;
  issuer: string;
  classId: bigint;
  permanent: boolean;
  hidden: boolean;
  round: bigint;
  timestamp: bigint;
};

/** Decode a badge box from its name and value. */
export function decodeBadge(name: Uint8Array, value: Uint8Array): Badge {
  if (name.length !== 41 || name[0] !== 0x62 || value.length !== BADGE_VALUE_BYTES) {
    throw new Error('Not a badge box');
  }
  const names = new DataView(name.buffer, name.byteOffset, name.byteLength);
  const values = new DataView(value.buffer, value.byteOffset, value.byteLength);
  const flags = value[40];
  return {
    asset: names.getBigUint64(33),
    holder: algosdk.encodeAddress(name.slice(1, 33)),
    issuer: algosdk.encodeAddress(value.slice(0, 32)),
    classId: values.getBigUint64(32),
    permanent: (flags & BadgePermanent) !== 0,
    hidden: (flags & BadgeHidden) !== 0,
    round: values.getBigUint64(41),
    timestamp: values.getBigUint64(49),
  };
}
