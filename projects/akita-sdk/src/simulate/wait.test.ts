import { describe, expect, test } from 'vitest';
import type { Algodv2 } from 'algosdk';

import { waitForGroupConfirmation } from './prepare';

type Answer = { confirmedRound?: bigint; poolError?: string } | 'missing';

/**
 * An algod whose chain advances one block per `statusAfterBlock`, and whose pending lookups answer
 * from `answers` in turn (the last answer repeats).
 */
function fakeAlgod(answers: Answer[], startRound = 100n) {
  let round = startRound;
  let lookups = 0;
  let blocksWaited = 0;
  const algod = {
    status: () => ({ do: async () => ({ lastRound: round }) }),
    statusAfterBlock: (after: number) => ({
      do: async () => {
        blocksWaited += 1;
        round = BigInt(after) + 1n;
        return { lastRound: round };
      },
    }),
    pendingTransactionInformation: () => ({
      do: async () => {
        const answer = answers[Math.min(lookups, answers.length - 1)];
        lookups += 1;
        if (answer === 'missing') throw Object.assign(new Error('Network request error. Received status 404'), { name: 'URLTokenBaseHTTPError' });
        return { poolError: '', ...answer };
      },
    }),
  };
  return { algod: algod as unknown as Algodv2, stats: () => ({ lookups, blocksWaited, round }) };
}

describe('waitForGroupConfirmation', () => {
  test('a node that has not seen the transaction yet does not use up the wait', async () => {
    // Ten "not found" answers in a row ended AlgoKit's 10-round wait without a single block passing.
    const { algod, stats } = fakeAlgod([...Array(12).fill('missing'), { confirmedRound: 113n }]);
    const confirmed = await waitForGroupConfirmation(algod, 'TX', { waitRounds: 20, lastValid: 1_000n });
    expect(confirmed.confirmedRound).toBe(113n);
    expect(stats().blocksWaited).toBe(12);
  });

  test('a pending transaction waits block by block until it confirms', async () => {
    const { algod } = fakeAlgod([{}, {}, { confirmedRound: 102n }]);
    await expect(waitForGroupConfirmation(algod, 'TX')).resolves.toMatchObject({ confirmedRound: 102n });
  });

  test('a pool error ends the wait at once', async () => {
    const { algod, stats } = fakeAlgod([{ poolError: 'logic eval error' }]);
    await expect(waitForGroupConfirmation(algod, 'TX')).rejects.toThrow('was rejected; pool error: logic eval error');
    expect(stats().blocksWaited).toBe(0);
  });

  test('gives up after the given number of blocks, saying until when it can still confirm', async () => {
    const { algod, stats } = fakeAlgod(['missing'], 100n);
    await expect(waitForGroupConfirmation(algod, 'TX', { waitRounds: 10, lastValid: 1_000n })).rejects.toThrow(
      'not confirmed after 10 rounds; it can still confirm until round 1000',
    );
    expect(stats().blocksWaited).toBe(10);
  });

  test('a transaction past its last valid round is reported as expired', async () => {
    const { algod, stats } = fakeAlgod(['missing'], 100n);
    await expect(waitForGroupConfirmation(algod, 'TX', { waitRounds: 50, lastValid: 103n })).rejects.toThrow(
      'expired at round 103 without confirming',
    );
    expect(stats().round).toBe(105n);
  });
});
