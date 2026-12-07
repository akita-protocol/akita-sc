/**
 * Box layouts of the BadgeVault and BadgeRegistry. Mirrors
 * `akita-sc/smart_contracts/badges/constants.ts`.
 */
/** Consent modes, a bitmask a holder sets per issuer. */
export declare const ConsentRevocable = 1;
export declare const ConsentPermanent = 2;
export declare const ConsentAll = 3;
/** Badge flags. */
export declare const BadgePermanent = 1;
export declare const BadgeHidden = 2;
export declare const BADGE_VALUE_BYTES = 57;
/** `holder || issuer`: 64 bytes, no prefix, since a box name is at most 64 bytes. */
export declare const consentBoxName: (holder: string, issuer: string) => Uint8Array<ArrayBuffer>;
/** `'b' || holder`, the prefix every badge box of `holder` shares. */
export declare const badgePrefix: (holder: string) => Uint8Array<ArrayBuffer>;
/** `'b' || holder || asset` */
export declare const badgeBoxName: (holder: string, asset: bigint) => Uint8Array<ArrayBuffer>;
/** `'i' || issuer` */
export declare const issuerBoxName: (issuer: string) => Uint8Array<ArrayBuffer>;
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
export declare function decodeBadge(name: Uint8Array, value: Uint8Array): Badge;
