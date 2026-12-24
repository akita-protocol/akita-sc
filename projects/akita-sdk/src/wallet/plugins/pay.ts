type ReadableAddress = string | import('algosdk').Address;
import { BaseSDK } from "../../base";
import { PayPluginArgs, PayPluginClient, PayPluginFactory } from "../../generated/PayPluginClient";
import { NewContractSDKParams, MaybeSigner } from "../../types";
import { PluginHookParams, PluginSDKReturn } from "../../types";
import { ABIType, Address, isValidAddress } from "algosdk";
import { sha256 } from "@noble/hashes/sha2.js";
import { microAlgo } from "@algorandfoundation/algokit-utils";
import { getTxns } from "../utils";
import { MetaSDK } from "../../meta";
import { decodeGrantPolicy, grantPolicyKey, walletControlledAddress } from "./meta";

type CreatePaymentParams = {
  receiver: Address | string,
  amount: bigint | number,
  asset: bigint | number,
}

type ContractArgs = PayPluginArgs["obj"];

type PayArgs = (
  Omit<ContractArgs['pay(uint64,bool,(address,uint64,uint64)[])void'], 'wallet' | 'rekeyBack' | 'payments'>
  & MaybeSigner
  & {
    rekeyBack?: boolean
    payments: CreatePaymentParams[]
    /**
     * The trees of the grant's merkle policy. With them each payment carries its proofs
     * (`payWithProofs`); without them the call is `pay`, which a limited grant accepts only when
     * each tree holds one entry.
     */
    limits?: PayLimitTrees
  }
);

export class PayPluginSDK extends BaseSDK<PayPluginClient> {

  constructor(params: NewContractSDKParams) {
    super({ factory: PayPluginFactory, ...params });
  }

  /**
   * The policy Meta holds for this plugin's grant `(caller, escrow)` on `wallet`: its revision, the
   * install epoch it was written for, and its body. Read from the Meta this deployment was created
   * with (its `registry`).
   */
  async readPolicy(args: { wallet: bigint; caller: string; escrow?: string }) {
    const registry = await this.client.state.global.registry();
    if (!registry) throw new Error("This PayPlugin has no policy registry.");
    const owner = await walletControlledAddress(this.algorand, args.wallet);
    const meta = new MetaSDK({ algorand: this.algorand, readerAccount: this.getReaderSendParams({}).sender?.toString(), factoryParams: { appId: registry } });
    const record = await meta.readRecord(owner, grantPolicyKey(this.appId, args.caller, args.escrow ?? ""));
    if (!record.exists) return { exists: false as const, revision: 0n, start: 0n, body: new Uint8Array() };
    const { start, body } = decodeGrantPolicy(record.data);
    return { exists: true as const, revision: record.revision, start, body };
  }

  /**
   * The trees a payment through grant `(caller, escrow)` needs proofs from, or undefined when it
   * needs none: no policy, or the earlier list format. A merkle policy names the document its
   * lists were published to; it is fetched (an ipfs:// URI through `gateways`) and must rebuild the
   * policy's roots. Cache the result per policy revision: callers on a hot path shouldn't refetch.
   */
  async resolveLimits(args: {
    wallet: bigint;
    caller: string;
    escrow?: string;
    /** Gateways tried in order for an ipfs:// list URI. */
    gateways?: readonly string[];
    fetch?: typeof globalThis.fetch;
  }): Promise<PayLimitTrees | undefined> {
    const policy = await this.readPolicy(args);
    if (!policy.exists) return undefined;
    const decoded = decodePayPolicy(policy.body);
    if (decoded.format === "list") return undefined;
    if (!decoded.listUri) throw new Error("This grant's Pay policy doesn't say where its lists are published, so no proofs can be made for it.");
    const document = await fetchPayLimitsDocument(decoded.listUri, { gateways: args.gateways, fetch: args.fetch });
    const trees = await PayLimitTrees.build(document);
    if (!sameBytes(trees.recipients.root, decoded.recipientsRoot) || !sameBytes(trees.assets.root, decoded.assetsRoot)) {
      throw new Error(`The lists at ${decoded.listUri} don't match this grant's Pay policy.`);
    }
    return trees;
  }

