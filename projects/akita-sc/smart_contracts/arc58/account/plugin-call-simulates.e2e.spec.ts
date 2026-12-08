import * as algokit from '@algorandfoundation/algokit-utils';
import { algorandFixture } from '@algorandfoundation/algokit-utils/testing';
import algosdk from 'algosdk';
import { beforeAll, describe, expect, test } from 'vitest';
import { CallerType, newWallet, WalletSDK } from 'akita-sdk/wallet';
import { buildAkitaUniverse } from '../../../tests/fixtures/dao';

// Resource discovery used to simulate the wallet's app calls without Access lists. algod shares
// a called app's address with the whole group only for such calls, so discovery never reported
// the wallet's own address that the Pay plugin reads; once the calls were packed with Access
// lists the strict check failed and a repair round ran 3 more simulates. Discovery now runs the
// calls in Access mode, so a plugin call is one discovery simulate and one strict check.
algokit.Config.configure({ populateAppCallResources: true });
const fixture = algorandFixture();
let wallet: WalletSDK;
let universe: any;
let algorand: algokit.AlgorandClient;

beforeAll(async () => {
  await fixture.newScope();
  algorand = fixture.context.algorand;
  const dispenser = await algorand.account.dispenserFromEnvironment();
  const deployer = await fixture.context.generateAccount({ initialFunds: algokit.microAlgos(2_000_000_000) });
  await algorand.account.ensureFunded(deployer.addr, dispenser.addr, (2000).algo());
  universe = await buildAkitaUniverse({ fixture, sender: deployer.addr, signer: deployer.signer, apps: {} });
  const admin = await fixture.context.generateAccount({ initialFunds: (100).algo() });
  wallet = await newWallet({
    algorand,
    factoryParams: { appId: universe.walletFactory.appId, defaultSender: admin.addr, defaultSigner: admin.signer },
    sender: admin.addr,
    signer: admin.signer,
    nickname: 'simulates',
  });
  await wallet.client.appClient.fundAppAccount({ amount: (20).algo() });
  await wallet.addPlugin({ client: universe.payPlugin, callerType: CallerType.Admin });
});

/** Counts the group simulates (more than one transaction) made while `run` executes. */
async function countGroupSimulates(run: () => Promise<unknown>): Promise<{ groups: number; failed: number }> {
  const algod = algorand.client.algod as any;
  const original = algod.simulateTransactions;
  let groups = 0;
  let failed = 0;
  algod.simulateTransactions = (request: algosdk.modelsv2.SimulateRequest) => {
    const call = original.call(algod, request);
    const send = call.do.bind(call);
    call.do = async (...args: unknown[]) => {
      const response = await send(...args);
      if (request.txnGroups[0].txns.length > 1) {
        groups += 1;
        if (response.txnGroups[0].failureMessage) failed += 1;
      }
      return response;
    };
    return call;
  };
  try {
    await run();
  } finally {
    algod.simulateTransactions = original;
  }
  return { groups, failed };
}

describe('plugin call simulates', () => {
  for (const receiverCount of [1, 2, 4]) {
    test(`a Pay plugin call to ${receiverCount} receiver(s) simulates its group twice`, async () => {
      const receivers = await Promise.all(
        Array.from({ length: receiverCount }, () => fixture.context.generateAccount({ initialFunds: (1).algo() })),
      );
      const counts = await countGroupSimulates(() =>
        wallet.usePlugin({
          callerType: CallerType.Admin,
          calls: [universe.payPlugin.pay({
            payments: receivers.map((receiver) => ({ receiver: receiver.addr.toString(), asset: 0n, amount: 100_000n })),
          })],
        }),
      );
      expect(counts).toEqual({ groups: 2, failed: 0 });
      for (const receiver of receivers) {
        const info = await algorand.account.getInformation(receiver.addr);
        expect(info.balance.microAlgo).toBe(1_100_000n);
      }
    });
  }
});
