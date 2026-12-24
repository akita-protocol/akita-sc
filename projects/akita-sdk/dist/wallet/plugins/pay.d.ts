import { BaseSDK } from "../../base";
import { PayPluginArgs, PayPluginClient } from "../../generated/PayPluginClient";
import { NewContractSDKParams, MaybeSigner } from "../../types";
import { PluginSDKReturn } from "../../types";
import { Address } from "algosdk";
type CreatePaymentParams = {
    receiver: Address | string;
    amount: bigint | number;
    asset: bigint | number;
};
type ContractArgs = PayPluginArgs["obj"];
type PayArgs = (Omit<ContractArgs['pay(uint64,bool,(address,uint64,uint64)[])void'], 'wallet' | 'rekeyBack' | 'payments'> & MaybeSigner & {
    rekeyBack?: boolean;
    payments: CreatePaymentParams[];
    /**
     * The trees of the grant's merkle policy. With them each payment carries its proofs
     * (`payWithProofs`); without them the call is `pay`, which a limited grant accepts only when
     * each tree holds one entry.
     */
    limits?: PayLimitTrees;
});
export declare class PayPluginSDK extends BaseSDK<PayPluginClient> {
    constructor(params: NewContractSDKParams);
    /**
     * The policy Meta holds for this plugin's grant `(caller, escrow)` on `wallet`: its revision, the
     * install epoch it was written for, and its body. Read from the Meta this deployment was created
     * with (its `registry`).
     */
    readPolicy(args: {
        wallet: bigint;
        caller: string;
        escrow?: string;
    }): Promise<{
        exists: false;
        revision: bigint;
        start: bigint;
        body: Uint8Array<ArrayBuffer>;
    } | {
        exists: true;
        revision: bigint;
        start: bigint;
        body: Uint8Array<ArrayBufferLike>;
    }>;
    /**
     * The trees a payment through grant `(caller, escrow)` needs proofs from, or undefined when it
     * needs none: no policy, or the earlier list format. A merkle policy names the document its
     * lists were published to; it is fetched (an ipfs:// URI through `gateways`) and must rebuild the
     * policy's roots. Cache the result per policy revision: callers on a hot path shouldn't refetch.
     */
    resolveLimits(args: {
        wallet: bigint;
        caller: string;
        escrow?: string;
        /** Gateways tried in order for an ipfs:// list URI. */
        gateways?: readonly string[];
        fetch?: typeof globalThis.fetch;
    }): Promise<PayLimitTrees | undefined>;
    pay(): PluginSDKReturn;
    pay(args: PayArgs): PluginSDKReturn;
}
/**
 * Which policy bodies a PayPlugin deployment reads. `merkle`: a list held in the policy while it fits
 * (PAY_LIST_POLICY_MAX_BYTES, about 30 receivers), or the roots of a receivers tree and an assets
 * tree, any size, with a proof per payment. `list`: an earlier deployment, up to 8 receivers and 8
 * assets listed in the policy itself. Read it with `readPayPolicyFormat`.
 */
export type PayPolicyFormat = "merkle" | "list";
/** First byte of a merkle policy body. */
export declare const PAY_POLICY_FORMAT_MERKLE = 1;
/**
 * Which policy format the PayPlugin at `appId` reads: deployments that set the `policy_format` global
 * read merkle roots, earlier ones read lists.
 */
export declare function readPayPolicyFormat(algorand: {
    app: {
        getGlobalState(appId: bigint): Promise<Record<string, unknown>>;
    };
}, appId: bigint): Promise<PayPolicyFormat>;
/** Who a delegated Pay grant may pay, and in which assets (0 is ALGO). */
export type PayLimits = {
    recipients: (string | Address)[];
    assets: (bigint | number)[];
};
/** A leaf as PayPlugin computes it: sha256(sha256(value)). */
export declare function payLeaf(value: Uint8Array): Uint8Array;
/** A receiver's value in a receivers tree: its 32 address bytes. */
export declare function payRecipientValue(address: string | Address): Uint8Array;
/** An asset's value in an assets tree: its ID as 8 big-endian bytes. */
export declare function payAssetValue(asset: bigint | number): Uint8Array;
/** What `PayLimitTree.build` yields between, so a long list doesn't block the thread building it. */
export type PayTreeBuildOptions = {
    /** Leaves hashed between yields. Default 2,000. */
    chunk?: number;
    /** Called between chunks; return a promise to wait on it. Default: a zero timeout. */
    yieldTo?: () => Promise<void>;
    /** Stops the build with an AbortError. */
    signal?: AbortSignal;
};
/**
 * A merkle tree of byte values hashed the way PayPlugin and Meta hash theirs. The values are sorted
 * and deduplicated first, so the same set gives the same root in any order. Laid out like Meta's
 * MerkleTree: a complete binary tree in an array, leaves last. One value is its own root, and its
 * proof is empty.
 */
export declare class PayLimitTree {
    private readonly nodes;
    private readonly leafAt;
    readonly size: number;
    private constructor();
    private static sorted;
    private static assemble;
    /** Builds the tree at once. */
    static of(values: Uint8Array[]): PayLimitTree;
    /** Builds the tree a chunk at a time, yielding between chunks. */
    static build(values: Uint8Array[], options?: PayTreeBuildOptions): Promise<PayLimitTree>;
    get root(): Uint8Array;
    has(value: Uint8Array): boolean;
    /** The proof that `value` is in the tree, or undefined when it isn't. */
    proof(value: Uint8Array): Uint8Array[] | undefined;
}
/** True when `value`'s leaf climbs `proof` to `root`, as PayPlugin checks it. */
export declare function verifyPayProof(value: Uint8Array, proof: Uint8Array[], root: Uint8Array): boolean;
/** One payment's proofs: its receiver in the receivers tree, its asset in the assets tree. */
export type PayProof = {
    recipient: Uint8Array[];
    asset: Uint8Array[];
};
/**
 * The two trees of a merkle Pay policy. Keep the limits they were built from (or the trees): a
 * caller needs them to make the proof each payment carries.
 */
