import * as algokit from '@algorandfoundation/algokit-utils';
import { algorandFixture } from '@algorandfoundation/algokit-utils/testing';
import { TransactionSignerAccount } from '@algorandfoundation/algokit-utils/types/account';
import { beforeAll, describe, expect, test } from 'vitest';
import { CallerType, newWallet, PayPluginSDK, WalletSDK } from 'akita-sdk/wallet';
import { AkitaUniverse, buildAkitaUniverse } from '../../../tests/fixtures/dao';

algokit.Config.configure({ populateAppCallResources: true });

const fixture = algorandFixture();

/**
 * The account that signs a plugin call needs ALGO only for the fees the group really pays, plus
 * one group's worst case (272 × minFee) while the group is simulated, never 272 × minFee for each
 * app call in it.
 */
describe('A lean caller can use plugins', () => {
  let akitaUniverse: AkitaUniverse;
  let algorand: algokit.AlgorandClient;
  let admin: TransactionSignerAccount;
  let wallet: WalletSDK;
  let payPluginSdk: PayPluginSDK;

  beforeAll(async () => {
    await fixture.newScope();
    algorand = fixture.context.algorand;
    const dispenser = await algorand.account.dispenserFromEnvironment();
    const deployer = await fixture.context.generateAccount({ initialFunds: algokit.microAlgos(2_000_000_000) });
    await algorand.account.ensureFunded(deployer.addr, dispenser.addr, (2000).algo());
    const funder = await fixture.context.generateAccount({ initialFunds: (100).algo() });

    akitaUniverse = await buildAkitaUniverse({ fixture, sender: deployer.addr, signer: deployer.signer, apps: {} });
    payPluginSdk = akitaUniverse.payPlugin;

    // An admin key funded the way a new account's keys would be: its minimum plus a small float.
    admin = await fixture.context.generateAccount({ initialFunds: algokit.microAlgos(500_000) });

    wallet = await newWallet({
      algorand,
      factoryParams: { appId: akitaUniverse.walletFactory.appId, defaultSender: funder.addr, defaultSigner: funder.signer },
      sender: funder.addr,
      signer: funder.signer,
      admin: admin.addr.toString(),
      nickname: 'Lean admin',
    });
    await wallet.client.appClient.fundAppAccount({ sender: funder.addr, signer: funder.signer, amount: (20).algo() });
    await wallet.addPlugin({ sender: admin.addr, signer: admin.signer, client: payPluginSdk, callerType: CallerType.Admin });
  });

  test('a plugin call with inner payments simulates and sends from a 0.5 ALGO admin', async () => {
    const receivers = await Promise.all([1, 2, 3, 4].map(() => fixture.context.generateAccount({ initialFunds: (1).algo() })));
    const before = (await algorand.account.getInformation(admin.addr)).balance.microAlgo;

    await wallet.usePlugin({
      sender: admin.addr,
      signer: admin.signer,
      callerType: CallerType.Admin,
      calls: [payPluginSdk.pay({
        payments: receivers.map((receiver) => ({ receiver: receiver.addr.toString(), asset: 0n, amount: 100_000n })),
      })],
    });

    for (const receiver of receivers) {
      expect((await algorand.account.getInformation(receiver.addr)).balance.microAlgo).toBe(1_100_000n);
    }
    // Only the fees the group really needed left the admin.
    const spent = before - (await algorand.account.getInformation(admin.addr)).balance.microAlgo;
    expect(spent).toBeLessThan(50_000n);
  });

  test('a 0.3 ALGO hot key on a fee-covering grant pays nothing, with consolidated fees', async () => {
    const hotKey = await fixture.context.generateAccount({ initialFunds: algokit.microAlgos(300_000) });
    await wallet.addPlugin({ sender: admin.addr, signer: admin.signer, client: payPluginSdk, callerType: CallerType.Other, caller: hotKey.addr.toString(), coverFees: true });
    const receiver = await fixture.context.generateAccount({ initialFunds: (1).algo() });
    const before = (await algorand.account.getInformation(hotKey.addr)).balance.microAlgo;

    await wallet.usePlugin({
      sender: hotKey.addr,
      signer: hotKey.signer,
      consolidateFees: true,
      calls: [payPluginSdk.pay({ payments: [{ receiver: receiver.addr.toString(), asset: 0n, amount: 100_000n }] })],
    });

    expect((await algorand.account.getInformation(receiver.addr)).balance.microAlgo).toBe(1_100_000n);
    // every fee sat on the rekey call and the wallet paid it back
    expect((await algorand.account.getInformation(hotKey.addr)).balance.microAlgo).toBe(before);
  });

  test('a 0.3 ALGO hot key can draw ALGO from an escrow allowance on a fee-covering grant', async () => {
    const hotKey = await fixture.context.generateAccount({ initialFunds: algokit.microAlgos(300_000) });
    const escrow = 'hot';
    await wallet.addPlugin({
      sender: admin.addr,
      signer: admin.signer,
      client: payPluginSdk,
      callerType: CallerType.Other,
      caller: hotKey.addr.toString(),
      escrow,
      coverFees: true,
      allowances: [{ type: 'flat', asset: 0n, amount: 1_000_000n }],
    });
    const receiver = await fixture.context.generateAccount({ initialFunds: (1).algo() });
    const before = (await algorand.account.getInformation(hotKey.addr)).balance.microAlgo;

    // An ALGO funds request on a fee-covering grant: the SDK simulates with the request raised by
    // 272 × minFee (the most the wallet may reimburse) and lowers it to the real fees before sending.
    await wallet.usePlugin({
      sender: hotKey.addr,
      signer: hotKey.signer,
      escrow,
      fundsRequest: [{ asset: 0n, amount: 100_000n }],
      calls: [payPluginSdk.pay({ payments: [{ receiver: receiver.addr.toString(), asset: 0n, amount: 100_000n }] })],
    });

    expect((await algorand.account.getInformation(receiver.addr)).balance.microAlgo).toBe(1_100_000n);
    expect((await algorand.account.getInformation(hotKey.addr)).balance.microAlgo).toBe(before);
  });
});
