import { describe, expect, test } from "vitest";
import algosdk from "algosdk";
import { RETRYABLE_REJECTION, useAccessModeForDiscovery } from "./access-list";

const params: algosdk.SuggestedParams = {
  flatFee: true, fee: 1_000n, minFee: 1_000n, firstValid: 1n, lastValid: 1_000n,
  genesisID: "test", genesisHash: new Uint8Array(32),
};
const signer = algosdk.makeEmptyTransactionSigner();
const sender = algosdk.generateAccount().addr;
const other = algosdk.generateAccount().addr;
const call = (extra: Partial<Parameters<typeof algosdk.makeApplicationNoOpTxnFromObject>[0]> = {}) => ({
  txn: algosdk.makeApplicationNoOpTxnFromObject({ sender, appIndex: 7n, suggestedParams: params, ...extra }),
  signer,
});
const roundTrip = (txn: algosdk.Transaction) => algosdk.decodeUnsignedTransaction(algosdk.encodeUnsignedTransaction(txn));

describe("discovery runs app calls in Access mode", () => {
  test("a plain app call gets an Access list naming only its sender, and it survives encoding", () => {
    const txns = [call()];
    expect(useAccessModeForDiscovery(txns)).toBe(true);
    const access = roundTrip(txns[0].txn).applicationCall!.access;
    expect(access).toHaveLength(1);
    expect(access[0].address?.equals(sender)).toBe(true);
  });

  test("calls that stay legacy when sent are left as they are", () => {
    const legacy = [
      call({ accounts: [other] }),
      call({ foreignApps: [9n] }),
      call({ foreignAssets: [11n] }),
    ];
    expect(useAccessModeForDiscovery(legacy)).toBe(false);
    for (const { txn } of legacy) expect(txn.applicationCall!.access).toHaveLength(0);
  });

  test("box references move into the Access list, as packing moves them", () => {
    const txns = [call({ boxes: [{ appIndex: 0n, name: new Uint8Array([1]) }] })];
    expect(useAccessModeForDiscovery(txns)).toBe(true);
    const appCall = roundTrip(txns[0].txn).applicationCall!;
    expect(appCall.boxes).toHaveLength(0);
    expect(appCall.access).toHaveLength(2);
    expect(appCall.access[0].address?.equals(sender)).toBe(true);
    expect(appCall.access[1].box?.name).toEqual(new Uint8Array([1]));
  });

  test("an Access list the caller set is kept, and payments are untouched", () => {
    const own = call({ access: [{ address: other }] });
    const payment = { txn: algosdk.makePaymentTxnWithSuggestedParamsFromObject({ sender, receiver: other, amount: 1n, suggestedParams: params }), signer };
    expect(useAccessModeForDiscovery([own, payment])).toBe(false);
    expect(own.txn.applicationCall!.access).toHaveLength(1);
    expect(own.txn.applicationCall!.access[0].address?.equals(other)).toBe(true);
    expect(payment.txn.applicationCall).toBeUndefined();
  });
});

describe("refusals that are safe to rebuild and resend", () => {
  test("matches what algod says when a packed group misses a reference, budget or fee", () => {
    for (const message of [
      "TransactionPool.Remember: transaction X: logic eval error: unavailable Account U2S7O4643MXLIGDYAU4R57WTDUPV73S33KT7WAI5PAPLNPKVYNV243TQNA. Details: app=1, pc=1269",
      "logic eval error: unavailable App 1234",
      "logic eval error: unavailable Asset 55",
      "logic eval error: unavailable Local State 7+U2S7O4643MXLIGDYAU4R57WTDUPV73S33KT7WAI5PAPLNPKVYNV243TQNA",
      "logic eval error: unavailable Holding 55+U2S7O4643MXLIGDYAU4R57WTDUPV73S33KT7WAI5PAPLNPKVYNV243TQNA",
      "logic eval error: invalid Box reference 0x70",
      "logic eval error: dynamic cost budget exceeded, executing swap (1): local program cost was 700",
      "logic eval error: group fee 2000 too small (needs 1000 more) for 3 inner transactions",
      "txgroup with 3000 fees is less than 4000 (usage=4 * base=1000)",
    ]) expect(RETRYABLE_REJECTION.test(message), message).toBe(true);
  });

  test("does not match a contract that refuses the call", () => {
    expect(RETRYABLE_REJECTION.test('logic eval error: err opcode executed. Details: opcodes=bytec 65 // "ERR:errAnlv"; log; err')).toBe(false);
    expect(RETRYABLE_REJECTION.test("overspend (account X, data {...}, tried to spend {1000})")).toBe(false);
  });
});
