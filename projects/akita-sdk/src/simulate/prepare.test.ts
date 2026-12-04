import { describe, expect, test } from "vitest";
import type algosdk from "algosdk";
import { Address } from 'algosdk';
import type { Algodv2 as AlgodClient } from 'algosdk';
import { TransactionComposer } from '@algorandfoundation/algokit-utils/types/composer';
import { Transaction, TransactionType, type TransactionSigner } from 'algosdk';

import { assertPreparedGroupAccepted, prepareGroup, PreparedGroupRejectedError, sendPrepared } from "./prepare";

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

describe("final group check before signing", () => {
  function preparedWith(signer: TransactionSigner) {
    const txns = [payment(), payment()];
    return {
      transactions: txns,
      signers: txns.map(() => signer),
      groupId: "",
      methodCalls: new Map(),
    };
  }

  function simulatingAlgod(failureMessage?: string) {
    const requests: algosdk.modelsv2.SimulateRequest[] = [];
    const algod = {
      simulateTransactions: (request: algosdk.modelsv2.SimulateRequest) => ({
        do: async () => {
          requests.push(request);
          return { txnGroups: [{ txnResults: [], ...(failureMessage ? { failureMessage, failedAt: [1] } : {}) }] };
        },
      }),
    } as unknown as AlgodClient;
    return { algod, requests };
  }

  test("refuses a group the simulator fails, without calling the signer", async () => {
    let signed = false;
    const prepared = preparedWith(async (_group, indexes) => {
      signed = true;
      return indexes.map(() => new Uint8Array([1]));
    });
    const { algod, requests } = simulatingAlgod("transaction X: overspend (account Y, data {_struct:{} Algos:1}, tried to spend {1380000})");

    const error = await assertPreparedGroupAccepted(prepared, algod).catch((caught) => caught);
    expect(error).toBeInstanceOf(PreparedGroupRejectedError);
    expect(error.message).toContain("overspend");
    expect(error.failedAt).toEqual([1]);
    expect(signed).toBe(false);

    // The group is simulated as it will be sent: strict resources, no extra budget.
    expect(requests).toHaveLength(1);
    expect(requests[0].allowEmptySignatures).toBe(true);
    expect(requests[0].allowUnnamedResources).toBe(false);
    expect(requests[0].extraOpcodeBudget ?? 0).toBe(0);
    expect(requests[0].txnGroups[0].txns.map((stxn) => stxn.txn.txID())).toEqual(
      prepared.transactions.map((txn) => txn.txID()),
    );
  });

  test("passes a group the simulator accepts", async () => {
    const prepared = preparedWith(async (_group, indexes) => indexes.map(() => new Uint8Array([1])));
    const { algod } = simulatingAlgod();
    await expect(assertPreparedGroupAccepted(prepared, algod)).resolves.toBeDefined();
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
