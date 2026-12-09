import { describe, expect, test } from "vitest";
import algosdk from "algosdk";
import { microAlgo } from "@algorandfoundation/algokit-utils";
import type { AlgoAmount } from "@algorandfoundation/algokit-utils/types/amount";
import { setDiscoveryFees } from "./access-list";

const params: algosdk.SuggestedParams = {
  flatFee: true, fee: 0n, minFee: 1_000n, firstValid: 1n, lastValid: 1_000n,
  genesisID: "test", genesisHash: new Uint8Array(32),
};
const signer = algosdk.makeEmptyTransactionSigner();
const caller = algosdk.generateAccount().addr;
const other = algosdk.generateAccount().addr;

const appCall = (sender: algosdk.Address, fee = 1_000n) => ({
  txn: algosdk.makeApplicationNoOpTxnFromObject({ sender, appIndex: 1n, suggestedParams: { ...params, fee } }),
  signer,
});
const payment = (sender: algosdk.Address) => ({
  txn: algosdk.makePaymentTxnWithSuggestedParamsFromObject({ sender, receiver: sender, amount: 0n, suggestedParams: { ...params, fee: 1_000n } }),
  signer,
});
const maxFees = (fees: bigint[]) => new Map<number, AlgoAmount>(fees.map((fee, i) => [i, microAlgo(fee)]));

describe("discovery fees", () => {
  test("the first app call carries the group's worst case instead of every app call its maxFee", async () => {
    const txns = [appCall(caller), appCall(caller), appCall(caller)];
    await setDiscoveryFees(txns, maxFees([272_000n, 272_000n, 272_000n]), params);
    // 3 outer transactions + 256 inner transactions, all at the minimum fee
    expect(txns.map(({ txn }) => txn.fee)).toEqual([257_000n, 1_000n, 1_000n]);
  });

  test("the group's order picks the payer, not the senders", async () => {
    const txns = [payment(other), appCall(caller), appCall(other)];
    await setDiscoveryFees(txns, maxFees([0n, 272_000n, 272_000n]), params);
    expect(txns.map(({ txn }) => txn.fee)).toEqual([1_000n, 257_000n, 1_000n]);
  });

  test("an app call never gets more than its own maxFee; the rest moves to the next one", async () => {
    const txns = [appCall(caller), appCall(other), appCall(caller)];
    await setDiscoveryFees(txns, maxFees([4_000n, 200_000n, 272_000n]), params);
    expect(txns.map(({ txn }) => txn.fee)).toEqual([4_000n, 200_000n, 55_000n]);
  });

  test("never asks for more than the app calls' maxFees allow", async () => {
    const txns = [appCall(caller), appCall(caller)];
    await setDiscoveryFees(txns, maxFees([10_000n, 10_000n]), params);
    expect(txns.map(({ txn }) => txn.fee)).toEqual([10_000n, 10_000n]);
  });

  test("leaves a group with no app calls alone", async () => {
    const txns = [payment(caller)];
    await setDiscoveryFees(txns, new Map(), params);
    expect(txns[0].txn.fee).toBe(1_000n);
  });
});