  pay(): PluginSDKReturn;
  pay(args: PayArgs): PluginSDKReturn;
  pay(args?: PayArgs): PluginSDKReturn {
    const methodName = args?.limits ? 'payWithProofs' : 'pay';
    if (args === undefined) {
      // Called without arguments - the selectors for method restrictions: `pay`, and
      // `payWithProofs`, which a grant with a merkle policy of more than one entry pays through.
      return (spendingAddress?: ReadableAddress) => ({
        appId: this.client.appId,
        selectors: [
          this.client.appClient.getABIMethod('pay').getSelector(),
          this.client.appClient.getABIMethod('payWithProofs').getSelector(),
        ],
        getTxns
      });
    }

    const { sender, signer, payments } = args;

    const sendParams = this.getRequiredSendParams({ sender, signer });

    return (spendingAddress?: ReadableAddress) => ({
      appId: this.client.appId,
      selectors: [this.client.appClient.getABIMethod(methodName).getSelector()],
      getTxns: async ({ wallet }: PluginHookParams) => {

        const rekeyBack = args.rekeyBack ?? true;

        const paymentsTuple = payments.map(payment => [
          payment.receiver.toString(),
          payment.asset,
          payment.amount,
        ]) as [string, bigint | number, bigint | number][];

        const limits = args.limits
        const params = limits
          ? await this.client.params.payWithProofs({
            ...sendParams,
            args: {
              wallet,
              payments: paymentsTuple,
              rekeyBack,
              proofs: payments.map((payment) => {
                const proof = limits.proof(payment.receiver, payment.asset)
                return [proof.recipient, proof.asset] as [Uint8Array[], Uint8Array[]]
              }),
            },
          })
          : await this.client.params.pay({
            ...sendParams,
            args: { wallet, payments: paymentsTuple, rekeyBack },
          })

        return [{
          type: 'methodCall',
          ...params
        }]
      }
    });
  }
}

// POLICIES -------------------------------------------------------------------------------------

/**
 * Which policy bodies a PayPlugin deployment reads. `merkle`: a list held in the policy while it fits
 * (PAY_LIST_POLICY_MAX_BYTES, about 30 receivers), or the roots of a receivers tree and an assets
 * tree, any size, with a proof per payment. `list`: an earlier deployment, up to 8 receivers and 8
 * assets listed in the policy itself. Read it with `readPayPolicyFormat`.
 */
export type PayPolicyFormat = "merkle" | "list";

/** First byte of a merkle policy body. */
export const PAY_POLICY_FORMAT_MERKLE = 1;

/**
 * Which policy format the PayPlugin at `appId` reads: deployments that set the `policy_format` global
 * read merkle roots, earlier ones read lists.
 */
export async function readPayPolicyFormat(
  algorand: { app: { getGlobalState(appId: bigint): Promise<Record<string, unknown>> } },
  appId: bigint,
): Promise<PayPolicyFormat> {
  const state = await algorand.app.getGlobalState(appId);
  const entry = state.policy_format as { value?: unknown } | undefined;
  return entry && typeof entry.value === "bigint" && entry.value === BigInt(PAY_POLICY_FORMAT_MERKLE) ? "merkle" : "list";
}

/** Who a delegated Pay grant may pay, and in which assets (0 is ALGO). */
export type PayLimits = { recipients: (string | Address)[]; assets: (bigint | number)[] };

function compareBytes(a: Uint8Array, b: Uint8Array): number {
  const length = Math.min(a.length, b.length);
  for (let i = 0; i < length; i++) if (a[i] !== b[i]) return a[i] - b[i];
  return a.length - b.length;
}

function concatBytes(a: Uint8Array, b: Uint8Array): Uint8Array {
  const out = new Uint8Array(a.length + b.length);
  out.set(a, 0);
  out.set(b, a.length);
  return out;
}

function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  return a.length === b.length && compareBytes(a, b) === 0;
}

function toHex(bytes: Uint8Array): string {
  let out = "";
  for (const byte of bytes) out += byte.toString(16).padStart(2, "0");
  return out;
}

/** Meta's pair hash: sha256 of the two children, smaller first. */
function hashPair(a: Uint8Array, b: Uint8Array): Uint8Array {
  return compareBytes(a, b) > 0 ? sha256(concatBytes(b, a)) : sha256(concatBytes(a, b));
}

