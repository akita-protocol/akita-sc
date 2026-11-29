import * as algokit from '@algorandfoundation/algokit-utils';
import { algorandFixture } from '@algorandfoundation/algokit-utils/testing';
import { SigningAccount, TransactionSignerAccount } from '@algorandfoundation/algokit-utils/types/account';
import { beforeAll, beforeEach, describe, expect, test } from 'vitest';
import { DualStakePluginSDK, newWallet, OptInPluginSDK, WalletSDK, CallerType } from 'akita-sdk/wallet';
import { AkitaUniverse, buildAkitaUniverse } from '../../../../tests/fixtures/dao';
import { deployDualStakePlugin } from '../../../../tests/fixtures/plugins/dual-stake';
import { MockDualStakeClient, MockDualStakeFactory } from '../../../artifacts/mocks/dual-stake/MockDualStakeClient';
import { errNotADualstakeApp, errNotEnoughOfAsa } from './errors';

algokit.Config.configure({ populateAppCallResources: true });

const fixture = algorandFixture();

const RATE_PRECISION = 10_000_000_000n;

describe('DualStake plugin contract', () => {
  let deployer: TransactionSignerAccount;
  let user: TransactionSignerAccount;
  let akitaUniverse: AkitaUniverse;
  let dispenser: TransactionSignerAccount & { account: SigningAccount };
  let algorand: algokit.AlgorandClient;
  let wallet: WalletSDK;
  let optInPluginSdk: OptInPluginSDK;
  let dualStakePluginSdk: DualStakePluginSDK;
  let pool: MockDualStakeClient;
  let pairedAsset: bigint;
  let dualStakeAsset: bigint;

  const holding = async (address: string, asset: bigint) =>
    (await algorand.asset.getAccountInformation(address, asset)).balance;

  /** A dualSTAKE pool with Myth's group rules, created by `creator`, paired with `asset`. */
  const newPool = async (creator: TransactionSignerAccount, asset: bigint) => {
    const { appClient } = await algorand.client
      .getTypedAppFactory(MockDualStakeFactory, { defaultSender: creator.addr, defaultSigner: creator.signer })
      .send.create.bare();
    await appClient.appClient.fundAppAccount({ amount: algokit.microAlgos(1_000_000) });
    await appClient.send.bootstrap({ args: { asa: asset }, extraFee: algokit.microAlgos(2_000) });
    return appClient;
  };

  beforeAll(async () => {
    await fixture.newScope();
    algorand = fixture.context.algorand;
    dispenser = await algorand.account.dispenserFromEnvironment();

    const ctx = fixture.context;
    deployer = await ctx.generateAccount({ initialFunds: algokit.microAlgos(2_000_000_000) });
    user = await ctx.generateAccount({ initialFunds: algokit.microAlgos(500_000_000) });

    await algorand.account.ensureFunded(deployer.addr, dispenser.addr, (2000).algo());
    await algorand.account.ensureFunded(user.addr, dispenser.addr, (500).algo());

    akitaUniverse = await buildAkitaUniverse({
      fixture,
      sender: deployer.addr,
      signer: deployer.signer,
      apps: {},
    });

    wallet = await newWallet({
      algorand,
      factoryParams: {
        appId: akitaUniverse.walletFactory.appId,
        defaultSender: user.addr,
        defaultSigner: user.signer,
      },
      sender: user.addr,
      signer: user.signer,
      nickname: 'Test Wallet',
    });

    // Myth's registry and its pools share a creator, so any app the deployer creates stands in for the registry.
    const { assetId } = await algorand.send.assetCreate({ sender: deployer.addr, signer: deployer.signer, total: 10n ** 15n, decimals: 6, assetName: 'Paired' });
    pairedAsset = assetId;
    const registry = await newPool(deployer, pairedAsset);
    pool = await newPool(deployer, pairedAsset);
    dualStakeAsset = (await pool.state.global.lstId())!;

    dualStakePluginSdk = await deployDualStakePlugin({
      fixture,
      sender: deployer.addr,
      signer: deployer.signer,
      args: { registry: registry.appId },
    });
    optInPluginSdk = akitaUniverse.optInPlugin;

    const mbr = await wallet.getMbr({ escrow: '', methodCount: 0n, plugin: '', groups: 0n });
    await wallet.client.appClient.fundAppAccount({ amount: algokit.microAlgo(mbr.plugins * 2n + 100_000_000n) });
    await wallet.addPlugin({ client: optInPluginSdk, callerType: CallerType.Global });
    await wallet.addPlugin({ client: dualStakePluginSdk, callerType: CallerType.Global });
    await wallet.usePlugin({ callerType: CallerType.Global, calls: [optInPluginSdk.optIn({ assets: [pairedAsset, dualStakeAsset] })] });
  });

  beforeEach(fixture.newScope);

  test('mint at rate 0 sends only ALGO, in the order the pool reads it', async () => {
    expect((await pool.send.getRate()).return).toBe(0n);
    const walletAddress = wallet.client.appAddress.toString();

    await wallet.usePlugin({
      callerType: CallerType.Global,
      calls: [dualStakePluginSdk.mint({ appId: pool.appId, amount: 2_000_000n })],
    });

    expect(await holding(walletAddress, dualStakeAsset)).toBe(2_000_000n);
    expect(await pool.state.global.staked()).toBe(2_000_000n);
  });

  test('mint at a rate above 0 also sends the paired ASA the rate asks for', async () => {
    const walletAddress = wallet.client.appAddress.toString();
    await algorand.send.assetTransfer({ sender: deployer.addr, signer: deployer.signer, receiver: pool.appAddress, assetId: pairedAsset, amount: 80_000_000n });
    await algorand.send.assetTransfer({ sender: deployer.addr, signer: deployer.signer, receiver: walletAddress, assetId: pairedAsset, amount: 100_000_000n });

    const rate = (await pool.send.getRate()).return;
    expect(rate).toBe(RATE_PRECISION * 40n);
    const before = await holding(walletAddress, pairedAsset);

    await wallet.usePlugin({
      callerType: CallerType.Global,
      calls: [dualStakePluginSdk.mint({ appId: pool.appId, amount: 1_000_000n })],
    });

    expect(before - (await holding(walletAddress, pairedAsset))).toBe((1_000_000n * rate) / RATE_PRECISION + 1n);
    expect(await holding(walletAddress, dualStakeAsset)).toBe(3_000_000n);
  });

  test('mint refuses when the wallet holds too little of the paired ASA', async () => {
    await expect(wallet.usePlugin({
      callerType: CallerType.Global,
      calls: [dualStakePluginSdk.mint({ appId: pool.appId, amount: 10_000_000n })],
    })).rejects.toThrow(errNotEnoughOfAsa);
  });

  test('redeem sends the dualSTAKE token right before the redeem call', async () => {
    const walletAddress = wallet.client.appAddress.toString();
    const tokensBefore = await holding(walletAddress, dualStakeAsset);

    await wallet.usePlugin({
      callerType: CallerType.Global,
      calls: [dualStakePluginSdk.redeem({ appId: pool.appId, amount: 1_000_000n })],
    });

    expect(tokensBefore - (await holding(walletAddress, dualStakeAsset))).toBe(1_000_000n);
    expect(await pool.state.global.staked()).toBe(2_000_000n);
  });

  test('mint and redeem reject a pool another account created', async () => {
    const stranger = await newPool(user, pairedAsset);
    for (const call of [
      dualStakePluginSdk.mint({ appId: stranger.appId, amount: 1_000_000n }),
      dualStakePluginSdk.redeem({ appId: stranger.appId, amount: 1_000_000n }),
    ]) {
      await expect(wallet.usePlugin({ callerType: CallerType.Global, calls: [call] })).rejects.toThrow(errNotADualstakeApp);
    }
  });

  test('mint rejects apps that are not dualSTAKE pools', async () => {
    await expect(wallet.usePlugin({
      callerType: CallerType.Global,
      calls: [dualStakePluginSdk.mint({ appId: wallet.client.appId, amount: 1_000_000n })],
    })).rejects.toThrow(errNotADualstakeApp);
  });
});
