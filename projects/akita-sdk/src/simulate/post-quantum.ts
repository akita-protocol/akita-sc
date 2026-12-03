import algosdk from 'algosdk';

/**
 * Post-quantum (Falcon) signers in composed groups.
 *
 * Algorand v5 accounts can be authorized by a Falcon-1024 key, and each
 * transaction a post-quantum key signs costs more protocol usage than an
 * ed25519 one (Falcon-1024 weighs 3 minimum fees instead of 1). The simulator
 * only charges that usage when the transaction carries the signer's PQ
 * envelope (scheme, salt and public key), so a group simulated with plain
 * empty signatures under-reports its fee and algod then rejects the real one
 * with "txgroup with N fees is less than M".
 *
 * A signer opts in by carrying the empty signer that produces its envelope
 * (algosdk's `emptyTxnSigner` from `addressWithSignersFromRawPQSigner`). The
 * key is a registered symbol, so a signer made against another copy of this
 * package is still recognised.
 */
const PQ_EMPTY_SIGNER = Symbol.for('akita.sdk.post-quantum-empty-signer');

type WithEmptySigner = algosdk.TransactionSigner & { [PQ_EMPTY_SIGNER]?: algosdk.TransactionSigner };

/** Protocol usage weight of one transaction signed with each PQ scheme, in minimum fees. */
const PQ_SCHEME_USAGE: Record<string, bigint> = { f1: 3n };
/** Used for a scheme this SDK does not know yet; errs toward paying too much. */
const UNKNOWN_PQ_SCHEME_USAGE = 3n;

/**
 * Mark `signer` as a post-quantum signer whose envelope `emptySigner` produces,
 * so the SDK simulates its transactions with that envelope and pays the PQ
 * protocol fee for them.
 */
export function withPostQuantumSimulation(
  signer: algosdk.TransactionSigner,
  emptySigner: algosdk.TransactionSigner,
): algosdk.TransactionSigner {
  const wrapped: WithEmptySigner = (txnGroup, indexesToSign) => signer(txnGroup, indexesToSign);
  wrapped[PQ_EMPTY_SIGNER] = emptySigner;
  return wrapped;
}

/** The PQ empty signer a signer carries, if it is a post-quantum signer. */
export function postQuantumEmptySigner(signer: algosdk.TransactionSigner | undefined): algosdk.TransactionSigner | undefined {
  return signer ? (signer as WithEmptySigner)[PQ_EMPTY_SIGNER] : undefined;
}

export function hasPostQuantumSigner(transactions: algosdk.TransactionWithSigner[]): boolean {
  return transactions.some(({ signer }) => postQuantumEmptySigner(signer) !== undefined);
}

/**
 * The signed-transaction envelopes to simulate a grouped set of transactions
 * with: each PQ signer's own placeholder envelope, and a bare transaction for
 * everything else.
 */
export async function simulationEnvelopes(grouped: algosdk.TransactionWithSigner[]): Promise<algosdk.SignedTransaction[]> {
  const txns = grouped.map(({ txn }) => txn);
  return Promise.all(grouped.map(async ({ txn, signer }, index) => {
    const empty = postQuantumEmptySigner(signer);
    if (!empty) return new algosdk.SignedTransaction({ txn });
    const [blob] = await empty(txns, [index]);
    return algosdk.decodeSignedTransaction(blob);
  }));
}

async function usageWeights(transactions: algosdk.TransactionWithSigner[]): Promise<bigint[]> {
  const txns = transactions.map(({ txn }) => txn);
  return Promise.all(transactions.map(async ({ signer }, index) => {
    const empty = postQuantumEmptySigner(signer);
    if (!empty) return 1n;
    const [blob] = await empty(txns, [index]);
    // `pqsig` is typed from algosdk 3.9; read it structurally so older peers compile.
    const scheme = (algosdk.decodeSignedTransaction(blob) as { pqsig?: { sch?: Uint8Array } }).pqsig?.sch;
    if (!scheme) return 1n;
    return PQ_SCHEME_USAGE[new TextDecoder().decode(scheme)] ?? UNKNOWN_PQ_SCHEME_USAGE;
  }));
}

/**
 * The fee the PQ signers of a group add beyond one minimum fee each:
 * `sum((weight - 1) * minFee)` over their transactions, and the index of the
 * first PQ-signed transaction to put it on (-1 when there is none).
 */
export async function postQuantumSurcharge(
  transactions: algosdk.TransactionWithSigner[],
  minFee: bigint,
): Promise<{ extra: bigint; index: number; weights: bigint[] }> {
  const weights = await usageWeights(transactions);
  const extra = weights.reduce((sum, weight) => sum + (weight - 1n) * minFee, 0n);
  return { extra, index: weights.findIndex((weight) => weight > 1n), weights };
}

/**
 * For a group with no app calls (so no inner transactions): how much its fees
 * fall short of the protocol usage its signers add up to.
 */
export async function postQuantumFeeShortfall(
  transactions: algosdk.TransactionWithSigner[],
  minFee: bigint,
): Promise<{ shortfall: bigint; index: number }> {
  const { weights, index } = await postQuantumSurcharge(transactions, minFee);
  const required = weights.reduce((sum, weight) => sum + weight * minFee, 0n);
  const paid = transactions.reduce((sum, { txn }) => sum + txn.fee, 0n);
  return { shortfall: required > paid ? required - paid : 0n, index };
}