/** A leaf as PayPlugin computes it: sha256(sha256(value)). */
export function payLeaf(value: Uint8Array): Uint8Array {
  return sha256(sha256(value));
}

/** A receiver's value in a receivers tree: its 32 address bytes. */
export function payRecipientValue(address: string | Address): Uint8Array {
  return (typeof address === "string" ? Address.fromString(address) : address).publicKey;
}

/** An asset's value in an assets tree: its ID as 8 big-endian bytes. */
export function payAssetValue(asset: bigint | number): Uint8Array {
  const id = BigInt(asset);
  if (id < 0n || id >= 1n << 64n) throw new Error(`Asset ${id} is not a uint64`);
  const out = new Uint8Array(8);
  new DataView(out.buffer).setBigUint64(0, id, false);
  return out;
}

/** What `PayLimitTree.build` yields between, so a long list doesn't block the thread building it. */
export type PayTreeBuildOptions = {
  /** Leaves hashed between yields. Default 2,000. */
  chunk?: number;
  /** Called between chunks; return a promise to wait on it. Default: a zero timeout. */
  yieldTo?: () => Promise<void>;
  /** Stops the build with an AbortError. */
  signal?: AbortSignal;
};

const defaultYield = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

/**
 * A merkle tree of byte values hashed the way PayPlugin and Meta hash theirs. The values are sorted
 * and deduplicated first, so the same set gives the same root in any order. Laid out like Meta's
 * MerkleTree: a complete binary tree in an array, leaves last. One value is its own root, and its
 * proof is empty.
 */
export class PayLimitTree {
  private constructor(
    private readonly nodes: Uint8Array[],
    private readonly leafAt: Map<string, number>,
    readonly size: number,
  ) {}

  private static sorted(values: Uint8Array[]): Uint8Array[] {
    const unique = new Map<string, Uint8Array>();
    for (const value of values) unique.set(toHex(value), value);
    return [...unique.values()].sort(compareBytes);
  }

  private static assemble(sorted: Uint8Array[], leaves: Uint8Array[]): PayLimitTree {
    const n = leaves.length;
    const nodes: Uint8Array[] = new Array(2 * n - 1);
    const leafAt = new Map<string, number>();
    for (let i = 0; i < n; i++) {
      nodes[n - 1 + i] = leaves[i];
      leafAt.set(toHex(sorted[i]), n - 1 + i);
    }
    for (let i = n - 2; i >= 0; i--) nodes[i] = hashPair(nodes[2 * i + 1], nodes[2 * i + 2]);
    return new PayLimitTree(nodes, leafAt, n);
  }

  /** Builds the tree at once. */
  static of(values: Uint8Array[]): PayLimitTree {
    const sorted = PayLimitTree.sorted(values);
    if (sorted.length === 0) throw new Error("A pay limit tree needs at least one value");
    return PayLimitTree.assemble(sorted, sorted.map(payLeaf));
  }

  /** Builds the tree a chunk at a time, yielding between chunks. */
  static async build(values: Uint8Array[], options: PayTreeBuildOptions = {}): Promise<PayLimitTree> {
    const chunk = Math.max(1, options.chunk ?? 2_000);
    const yieldTo = options.yieldTo ?? defaultYield;
    const check = () => {
      if (options.signal?.aborted) throw Object.assign(new Error("The pay limit tree build was stopped"), { name: "AbortError" });
    };
    const sorted = PayLimitTree.sorted(values);
    if (sorted.length === 0) throw new Error("A pay limit tree needs at least one value");
    const leaves: Uint8Array[] = new Array(sorted.length);
    for (let i = 0; i < sorted.length; i++) {
      leaves[i] = payLeaf(sorted[i]);
      if ((i + 1) % chunk === 0) {
        await yieldTo();
        check();
      }
    }
    check();
    return PayLimitTree.assemble(sorted, leaves);
  }

  get root(): Uint8Array {
    return this.nodes[0];
  }

  has(value: Uint8Array): boolean {
    return this.leafAt.has(toHex(value));
  }

