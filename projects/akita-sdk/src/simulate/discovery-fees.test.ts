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
const lean = algosdk.generateAccount().addr;
const rich = algosdk.generateAccount().addr;

const appCall = (sender: algosdk.Address, fee = 1_000n) => ({
  txn: algosdk.makeApplicationNoOpTxnFromObject({ sender, appIndex: 1n, suggestedParams: { ...params, fee } }),
  signer,
});
const payment = (sender: algosdk.Address) => ({
  txn: algosdk.makePaymentTxnWithSuggestedParamsFromObject({ sender, receiver: sender, amount: 0n, suggestedParams: { ...params, fee: 1_000n } }),
  signer,
});
const maxFeesFor = (count: number, fee = 272_000n) =>
  new Map<number, AlgoAmount>(Array.from({ length: count }, (_, i) => [i, microAlgo(fee)]));
const spare = (balances: Record<string, bigint>) => async (address: string) => balances[address];

describe("discovery fees", () => {
  test("one app call carries the group's worst case instead of every app call its maxFee", async () => {
    const txns = [appCall(lean), appCall(lean), appCall(lean)];
    await setDiscoveryFees(txns, maxFeesFor(3), params, spare({ [lean.toString()]: 400_000n }));

    const fees = txns.map(({ txn }) => txn.fee);
    // 3 outer transactions + 256 inner transactions, all at the minimum fee
    expect(fees.reduce((a, b) => a + b, 0n)).toBe(259_000n);
    expect(fees).toEqual([257_000n, 1_000n, 1_000n]);
  });

  test("never asks for more than the app calls' maxFees allow", async () => {
    const txns = [appCall(lean), appCall(lean)];
    await setDiscoveryFees(txns, maxFeesFor(2, 10_000n), params, spare({}));
    expect(txns.map(({ txn }) => txn.fee)).toEqual([19_000n, 1_000n]);
  });

  test("puts the fee on the app call whose sender can best afford it", async () => {
    const txns = [payment(lean), appCall(lean), appCall(rich)];
    await setDiscoveryFees(txns, maxFeesFor(3), params, spare({ [lean.toString()]: 50_000n, [rich.toString()]: 5_000_000n }));
    expect(txns.map(({ txn }) => txn.fee)).toEqual([1_000n, 1_000n, 257_000n]);
  });

  test("falls back to the first app call when no balance can be read", async () => {
    const txns = [payment(rich), appCall(lean), appCall(lean)];
    await setDiscoveryFees(txns, maxFeesFor(3), params, async () => { throw new Error("offline"); });
    expect(txns.map(({ txn }) => txn.fee)).toEqual([1_000n, 257_000n, 1_000n]);
  });

  test("leaves a group with no app calls alone", async () => {
    const txns = [payment(lean)];
    await setDiscoveryFees(txns, new Map(), params, spare({}));
    expect(txns[0].txn.fee).toBe(1_000n);
  });
});
