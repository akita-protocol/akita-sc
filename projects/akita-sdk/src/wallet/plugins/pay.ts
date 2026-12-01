type ReadableAddress = string | import('algosdk').Address;
import { BaseSDK } from "../../base";
import { PayPluginArgs, PayPluginClient, PayPluginFactory } from "../../generated/PayPluginClient";
import { NewContractSDKParams, MaybeSigner } from "../../types";
import { PluginHookParams, PluginSDKReturn } from "../../types";
import { ABIType, Address } from "algosdk";
import { sha256 } from "@noble/hashes/sha2.js";
import { microAlgo } from "@algorandfoundation/algokit-utils";
import { getTxns } from "../utils";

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

  /** Without arguments: the selector of `payWithProofs`, for a grant's method restrictions. */
  payWithProofs(): PluginSDKReturn {
    return () => ({
      appId: this.client.appId,
      selectors: [this.client.appClient.getABIMethod('payWithProofs').getSelector()],
      getTxns
    });
  }

  pay(): PluginSDKReturn;
  pay(args: PayArgs): PluginSDKReturn;
  pay(args?: PayArgs): PluginSDKReturn {
    const methodName = args?.limits ? 'payWithProofs' : 'pay';
    if (args === undefined) {
      // Called without arguments - return selector for method restrictions
      return (spendingAddress?: ReadableAddress) => ({
        appId: this.client.appId,
        selectors: [this.client.appClient.getABIMethod(methodName).getSelector()],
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
 * Which policy body a PayPlugin deployment reads. `merkle`: the roots of a receivers tree and an
 * assets tree, any size, with a proof per payment. `list`: the earlier format, up to 8 receivers and
 * 8 assets listed in the policy itself. Read it with `readPayPolicyFormat`.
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

  /** The policy body for `MetaPluginSDK.configurePolicy`. */
  policy(): Uint8Array {
    return encodeMerklePayPolicy({ recipients: this.recipients.root, assets: this.assets.root });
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

/** The 65-byte merkle policy body: the format byte, the receivers root, the assets root. */
export function encodeMerklePayPolicy(roots: { recipients: Uint8Array; assets: Uint8Array }): Uint8Array {
  if (roots.recipients.length !== 32 || roots.assets.length !== 32) throw new Error("Pay policy roots are 32 bytes");
  const body = new Uint8Array(65);
  body[0] = PAY_POLICY_FORMAT_MERKLE;
  body.set(roots.recipients, 1);
  body.set(roots.assets, 33);
  return body;
}

/**
 * Encode a PayPlugin policy body for `MetaPluginSDK.configurePolicy`, in the format the plugin
 * reads (see `readPayPolicyFormat`). `merkle` (the default) takes any number of receivers and assets;
 * `list` takes 1 to 8 of each.
 */
export function encodePayPolicy(limits: PayLimits, format: PayPolicyFormat = "merkle"): Uint8Array {
  return format === "merkle" ? PayLimitTrees.of(limits).policy() : encodeListPayPolicy(limits);
}

/** A decoded policy body: merkle roots, or an earlier deployment's lists. */
export type DecodedPayPolicy =
  | { format: "merkle"; recipientsRoot: Uint8Array; assetsRoot: Uint8Array }
  | { format: "list"; recipients: string[]; assets: bigint[] };

export function decodePayPolicy(body: Uint8Array): DecodedPayPolicy {
  if (body.length === 65 && body[0] === PAY_POLICY_FORMAT_MERKLE) {
    return { format: "merkle", recipientsRoot: body.slice(1, 33), assetsRoot: body.slice(33, 65) };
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
 * The earlier list format, for PayPlugin deployments without `policy_format`: both lists sorted,
 * without repeats, 1 to 8 entries each.
 */
export function encodeListPayPolicy(policy: PayLimits): Uint8Array {
  const recipients = [...new Set(policy.recipients.map((r) => r.toString()))]
    .map((r) => Address.fromString(r))
    .sort((a, b) => compareBytes(a.publicKey, b.publicKey))
    .map((a) => a.toString());
  const assets = [...new Set(policy.assets.map((a) => BigInt(a)))].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  if (recipients.length < 1 || recipients.length > 8) throw new Error("A list pay policy lists 1 to 8 recipients");
  if (assets.length < 1 || assets.length > 8) throw new Error("A list pay policy lists 1 to 8 assets");
  return payListPolicyType.encode([recipients, assets]);
}

export function decodeListPayPolicy(body: Uint8Array): { recipients: string[]; assets: bigint[] } {
  const [recipients, assets] = payListPolicyType.decode(body) as [string[], bigint[]];
  return { recipients: recipients.map((r) => r.toString()), assets: assets.map((a) => BigInt(a)) };
}