  /** The proof that `value` is in the tree, or undefined when it isn't. */
  proof(value: Uint8Array): Uint8Array[] | undefined {
    let index = this.leafAt.get(toHex(value));
    if (index === undefined) return undefined;
    const proof: Uint8Array[] = [];
    while (index > 0) {
      proof.push(this.nodes[index % 2 === 0 ? index - 1 : index + 1]);
      index = Math.floor((index - 1) / 2);
    }
    return proof;
  }
}

/** True when `value`'s leaf climbs `proof` to `root`, as PayPlugin checks it. */
export function verifyPayProof(value: Uint8Array, proof: Uint8Array[], root: Uint8Array): boolean {
  let hash = payLeaf(value);
  for (const sibling of proof) hash = hashPair(sibling, hash);
  return sameBytes(hash, root);
}

/** One payment's proofs: its receiver in the receivers tree, its asset in the assets tree. */
export type PayProof = { recipient: Uint8Array[]; asset: Uint8Array[] };

/**
 * The two trees of a merkle Pay policy. Keep the limits they were built from (or the trees): a
 * caller needs them to make the proof each payment carries.
 */
export class PayLimitTrees {
  private constructor(readonly recipients: PayLimitTree, readonly assets: PayLimitTree) {}

  static of(limits: PayLimits): PayLimitTrees {
    return new PayLimitTrees(
      PayLimitTree.of(limits.recipients.map(payRecipientValue)),
      PayLimitTree.of(limits.assets.map(payAssetValue)),
    );
  }

  /** Builds both trees a chunk at a time, for lists long enough to notice. */
  static async build(limits: PayLimits, options?: PayTreeBuildOptions): Promise<PayLimitTrees> {
    const recipients = await PayLimitTree.build(limits.recipients.map(payRecipientValue), options);
    const assets = await PayLimitTree.build(limits.assets.map(payAssetValue), options);
    return new PayLimitTrees(recipients, assets);
  }

  /**
   * The policy body for `MetaPluginSDK.configurePolicy`. `listUri` says where the lists are
   * published (see `payLimitsDocument`), so any caller can make proofs.
   */
  policy(listUri?: string): Uint8Array {
    return encodeMerklePayPolicy({ recipients: this.recipients.root, assets: this.assets.root }, listUri);
  }

  allows(receiver: string | Address, asset: bigint | number): boolean {
    return this.recipients.has(payRecipientValue(receiver)) && this.assets.has(payAssetValue(asset));
  }

  /** The proofs for one payment; throws when the policy doesn't allow it. */
  proof(receiver: string | Address, asset: bigint | number): PayProof {
    const recipient = this.recipients.proof(payRecipientValue(receiver));
    if (!recipient) throw new Error(`${receiver.toString()} is not one of the receivers this policy allows`);
    const assetProof = this.assets.proof(payAssetValue(asset));
    if (!assetProof) throw new Error(`Asset ${asset} is not one of the assets this policy allows`);
    return { recipient, asset: assetProof };
  }
}

/** The most bytes of list URI a merkle policy may end with. */
export const PAY_POLICY_MAX_LIST_URI_BYTES = 256;

/**
 * A merkle policy body: the format byte, the receivers root, the assets root, then optionally the
 * URI of the published lists (up to 256 bytes; PayPlugin doesn't read it).
 */
export function encodeMerklePayPolicy(roots: { recipients: Uint8Array; assets: Uint8Array }, listUri?: string): Uint8Array {
  if (roots.recipients.length !== 32 || roots.assets.length !== 32) throw new Error("Pay policy roots are 32 bytes");
  const uri = new TextEncoder().encode(listUri ?? "");
  if (uri.length > PAY_POLICY_MAX_LIST_URI_BYTES) throw new Error(`A Pay policy's list URI is at most ${PAY_POLICY_MAX_LIST_URI_BYTES} bytes`);
  const body = new Uint8Array(65 + uri.length);
  body[0] = PAY_POLICY_FORMAT_MERKLE;
  body.set(roots.recipients, 1);
  body.set(roots.assets, 33);
  body.set(uri, 65);
  return body;
}

/** The document a merkle policy's list URI points at: the lists its roots were built from. */
export type PayLimitsDocument = {
  type: "akita.pay-limits";
  version: 1;
  recipients: string[];
  /** Asset IDs as decimal strings (0 is ALGO). */
  assets: string[];
};

