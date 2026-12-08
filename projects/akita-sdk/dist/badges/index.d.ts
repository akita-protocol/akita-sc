import { BaseSDK } from '../base';
import { BadgeRegistryClient, DesignInfo, IssuerInfo } from '../generated/BadgeRegistryClient';
import { BadgeVaultClient } from '../generated/BadgeVaultClient';
import { MaybeSigner, NewContractSDKParams } from '../types';
import { Badge } from './layout';
export * from './errors';
export * from './layout';
export type { DesignInfo, IssuerInfo } from '../generated/BadgeRegistryClient';
export type GrantParams = MaybeSigner & {
    /**
     * A badge NFT the sender minted: one unit, no decimals, no freeze or clawback address, and a
     * metadata hash that is one of the sender's approved designs.
     */
    asset: bigint;
    holder: string;
    classId: bigint;
    permanent?: boolean;
};
export type MintAndGrantParams = Omit<GrantParams, 'asset'> & {
    /** At most 32 bytes. */
    assetName: string;
    /** At most 8 bytes. */
    unitName: string;
    /** At most 96 bytes, such as an ARC-3 metadata URL ending in `#arc3`. */
    url: string;
    /** An approved design of the sender: see `designHash`. */
    metadataHash: Uint8Array;
};
export type HolderBadgeParams = MaybeSigner & {
    holder: string;
    asset: bigint;
};
/**
 * Badge vault: on-chain labels. Anyone grants revocable or permanent badges to anyone; only the
 * issuer can revoke a revocable one, and nobody can remove a permanent one. Every deposit is paid by the SDK in front of the call.
 */
export declare class BadgeVaultSDK extends BaseSDK<BadgeVaultClient> {
    constructor(params: NewContractSDKParams);
    grantCost(): Promise<bigint>;
    /** The badge, or undefined when `holder` has no badge `asset`. */
    getBadge(holder: string, asset: bigint): Promise<Badge | undefined>;
    /** Every badge `holder` has in the vault, read from its boxes. */
    listBadges(holder: string): Promise<Badge[]>;
    /**
     * Put a badge NFT the sender minted into the vault for `holder`: the deposit, the grant call and
     * the transfer of the unit, in one group.
     */
    grant(params: GrantParams): Promise<void>;
    /**
     * Mint a badge NFT from the sender (its manager, with no freeze or clawback), then grant it to
     * `holder`. Returns the asset ID.
     */
    mintAndGrant(params: MintAndGrantParams): Promise<bigint>;
    revoke({ sender, signer, holder, asset }: HolderBadgeParams): Promise<bigint>;
    makePermanent({ sender, signer, holder, asset }: HolderBadgeParams): Promise<void>;
}
export type SetIssuerParams = MaybeSigner & {
    name: string;
    image?: string;
    criteria?: string;
};
export type ProposeDesignParams = MaybeSigner & {
    /** The metadata hash the design's NFTs carry: see `designHash`. */
    hash: Uint8Array;
    /** Where the design's files are, for the DAO's review. At most 256 bytes. */
    uri: string;
};
/** Badge registry: issuer profiles, the DAO's listing, and the badge designs the DAO approved. */
export declare class BadgeRegistrySDK extends BaseSDK<BadgeRegistryClient> {
    constructor(params: NewContractSDKParams);
    getIssuer(issuer: string): Promise<IssuerInfo | undefined>;
    /** Create or replace the sender's profile. Any change clears the DAO's listing. */
    setIssuer({ sender, signer, name, image, criteria }: SetIssuerParams): Promise<void>;
    removeIssuer({ sender, signer }?: MaybeSigner): Promise<bigint>;
    /** The design with this metadata hash, or undefined. */
    getDesign(hash: Uint8Array): Promise<DesignInfo | undefined>;
    isApprovedDesign(issuer: string, hash: Uint8Array): Promise<boolean>;
    /** Propose a badge design for the DAO to approve. The vault only takes NFTs of approved designs. */
    proposeDesign({ sender, signer, hash, uri }: ProposeDesignParams): Promise<void>;
    /** Remove a design the sender proposed. Badges already granted stay. Returns the refund. */
    removeDesign({ sender, signer, hash }: MaybeSigner & {
        hash: Uint8Array;
    }): Promise<bigint>;
}
