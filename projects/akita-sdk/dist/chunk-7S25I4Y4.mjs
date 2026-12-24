// src/simulate/post-quantum.ts
import algosdk from "algosdk";
var PQ_EMPTY_SIGNER = /* @__PURE__ */ Symbol.for("akita.sdk.post-quantum-empty-signer");
var PQ_SCHEME_USAGE = { f1: 3n };
var UNKNOWN_PQ_SCHEME_USAGE = 3n;
function withPostQuantumSimulation(signer, emptySigner) {
  const wrapped = (txnGroup, indexesToSign) => signer(txnGroup, indexesToSign);
  wrapped[PQ_EMPTY_SIGNER] = emptySigner;
  return wrapped;
}
function postQuantumEmptySigner(signer) {
  return signer ? signer[PQ_EMPTY_SIGNER] : void 0;
}
function hasPostQuantumSigner(transactions) {
  return transactions.some(({ signer }) => postQuantumEmptySigner(signer) !== void 0);
}
async function simulationEnvelopes(grouped) {
  const txns = grouped.map(({ txn }) => txn);
  return Promise.all(grouped.map(async ({ txn, signer }, index) => {
    const empty = postQuantumEmptySigner(signer);
    if (!empty) return new algosdk.SignedTransaction({ txn });
    const [blob] = await empty(txns, [index]);
    return algosdk.decodeSignedTransaction(blob);
  }));
}
async function usageWeights(transactions) {
  const txns = transactions.map(({ txn }) => txn);
  return Promise.all(transactions.map(async ({ signer }, index) => {
    var _a;
    const empty = postQuantumEmptySigner(signer);
    if (!empty) return 1n;
    const [blob] = await empty(txns, [index]);
    const scheme = (_a = algosdk.decodeSignedTransaction(blob).pqsig) == null ? void 0 : _a.sch;
    if (!scheme) return 1n;
    return PQ_SCHEME_USAGE[new TextDecoder().decode(scheme)] ?? UNKNOWN_PQ_SCHEME_USAGE;
  }));
}
async function postQuantumSurcharge(transactions, minFee) {
  const weights = await usageWeights(transactions);
  const extra = weights.reduce((sum, weight) => sum + (weight - 1n) * minFee, 0n);
  return { extra, index: weights.findIndex((weight) => weight > 1n), weights };
}
async function postQuantumFeeShortfall(transactions, minFee) {
  const { weights, index } = await postQuantumSurcharge(transactions, minFee);
  const required = weights.reduce((sum, weight) => sum + weight * minFee, 0n);
  const paid = transactions.reduce((sum, { txn }) => sum + txn.fee, 0n);
  return { shortfall: required > paid ? required - paid : 0n, index };
}

export {
  withPostQuantumSimulation,
  hasPostQuantumSigner,
  simulationEnvelopes,
  postQuantumSurcharge,
  postQuantumFeeShortfall
};
//# sourceMappingURL=chunk-7S25I4Y4.mjs.map