/** The document to publish for `limits`, sorted and without repeats. */
export function payLimitsDocument(limits: PayLimits): PayLimitsDocument {
  const recipients = [...new Set(limits.recipients.map((r) => r.toString()))]
    .map((r) => Address.fromString(r))
    .sort((a, b) => compareBytes(a.publicKey, b.publicKey))
    .map((a) => a.toString());
  const assets = [...new Set(limits.assets.map((a) => BigInt(a)))].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  return { type: "akita.pay-limits", version: 1, recipients, assets: assets.map(String) };
}

/** The limits in a published document; throws when it isn't one. */
export function parsePayLimitsDocument(value: unknown): { recipients: string[]; assets: bigint[] } {
  const doc = value as Partial<PayLimitsDocument> | null;
  if (!doc || doc.type !== "akita.pay-limits" || doc.version !== 1 || !Array.isArray(doc.recipients) || !Array.isArray(doc.assets)) {
    throw new Error("This isn't a Pay limits document.");
  }
  const recipients = doc.recipients.map((r) => {
    if (typeof r !== "string" || !isValidAddress(r)) throw new Error(`${String(r)} isn't an Algorand address.`);
    return r;
  });
  const assets = doc.assets.map((a) => {
    if (typeof a !== "string" || !/^(0|[1-9][0-9]{0,19})$/.test(a) || BigInt(a) >= 1n << 64n) throw new Error(`${String(a)} isn't an asset ID.`);
    return BigInt(a);
  });
  return { recipients, assets };
}

/** IPFS gateways tried in order for an ipfs:// list URI. */
export const PAY_LIMITS_IPFS_GATEWAYS = ["https://ipfs.akita.community", "https://gateway.pinata.cloud"] as const;

/** The HTTPS URLs to fetch `uri` from: an ipfs:// URI through each gateway, an https:// URI as is. */
export function payLimitsDocumentUrls(uri: string, gateways: readonly string[] = PAY_LIMITS_IPFS_GATEWAYS): string[] {
  if (uri.startsWith("https://")) return [uri];
  if (!uri.startsWith("ipfs://")) throw new Error(`Unsupported list URI: ${uri}`);
  const path = uri.slice("ipfs://".length);
  const segments = path.split("/");
  if (!/^[A-Za-z0-9]+$/.test(segments[0]) || segments.slice(1).some((s) => !/^[A-Za-z0-9._-]+$/.test(s) || s === "." || s === "..")) {
    throw new Error(`Unsupported list URI: ${uri}`);
  }
  return gateways.map((gateway) => `${gateway.replace(/\/+$/, "")}/ipfs/${path}`);
}

