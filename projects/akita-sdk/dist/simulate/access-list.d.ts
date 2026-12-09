import algosdk, { Address } from 'algosdk';
import { TransactionComposer } from '@algorandfoundation/algokit-utils/types/composer';
import type { SendParams } from '@algorandfoundation/algokit-utils/types/transaction';
import type { AlgoAmount } from '@algorandfoundation/algokit-utils/types/amount';
type Transaction = Omit<algosdk.Transaction, 'applicationCall'> & {
    applicationCall?: {
        -readonly [K in keyof algosdk.ApplicationTransactionFields]: algosdk.ApplicationTransactionFields[K];
    };
};
type ResourceReference = algosdk.TransactionResourceReference;
export type SimulateUnnamedResourcesAccessed = {
    accounts?: Address[];
    assets?: bigint[];
    apps?: bigint[];
    assetHoldings?: Array<{
        address: Address;
        assetIndex: bigint;
    }>;
    appLocals?: Array<{
        address: Address;
        appIndex: bigint;
    }>;
    boxes?: Array<{
        appIndex: bigint;
        name: Uint8Array;
    }>;
    extraBoxRefs?: number;
};
/** Consensus-v41 limit for `txn.Access`. */
export declare const MAX_ACCESS_LIST_ENTRIES = 16;
/** Maximum extra budget accepted by algod's simulate endpoint. */
export declare const ACCESS_DISCOVERY_OPCODE_BUDGET = 320000;
type TransactionAnalysis = {
    requiredFeeDelta?: unknown;
    unnamedResourcesAccessed?: SimulateUnnamedResourcesAccessed;
};
export type ComposerGroupAnalysis = {
    transactions: TransactionAnalysis[];
    unnamedResourcesAccessed?: SimulateUnnamedResourcesAccessed;
    requiredOpcodeCarriers?: number;
    createdAppIds?: bigint[];
    accessListFeeParams?: {
        feePerByte: bigint;
        minFee: bigint;
    };
};
export declare class AccessListCapacityError extends Error {
    readonly requiredCarrierCount: number;
    constructor(message: string, requiredCarrierCount: number);
}
/**
 * Register an SDK app that can safely receive automatically-added resource
 * carrier calls. Registration is derived from the generated client's ARC-56
 * spec and scoped to one algod client, so apps from another network are never
 * called speculatively. Most apps use `opUp()void`; the size-constrained
 * ARC-58 wallet uses its readonly, zero-argument admin getter instead.
 */
export declare function registerAccessListResourceCarrier(appId: bigint, appSpec?: {
    methods?: Array<{
        name?: string;
        args?: unknown[];
        returns?: {
            type?: string;
        };
        readonly?: boolean;
    }>;
}, algod?: object): void;
/**
 * Return the number of wire entries produced by AlgoKit's access-reference
 * encoder. Composite references implicitly insert their address/app/asset
 * dependencies, so `references.length` is not the protocol size.
 */
export declare function accessListEntryCount(transaction: Transaction, references: readonly ResourceReference[]): number;
export declare function unavailableResourceFromFailure(message: string): SimulateUnnamedResourcesAccessed | undefined;
/**
 * Convert explicit legacy references and simulator-discovered unnamed
 * resources into packed consensus-v41 access lists.
 *
 * Transaction-level unnamed resources stay on the transaction that accessed
 * them. Group-level resources are greedily packed across all app calls using
 * the smallest incremental encoded size, which naturally prefers placing a
 * box on a call to its owning app and reusing composite dependencies.
 */
export declare function populateAccessListResources(input: algosdk.Transaction[], groupAnalysis?: ComposerGroupAnalysis, seeds?: readonly ResourceReference[]): {
    complete: boolean;
};
/**
 * Seed Access-list resources that a group needs, before the preparer packs it (principal-resolution
 * spec §3.6). Typical seeds come from `akita-sdk/principal`: `principalResources(...)` gives `P(W)`,
 * plus `A(W.address)` when the controlled account is the wallet's own address and the spender is an
 * escrow, or `A(C)` when an external controlled account `C` is not the spender.
 *
 * Seeds are merged with the simulation-discovered resources and deduplicated. A seed is placed only
 * when `populateAppCallResources` is on (the preparer path). It costs Access capacity, so seed only
 * resources that some call in the group reads. Calling this again appends, and it drops a cached build.
 */
export declare function seedAccessResources(composer: TransactionComposer, references: readonly ResourceReference[]): TransactionComposer;
/** Bytes of box IO quota one box reference adds to its group (consensus v41). */
export declare const BYTES_PER_BOX_REFERENCE = 2048;
/**
 * Seeds that add box read budget for `bytes` of boxes a group reads but that do not exist yet when it
 * is built: one all-zero box reference per 2,048 B (rounded up; none for 0).
 *
 * algod sizes a group's box read budget from the boxes that exist when it simulates, and rounds it up
 * to whole references. A box created between the build and the send (an execution key, the proposal
 * that carries it) is read against whatever the rounding left over, so a group built just under a
 * 2,048 B step is refused at send time with "read budget exceeded". A reference passed on a call does
 * not help: the simulation counts it as budget the group already has and asks for fewer of its own.
 * These are placed after discovery, so they are always on top.
 */
