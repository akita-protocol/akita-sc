import { BaseSDK } from '../base';
import { BadgeRegistryClient, IssuerInfo } from '../generated/BadgeRegistryClient';
import { BadgeVaultClient } from '../generated/BadgeVaultClient';
import { MaybeSigner, NewContractSDKParams } from '../types';
import { Badge } from './layout';
export * from './errors';
export * from './layout';
export type { IssuerInfo } from '../generated/BadgeRegistryClient';
export type GrantParams = MaybeSigner & {
    /** An asset the sender created, with no clawback address. One unit of it becomes the badge. */
    asset: bigint;
    holder: string;
    classId: bigint;
    permanent?: boolean;
};
export type MintAndGrantParams = Omit<GrantParams, 'asset'> & {
    /** Units to mint, default 1. One goes to `holder`; grant the rest later with `grant`. */
    total?: bigint;
    /** At most 32 bytes. */
    assetName: string;
    /** At most 8 bytes. */
    unitName: string;
    /** At most 96 bytes, such as an ARC-3 metadata URL ending in `#arc3`. */
    url: string;
    /** 32 bytes, such as the ARC-3 metadata hash; omit for none. */
    metadataHash?: Uint8Array;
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
    /** The deposit a grant of `asset` takes; more for the asset's first badge in the vault. */
    grantCost(asset: bigint): Promise<bigint>;
    /** The badge, or undefined when `holder` has no badge `asset`. */
    getBadge(holder: string, asset: bigint): Promise<Badge | undefined>;
    /** Every badge `holder` has in the vault, read from its boxes. */
    listBadges(holder: string): Promise<Badge[]>;
    /**
     * Put one unit of an asset the sender created into the vault for `holder`: the deposit, the grant
     * call and the transfer of the unit, in one group.
     */
    grant(params: GrantParams): Promise<void>;
    /**
     * Mint a badge asset from the sender (its manager, with no freeze or clawback), then grant one
     * unit to `holder`. Returns the asset ID.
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
/** Badge registry: issuer profiles and the DAO's listing. */
export declare class BadgeRegistrySDK extends BaseSDK<BadgeRegistryClient> {
    constructor(params: NewContractSDKParams);
    getIssuer(issuer: string): Promise<IssuerInfo | undefined>;
    /** Create or replace the sender's profile. Any change clears the DAO's listing. */
    setIssuer({ sender, signer, name, image, criteria }: SetIssuerParams): Promise<void>;
    removeIssuer({ sender, signer }?: MaybeSigner): Promise<bigint>;
}
