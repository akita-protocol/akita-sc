/**
 * Box layouts of the BadgeVault and BadgeRegistry. Mirrors
 * `akita-sc/smart_contracts/badges/constants.ts`.
 */
/** Badge flags. */
export declare const BadgePermanent = 1;
export declare const BADGE_VALUE_BYTES = 57;
/** `'b' || holder`, the prefix every badge box of `holder` shares. */
export declare const badgePrefix: (holder: string) => Uint8Array<ArrayBuffer>;
/** `'b' || holder || asset` */
export declare const badgeBoxName: (holder: string, asset: bigint) => Uint8Array<ArrayBuffer>;
/** `'i' || issuer` */
export declare const issuerBoxName: (issuer: string) => Uint8Array<ArrayBuffer>;
/** `'d' || metadata hash` */
export declare const designBoxName: (hash: Uint8Array) => Uint8Array<ArrayBuffer>;
/**
 * The ARC-3 metadata hash of a badge design: the SHA-256 of its metadata JSON, exactly as served.
 * Every NFT of the design carries it, and the registry approves designs by it.
 */
export declare const designHash: (metadataJson: string | Uint8Array) => Uint8Array<ArrayBufferLike> & Uint8Array<ArrayBuffer>;
export type Badge = {
    asset: bigint;
    holder: string;
    issuer: string;
    classId: bigint;
    permanent: boolean;
    round: bigint;
    timestamp: bigint;
};
/** Decode a badge box from its name and value. */
export declare function decodeBadge(name: Uint8Array, value: Uint8Array): Badge;