export declare function boxReadHeadroom(bytes: bigint | number): ResourceReference[];
/** The resources seeded on `composer` so far (empty when none). */
export declare function seededAccessResources(composer: TransactionComposer): readonly ResourceReference[];
/** Enable resource discovery when building a composer without sending it. */
export declare function configureAccessListComposer(composer: TransactionComposer, options: SendParams): TransactionComposer;
/**
 * Sort simulate-reported resources into one canonical order. algod reports unnamed resources in Go map
 * iteration order, which changes on every simulate of the same group (2026-10-04: six identical
 * simulates of one call gave six box orders). The Access planner is greedy, so the order decides how
 * the resources pack: the same reply group needed 1 or 2 resource carriers (1,000 µA each) from run to
 * run. Sorted by app first, the boxes of one app are adjacent and pack together, and the carrier count
 * (and so the fee) depends only on the group's resources, not on the simulate.
 */
export declare function canonicalResources(resources: SimulateUnnamedResourcesAccessed): SimulateUnnamedResourcesAccessed;
/**
 * Run resource discovery at the group's real opcode budget first, and fall
 * back to `ACCESS_DISCOVERY_OPCODE_BUDGET` extra budget only when that fails.
 *
 * Contracts that op themselves up (`ensureBudget`, which checks
 * `global OpcodeBudget`) take a different branch when the simulator grants
 * extra budget: their op-up inner transactions never run, so neither their
 * fees nor their resources appear in an extra-budget simulation, and the
 * strict, real-budget validation then fails with "group fee too small".
 * A group that runs within its own budget therefore needs no carriers, and
 * its real-budget simulation is exactly what will execute on chain. Only a
 * group that genuinely lacks pooled budget is discovered with extra budget,
 * which is what sizes the pooled opcode-budget carriers it needs.
 */
export declare function discoverGroup(simulate: (extraBudget: boolean) => Promise<algosdk.modelsv2.SimulateResponse>): Promise<{
    discovery: algosdk.modelsv2.SimulateResponse;
    extraBudget: boolean;
}>;
/**
 * Pooled opcode-budget carriers a discovered group still needs. A group
 * discovered at its real budget already ran within it, and its budget added
 * includes every op-up inner call it made itself, so it normally needs none.
 */
export declare function requiredOpcodeCarriers(group: {
    appBudgetConsumed?: number;
    appBudgetAdded?: number;
}, appCount: number, extraBudget: boolean): number;
/**
 * Fees for the discovery simulation of a group whose inner fees are still unknown.
 *
 * The simulator debits each fee from its sender, so the old way (every app call at its maxFee)
 * needed each signer to hold 272 × minFee for every app call it sent: up to 16 × 0.272 ALGO.
 * Fees pool across the whole group, so the group only needs its worst case once: its own
 * transactions' fees plus 256 inner transactions. This raises the app calls' fees in group order,
 * each to at most its own maxFee, until that worst case is covered. Which transaction pays is
 * fixed by the group's order, never by who holds ALGO, and no sender is asked for more than its
 * app calls' maxFees, as before. Usually the first app call covers it all. The fees sent are
 * worked out from the simulation afterwards, so they do not change.
 */
export declare function setDiscoveryFees(txns: algosdk.TransactionWithSigner[], maxFees: Map<number, AlgoAmount>, suggestedParams: algosdk.SuggestedParams): Promise<void>;
/**
 * Run discovery with every app call in the same resource mode it is sent in.
 *
 * algod shares different things for the two modes (go-algorand
 * data/transactions/logic/resources.go, fillApplicationCallForeign and
 * fillApplicationCallAccess). A call without an Access list makes its app's
 * address, and its foreign apps' addresses, available to the whole group. A
 * call with an Access list shares only its sender, its app, the sender's
 * locals and what it lists. Discovery of plain calls therefore never reports
 * an app address that another call reads, because it was implicitly available,
 * and once packing gives the calls Access lists the strict run fails with
 * "unavailable Account <app address>". That cost a repair round: three more
 * simulates for an ordinary wallet plugin call.
 *
 * Naming the sender in Access switches a call to Access mode without making
 * anything new available (the sender always is), so discovery then reports
 * every resource an Access-mode group needs. A call's box references move
 * into its Access list, as packing moves them. Calls that keep legacy indexed
 * arrays (ARC-4 reference arguments, Haystack) stay legacy when sent, so they
 * are left as they are here too. Returns false when no call was switched.
 */
export declare function useAccessModeForDiscovery(txns: readonly algosdk.TransactionWithSigner[]): boolean;
/**
 * A send the network refused for a reason the strict check would have caught: a reference the
 * packing missed, too little opcode budget, or too low a fee. Nothing from a refused group reaches
 * the chain, so it is safe to build again with the strict check and send.
 */
export declare const RETRYABLE_REJECTION: RegExp;
/**
 * Discover, pack Access references and cover fees.
 *
 * With `verify` (the default) the packed group is also simulated strictly, at its final fees and
 * with no unnamed resources, before it is returned: 2 simulates. That proves it will run, and its
 * result is what `simulateResponse` holds. Without `verify` the discovery simulate is the only one,
 * unless discovery needed extra opcode budget, a repair or extra carrier calls, or an app address
 * did not fit (see reportedAppAddresses); those groups are still checked, because their packing
 * is an estimate. A caller that skips the check must be able
 * to rebuild with it and send again if the network refuses the group (`RETRYABLE_REJECTION`).
 */
export declare function buildAccessListGroup(composer: TransactionComposer, options?: SendParams, transform?: (transactions: algosdk.TransactionWithSigner[]) => void, verify?: boolean): Promise<{
    atc: algosdk.AtomicTransactionComposer;
    transactions: algosdk.TransactionWithSigner[];
    methodCalls: Map<number, algosdk.ABIMethod>;
    simulateResponse: algosdk.modelsv2.SimulateResponse | undefined;
    verified: boolean;
}>;
/** Apply Access planning to the Utils 9 composer send path. */
export declare function installAccessListResourcePopulator(): void;
export {};