/** Fetches and parses the document at a policy's list URI, trying each gateway in turn. */
export async function fetchPayLimitsDocument(
  uri: string,
  options: { gateways?: readonly string[]; fetch?: typeof globalThis.fetch } = {},
): Promise<{ recipients: string[]; assets: bigint[] }> {
  const fetcher = options.fetch ?? globalThis.fetch;
  let lastError: unknown;
  for (const url of payLimitsDocumentUrls(uri, options.gateways)) {
    try {
      const response = await fetcher(url);
      if (!response.ok) throw new Error(`${url} answered ${response.status}`);
      return parsePayLimitsDocument(await response.json());
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError instanceof Error ? lastError : new Error(`Couldn't fetch ${uri}`);
}

/**
 * The most bytes a list policy may hold on a deployment that reads merkle policies too: Meta's inline
 * read (1024) less the policy's 8-byte header. A list costs 8 bytes plus 32 per receiver and 8 per
 * asset, so about 30 receivers.
 */
export const PAY_LIST_POLICY_MAX_BYTES = 1016;

/** The bytes the list policy for `limits` takes. */
export function payListPolicyBytes(limits: PayLimits): number {
  const recipients = new Set(limits.recipients.map((r) => r.toString())).size;
  const assets = new Set(limits.assets.map((a) => BigInt(a))).size;
  return 8 + 32 * recipients + 8 * assets;
}

/**
 * Whether `limits` need merkle trees on a PayPlugin deployment of `format`: only when the lists are too
 * long to hold in the policy itself. Trees mean publishing the lists (`payLimitsDocument`) and paying
 * with proofs; a list needs neither.
 */
export function payPolicyNeedsTrees(limits: PayLimits, format: PayPolicyFormat = "merkle"): boolean {
  return format === "merkle" && payListPolicyBytes(limits) > PAY_LIST_POLICY_MAX_BYTES;
}

/**
 * Encode a PayPlugin policy body for `MetaPluginSDK.configurePolicy`, in a format the plugin reads
 * (see `readPayPolicyFormat`): the lists themselves while they fit, otherwise (on a `merkle`
 * deployment) the roots of their trees. A `list` deployment takes 1 to 8 of each. Pass the published
 * lists' URI as `listUri` when trees are used (see `payPolicyNeedsTrees`).
 */
export function encodePayPolicy(limits: PayLimits, format: PayPolicyFormat = "merkle", listUri?: string): Uint8Array {
  return payPolicyNeedsTrees(limits, format) ? PayLimitTrees.of(limits).policy(listUri) : encodeListPayPolicy(limits, format);
}

/** A decoded policy body: merkle roots, or an earlier deployment's lists. */
export type DecodedPayPolicy =
  | { format: "merkle"; recipientsRoot: Uint8Array; assetsRoot: Uint8Array; listUri?: string }
  | { format: "list"; recipients: string[]; assets: bigint[] };

export function decodePayPolicy(body: Uint8Array): DecodedPayPolicy {
  if (body.length >= 65 && body[0] === PAY_POLICY_FORMAT_MERKLE) {
    const listUri = body.length > 65 ? new TextDecoder().decode(body.slice(65)) : undefined;
    return { format: "merkle", recipientsRoot: body.slice(1, 33), assetsRoot: body.slice(33, 65), ...(listUri ? { listUri } : {}) };
  }
  return { format: "list", ...decodeListPayPolicy(body) };
}

/** True when `body` limits a grant to exactly `limits`, in either format. */
export function payPolicyMatches(body: Uint8Array, limits: PayLimits): boolean {
  const decoded = decodePayPolicy(body);
  if (decoded.format === "merkle") {
    const trees = PayLimitTrees.of(limits);
    return sameBytes(decoded.recipientsRoot, trees.recipients.root) && sameBytes(decoded.assetsRoot, trees.assets.root);
  }
  const recipients = new Set(limits.recipients.map((r) => r.toString()));
  const assets = new Set(limits.assets.map((a) => BigInt(a)));
  return decoded.recipients.length === recipients.size && decoded.recipients.every((r) => recipients.has(r)) &&
    decoded.assets.length === assets.size && decoded.assets.every((a) => assets.has(a));
}

const payListPolicyType = ABIType.from("(address[],uint64[])");

/**
 * A list policy: both lists sorted, without repeats, at least one entry each. A `merkle` deployment
 * takes up to PAY_LIST_POLICY_MAX_BYTES; an earlier `list` one (no `policy_format`), 8 of each.
 */
export function encodeListPayPolicy(policy: PayLimits, format: PayPolicyFormat = "list"): Uint8Array {
  const recipients = [...new Set(policy.recipients.map((r) => r.toString()))]
    .map((r) => Address.fromString(r))
    .sort((a, b) => compareBytes(a.publicKey, b.publicKey))
    .map((a) => a.toString());
  const assets = [...new Set(policy.assets.map((a) => BigInt(a)))].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  if (recipients.length < 1) throw new Error("A pay policy lists at least one recipient");
  if (assets.length < 1) throw new Error("A pay policy lists at least one asset");
  if (format === "list") {
    if (recipients.length > 8) throw new Error("A list pay policy lists 1 to 8 recipients");
    if (assets.length > 8) throw new Error("A list pay policy lists 1 to 8 assets");
  }
  const body = payListPolicyType.encode([recipients, assets]);
  if (body.length > PAY_LIST_POLICY_MAX_BYTES) throw new Error(`A list pay policy holds at most ${PAY_LIST_POLICY_MAX_BYTES} bytes; use merkle trees`);
  return body;
}

export function decodeListPayPolicy(body: Uint8Array): { recipients: string[]; assets: bigint[] } {
  const [recipients, assets] = payListPolicyType.decode(body) as [string[], bigint[]];
  return { recipients: recipients.map((r) => r.toString()), assets: assets.map((a) => BigInt(a)) };
}
