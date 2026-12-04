import { describe, expect, test } from "vitest";
import type algosdk from "algosdk";
import { Address } from 'algosdk';
import type { Algodv2 as AlgodClient } from 'algosdk';
import { TransactionComposer } from '@algorandfoundation/algokit-utils/types/composer';
import { assignGroupID, encodeMsgpack, SignedTransaction, Transaction, TransactionType, type TransactionSigner } from 'algosdk';

import { prepareGroup, SignerChangedTransactionError, sendPrepared } from "./prepare";

const address = (fill: number) => new Address(new Uint8Array(32).fill(fill));

function payment(): Transaction {
  return new Transaction({ type: TransactionType.pay, sender: address(1), paymentParams: {
      receiver: address(2),
      amount: 1n,
    }, suggestedParams: { flatFee: true, fee: 0n, minFee: 1000n, fee: 1_000n, firstValid: 1n, lastValid: 1_001n } });
}

function groupWithSigners(signers: TransactionSigner[]): TransactionComposer {
  const composer = new TransactionComposer({
    algod: nativeAlgod({} as AlgodClient),
    getSigner: () => signers[0],
    getSuggestedParams: async () => ({
      consensusVersion: "test",
      fee: 1n,
      minFee: 1_000n,
      genesisHash: new Uint8Array(32),
      genesisID: "test-v1",
      flatFee: true,
      firstValid: 1n,
      lastValid: 1_001n,
    }),
  });

  for (const signer of signers) composer.addTransaction(payment(), signer);
  return composer;
}

describe("prepared signer batching", () => {
  test("invokes one shared signer once with every owned transaction index", async () => {
    const stop = new Error("stop before submission");
    const calls: number[][] = [];
    const groupLengths: number[] = [];
    const signer: TransactionSigner = async (txnGroup, indexesToSign) => {
      groupLengths.push(txnGroup.length);
      calls.push([...indexesToSign]);
      throw stop;
    };

    const prepared = await prepareGroup(
      groupWithSigners([signer, signer, signer]),
    );

    expect(new Set(prepared.signers).size).toBe(1);
    await expect(
      sendPrepared(prepared, {} as AlgodClient),
    ).rejects.toBe(stop);
    expect(calls).toEqual([[0, 1, 2]]);
    expect(groupLengths).toEqual([3]);
  });

  test("keeps genuinely different signers in separate batches", async () => {
    const stop = new Error("stop before submission");
    const firstCalls: number[][] = [];
    const secondCalls: number[][] = [];
    const firstSigner: TransactionSigner = async (_txnGroup, indexesToSign) => {
      firstCalls.push([...indexesToSign]);
      return indexesToSign.map(() => new Uint8Array([1]));
    };
    const secondSigner: TransactionSigner = async (_txnGroup, indexesToSign) => {
      secondCalls.push([...indexesToSign]);
      throw stop;
    };

    const prepared = await prepareGroup(
      groupWithSigners([firstSigner, secondSigner, firstSigner]),
    );

    expect(new Set(prepared.signers).size).toBe(2);
    await expect(
      sendPrepared(prepared, {} as AlgodClient),
    ).rejects.toBe(stop);
    expect(firstCalls).toEqual([[0, 2]]);
    expect(secondCalls).toEqual([[1]]);
  });

  test("uses one explicit signer override for the entire group", async () => {
    const originalSigner: TransactionSigner = async () => [];
    const overrideSigner: algosdk.TransactionSigner = async () => [];

    const prepared = await prepareGroup(
      groupWithSigners([originalSigner, originalSigner, originalSigner]),
      { signer: overrideSigner },
    );

    expect(prepared.signers).toEqual([
      overrideSigner,
      overrideSigner,
      overrideSigner,
    ]);
  });
});

