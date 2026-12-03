import algosdk from 'algosdk';
/**
 * Mark `signer` as a post-quantum signer whose envelope `emptySigner` produces,
 * so the SDK simulates its transactions with that envelope and pays the PQ
 * protocol fee for them.
 */
export declare function withPostQuantumSimulation(signer: algosdk.TransactionSigner, emptySigner: algosdk.TransactionSigner): algosdk.TransactionSigner;
/** The PQ empty signer a signer carries, if it is a post-quantum signer. */
export declare function postQuantumEmptySigner(signer: algosdk.TransactionSigner | undefined): algosdk.TransactionSigner | undefined;
export declare function hasPostQuantumSigner(transactions: algosdk.TransactionWithSigner[]): boolean;
/**
 * The signed-transaction envelopes to simulate a grouped set of transactions
 * with: each PQ signer's own placeholder envelope, and a bare transaction for
 * everything else.
 */
export declare function simulationEnvelopes(grouped: algosdk.TransactionWithSigner[]): Promise<algosdk.SignedTransaction[]>;
/**
 * The fee the PQ signers of a group add beyond one minimum fee each:
 * `sum((weight - 1) * minFee)` over their transactions, and the index of the
 * first PQ-signed transaction to put it on (-1 when there is none).
 */
export declare function postQuantumSurcharge(transactions: algosdk.TransactionWithSigner[], minFee: bigint): Promise<{
    extra: bigint;
    index: number;
    weights: bigint[];
}>;
/**
 * For a group with no app calls (so no inner transactions): how much its fees
 * fall short of the protocol usage its signers add up to.
 */
export declare function postQuantumFeeShortfall(transactions: algosdk.TransactionWithSigner[], minFee: bigint): Promise<{
    shortfall: bigint;
    index: number;
}>;