export declare class PayLimitTrees {
    readonly recipients: PayLimitTree;
    readonly assets: PayLimitTree;
    private constructor();
    static of(limits: PayLimits): PayLimitTrees;
    /** Builds both trees a chunk at a time, for lists long enough to notice. */
    static build(limits: PayLimits, options?: PayTreeBuildOptions): Promise<PayLimitTrees>;
    /**
     * The policy body for `MetaPluginSDK.configurePolicy`. `listUri` says where the lists are
     * published (see `payLimitsDocument`), so any caller can make proofs.
     */
    policy(listUri?: string): Uint8Array;
    allows(receiver: string | Address, asset: bigint | number): boolean;
    /** The proofs for one payment; throws when the policy doesn't allow it. */
    proof(receiver: string | Address, asset: bigint | number): PayProof;
}
/** The most bytes of list URI a merkle policy may end with. */
export declare const PAY_POLICY_MAX_LIST_URI_BYTES = 256;
/**
 * A merkle policy body: the format byte, the receivers root, the assets root, then optionally the
 * URI of the published lists (up to 256 bytes; PayPlugin doesn't read it).
 */
export declare function encodeMerklePayPolicy(roots: {
    recipients: Uint8Array;
    assets: Uint8Array;
}, listUri?: string): Uint8Array;
/** The document a merkle policy's list URI points at: the lists its roots were built from. */
export type PayLimitsDocument = {
    type: "akita.pay-limits";
    version: 1;
    recipients: string[];
    /** Asset IDs as decimal strings (0 is ALGO). */
    assets: string[];
};
/** The document to publish for `limits`, sorted and without repeats. */
export declare function payLimitsDocument(limits: PayLimits): PayLimitsDocument;
/** The limits in a published document; throws when it isn't one. */
export declare function parsePayLimitsDocument(value: unknown): {
    recipients: string[];
    assets: bigint[];
};
/** IPFS gateways tried in order for an ipfs:// list URI. */
export declare const PAY_LIMITS_IPFS_GATEWAYS: readonly ["https://ipfs.akita.community", "https://gateway.pinata.cloud"];
/** The HTTPS URLs to fetch `uri` from: an ipfs:// URI through each gateway, an https:// URI as is. */
export declare function payLimitsDocumentUrls(uri: string, gateways?: readonly string[]): string[];
/** Fetches and parses the document at a policy's list URI, trying each gateway in turn. */
export declare function fetchPayLimitsDocument(uri: string, options?: {
    gateways?: readonly string[];
    fetch?: typeof globalThis.fetch;
}): Promise<{
    recipients: string[];
    assets: bigint[];
}>;
/**
 * The most bytes a list policy may hold on a deployment that reads merkle policies too: Meta's inline
 * read (1024) less the policy's 8-byte header. A list costs 8 bytes plus 32 per receiver and 8 per
 * asset, so about 30 receivers.
 */
export declare const PAY_LIST_POLICY_MAX_BYTES = 1016;
/** The bytes the list policy for `limits` takes. */
export declare function payListPolicyBytes(limits: PayLimits): number;
/**
 * Whether `limits` need merkle trees on a PayPlugin deployment of `format`: only when the lists are too
 * long to hold in the policy itself. Trees mean publishing the lists (`payLimitsDocument`) and paying
 * with proofs; a list needs neither.
 */
export declare function payPolicyNeedsTrees(limits: PayLimits, format?: PayPolicyFormat): boolean;
/**
 * Encode a PayPlugin policy body for `MetaPluginSDK.configurePolicy`, in a format the plugin reads
 * (see `readPayPolicyFormat`): the lists themselves while they fit, otherwise (on a `merkle`
 * deployment) the roots of their trees. A `list` deployment takes 1 to 8 of each. Pass the published
 * lists' URI as `listUri` when trees are used (see `payPolicyNeedsTrees`).
 */
export declare function encodePayPolicy(limits: PayLimits, format?: PayPolicyFormat, listUri?: string): Uint8Array;
/** A decoded policy body: merkle roots, or an earlier deployment's lists. */
export type DecodedPayPolicy = {
    format: "merkle";
    recipientsRoot: Uint8Array;
    assetsRoot: Uint8Array;
    listUri?: string;
} | {
    format: "list";
    recipients: string[];
    assets: bigint[];
};
export declare function decodePayPolicy(body: Uint8Array): DecodedPayPolicy;
/** True when `body` limits a grant to exactly `limits`, in either format. */
export declare function payPolicyMatches(body: Uint8Array, limits: PayLimits): boolean;
/**
 * A list policy: both lists sorted, without repeats, at least one entry each. A `merkle` deployment
 * takes up to PAY_LIST_POLICY_MAX_BYTES; an earlier `list` one (no `policy_format`), 8 of each.
 */
export declare function encodeListPayPolicy(policy: PayLimits, format?: PayPolicyFormat): Uint8Array;
export declare function decodeListPayPolicy(body: Uint8Array): {
    recipients: string[];
    assets: bigint[];
};
export {};