describe("signed transactions are checked against the prepared group", () => {
  function grouped(): Transaction[] {
    const txns = [
      payment(),
      new Transaction({
        type: TransactionType.appl,
        sender: address(1),
        appCallParams: { appIndex: 7n, onComplete: 0, access: [{ appIndex: 9n }, {}, {}] },
        suggestedParams: { flatFee: true, minFee: 1000n, fee: 1_000n, firstValid: 1n, lastValid: 1_001n, genesisHash: new Uint8Array(32) },
      }),
    ];
    return assignGroupID(txns);
  }

  function prepared(transactions: Transaction[], signer: TransactionSigner) {
    return { transactions, signers: transactions.map(() => signer), groupId: "", methodCalls: new Map() };
  }

  function recordingAlgod() {
    const sent: Uint8Array[][] = [];
    const stop = new Error("stop after submission");
    const algod = {
      sendRawTransaction: (blobs: Uint8Array[]) => ({
        do: async () => {
          sent.push(blobs);
          throw stop;
        },
      }),
    } as unknown as AlgodClient;
    return { algod, sent, stop };
  }

  const envelope = (txn: Transaction) => encodeMsgpack(new SignedTransaction({ txn, sig: new Uint8Array(64) }));

  test("sends a group whose signer returned the transactions it was given", async () => {
    const transactions = grouped();
    const { algod, sent, stop } = recordingAlgod();
    const signer: TransactionSigner = async (group, indexes) => indexes.map((index) => envelope(group[index]));

    await expect(sendPrepared(prepared(transactions, signer), algod)).rejects.toBe(stop);
    expect(sent).toHaveLength(1);
  });

  test("refuses to send when a signer dropped a field from a transaction", async () => {
    const transactions = grouped();
    const { algod, sent } = recordingAlgod();
    // Re-encodes the app call without its empty access references, as a
    // converting signer does. The group ID no longer matches the transaction.
    const signer: TransactionSigner = async (group, indexes) => indexes.map((index) => {
      const txn = group[index];
      if (txn.type !== TransactionType.appl) return envelope(txn);
      const changed = new Transaction({
        type: TransactionType.appl,
        sender: txn.sender,
        appCallParams: { appIndex: 7n, onComplete: 0, access: [{ appIndex: 9n }] },
        suggestedParams: { flatFee: true, minFee: 1000n, fee: txn.fee, firstValid: txn.firstValid, lastValid: txn.lastValid, genesisHash: txn.genesisHash! },
      });
      changed.group = txn.group;
      return envelope(changed);
    });

    const error = await sendPrepared(prepared(transactions, signer), algod).catch((caught) => caught);
    expect(error).toBeInstanceOf(SignerChangedTransactionError);
    expect(error.index).toBe(1);
    expect(error.expectedTxId).toBe(transactions[1].txID());
    expect(error.message).toContain("signer changed transaction 1");
    expect(sent).toHaveLength(0);
  });

  test("leaves a blob it cannot decode for algod to judge", async () => {
    const transactions = grouped();
    const { algod, sent, stop } = recordingAlgod();
    const signer: TransactionSigner = async (_group, indexes) => indexes.map(() => new Uint8Array([1]));

    await expect(sendPrepared(prepared(transactions, signer), algod)).rejects.toBe(stop);
    expect(sent).toHaveLength(1);
  });
});

// Network fixtures use the same request-builder interface as Algodv2.
function nativeAlgod(client: any): any {
  return new Proxy(client, { get(target, key, receiver) {
    if (key !== 'simulateTransactions') return Reflect.get(target, key, receiver);
    return (request: any) => ({ do: async () => {
      const response = await target.simulateTransactions(request);
      const resources = (r: any) => r && ({ ...r, boxes: r.boxes?.map((b: any) => ({ app: b.appIndex, name: b.name })), appLocals: r.appLocals?.map((l: any) => ({ app: l.appIndex, account: l.address })), assetHoldings: r.assetHoldings?.map((h: any) => ({ asset: h.assetIndex, account: h.address })) });
      for (const group of response.txnGroups) {
        group.unnamedResourcesAccessed = resources(group.unnamedResourcesAccessed);
        for (const [i, result] of group.txnResults.entries()) {
          result.unnamedResourcesAccessed = resources(result.unnamedResourcesAccessed);
          result.txnResult.txn ??= request.txnGroups[0].txns[i];
        }
      }
      return response;
    } });
  } });
}
