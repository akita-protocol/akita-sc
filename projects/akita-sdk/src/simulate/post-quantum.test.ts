import { describe, expect, test } from "vitest";
import algosdk from "algosdk";
import {
  hasPostQuantumSigner,
  postQuantumEmptySigner,
  postQuantumFeeShortfall,
  postQuantumSurcharge,
  simulationEnvelopes,
  withPostQuantumSimulation,
} from "./post-quantum";

// Envelope and fee logic only: the key never has to verify anything here.
const falconPublicKey = new Uint8Array(1793).fill(7);
const falcon = algosdk.addressWithSignersFromRawFalcon1024Signer({
  falcon1024PublicKey: falconPublicKey,
  falcon1024Signer: async () => new Uint8Array(1230).fill(1),
});
const pqSigner = withPostQuantumSimulation(falcon.txnSigner, falcon.emptyTxnSigner);
const ed25519 = algosdk.generateAccount();
const edSigner = algosdk.makeBasicAccountTransactionSigner(ed25519);

const params = {
  fee: 1000, minFee: 1000, flatFee: true, firstValid: 1, lastValid: 1000,
  genesisID: "localnet-v1", genesisHash: new Uint8Array(32).fill(1),
};
const pay = (sender: algosdk.Address | string, fee = 1000) =>
  algosdk.makePaymentTxnWithSuggestedParamsFromObject({
    sender, receiver: sender, amount: 0, suggestedParams: { ...params, fee },
  });

describe("post-quantum signers", () => {
  test("marks a signer without changing how it signs", async () => {
    expect(postQuantumEmptySigner(pqSigner)).toBe(falcon.emptyTxnSigner);
    expect(postQuantumEmptySigner(edSigner)).toBeUndefined();
    const [blob] = await pqSigner([pay(falcon.address)], [0]);
    expect(algosdk.decodeSignedTransaction(blob).pqsig?.sig).toHaveLength(1230);
  });

  test("finds the mark through a different copy of the symbol registry", () => {
    const marked = pqSigner as unknown as Record<symbol, unknown>;
    expect(marked[Symbol.for("akita.sdk.post-quantum-empty-signer")]).toBe(falcon.emptyTxnSigner);
  });

  test("simulates PQ signers with their envelope and others bare", async () => {
    const group = algosdk.assignGroupID([pay(ed25519.addr), pay(falcon.address)]);
    const envelopes = await simulationEnvelopes([
      { txn: group[0], signer: edSigner },
      { txn: group[1], signer: pqSigner },
    ]);
    expect(envelopes[0].pqsig).toBeUndefined();
    expect(envelopes[0].sig).toBeUndefined();
    expect(new TextDecoder().decode(envelopes[1].pqsig!.sch)).toBe("f1");
    expect(envelopes[1].pqsig!.pk).toEqual(falconPublicKey);
    expect(envelopes[1].pqsig!.sig).toHaveLength(0);
    expect(envelopes[1].txn.txID()).toBe(group[1].txID());
  });

  test("charges two extra minimum fees per Falcon-1024 signature", async () => {
    const txns = [
      { txn: pay(ed25519.addr), signer: edSigner },
      { txn: pay(falcon.address), signer: pqSigner },
      { txn: pay(falcon.address), signer: pqSigner },
    ];
    expect(hasPostQuantumSigner(txns)).toBe(true);
    expect(hasPostQuantumSigner([txns[0]])).toBe(false);
    const { extra, index } = await postQuantumSurcharge(txns, 1000n);
    expect(extra).toBe(4000n);
    expect(index).toBe(1);
  });

  test("tops a plain group up only by what its fees lack", async () => {
    const short = await postQuantumFeeShortfall([{ txn: pay(falcon.address), signer: pqSigner }], 1000n);
    expect(short).toEqual({ shortfall: 2000n, index: 0 });
    const paid = await postQuantumFeeShortfall([
      { txn: pay(ed25519.addr, 2000), signer: edSigner },
      { txn: pay(falcon.address, 2000), signer: pqSigner },
    ], 1000n);
    expect(paid.shortfall).toBe(0n);
  });

  test("signs as the PQ key of a rekeyed account", async () => {
    const rekeyed = algosdk.generateAccount().addr;
    const signer = algosdk.addressWithSignersFromRawFalcon1024Signer({
      falcon1024PublicKey: falconPublicKey,
      falcon1024Signer: async () => new Uint8Array(4),
    }, rekeyed);
    const [envelope] = await simulationEnvelopes([
      { txn: pay(rekeyed), signer: withPostQuantumSimulation(signer.txnSigner, signer.emptyTxnSigner) },
    ]);
    expect(envelope.sgnr?.toString()).toBe(falcon.address.toString());
  });
});
