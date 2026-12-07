import { BaseSDK } from '../base';
import { BadgeRegistryClient, IssuerInfo } from '../generated/BadgeRegistryClient';
import { BadgeVaultClient } from '../generated/BadgeVaultClient';
import { MaybeSigner, NewContractSDKParams } from '../types';
import { Badge } from './layout';
export * from './errors';
export * from './layout';
export type { IssuerInfo } from '../generated/BadgeRegistryClient';
export type SetConsentParams = MaybeSigner & {
    issuer: string;
    /** ConsentRevocable, ConsentPermanent or ConsentAll. */
    modes: number;
};
export type GrantParams = MaybeSigner & {
    holder: string;
    classId: bigint;
    permanent?: boolean;
    /** At most 32 bytes. */
    assetName: string | Uint8Array;
    /** At most 8 bytes. */
    unitName: string | Uint8Array;
    /** At most 96 bytes, such as an ARC-3 metadata URL ending in `#arc3`. */
    url: string | Uint8Array;
    /** 32 bytes; omit for none. */
    metadataHash?: Uint8Array;
};
export type HolderBadgeParams = MaybeSigner & {
    holder: string;
    asset: bigint;
};
export type OwnBadgeParams = MaybeSigner & {
    asset: bigint;
};
/**
 * Badge vault: holders consent to issuers, issuers grant revocable or permanent badges, holders hide
 * them or discard revocable ones. Every deposit is paid by the SDK in front of the call.
 */
export declare class BadgeVaultSDK extends BaseSDK<BadgeVaultClient> {
    constructor(params: NewContractSDKParams);
    grantCost(): Promise<bigint>;
    consentCost(holder: string, issuer: string): Promise<bigint>;
    /** The modes `holder` allows `issuer`; 0 when there is no consent. */
    getConsent(holder: string, issuer: string): Promise<number>;
    /** The badge, or undefined when `holder` has no badge `asset`. */
    getBadge(holder: string, asset: bigint): Promise<Badge | undefined>;
    /** Every badge `holder` has in the vault, read from its boxes. */
    listBadges(holder: string): Promise<Badge[]>;
    /** Create or change the sender's consent for `issuer`. */
    setConsent({ sender, signer, issuer, modes }: SetConsentParams): Promise<void>;
    withdrawConsent({ sender, signer, issuer }: MaybeSigner & {
        issuer: string;
    }): Promise<bigint>;
    /** Grant a badge to `holder`. Returns its asset ID. */
    grant(params: GrantParams): Promise<bigint>;
    revoke({ sender, signer, holder, asset }: HolderBadgeParams): Promise<bigint>;
    makePermanent({ sender, signer, holder, asset }: HolderBadgeParams): Promise<void>;
    discard({ sender, signer, asset }: OwnBadgeParams): Promise<bigint>;
    setHidden({ sender, signer, asset, hidden }: OwnBadgeParams & {
        hidden: boolean;
    }): Promise<void>;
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
