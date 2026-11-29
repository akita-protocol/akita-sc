import { abimethod, Application, Bytes, GlobalState, itxn, itxnCompose, loggedAssert, op, uint64 } from "@algorandfoundation/algorand-typescript";
import { abiCall, Contract } from '@algorandfoundation/algorand-typescript/arc4';
import { getControlledSpendingAccount, rekeyAddress } from "@akita-protocol/plugin/functions";
import { DualStakeGlobalStateKeyAsaID, DualStakeGlobalStateKeyRatePrecision, DualStakePluginGlobalStateKey, DualStakePluginGlobalStateKeyLSTID } from './constants';
import { errNotADualstakeApp, errNotEnoughOfAsa } from './errors';

// CONTRACT IMPORTS
import type { DualStake } from '../../../utils/types/dual-stake';


export class DualStakePlugin extends Contract {

  // GLOBAL STATE ---------------------------------------------------------------------------------

  registry = GlobalState<Application>({ key: DualStakePluginGlobalStateKey })

  // LIFE CYCLE METHODS ---------------------------------------------------------------------------

  @abimethod({ onCreate: 'require' })
  create(registry: uint64): void {
    this.registry.value = Application(registry)
  }

  // DUAL STAKE PLUGIN METHODS --------------------------------------------------------------------

  /**
   * Myth's pool reads its deposit by group position: `mint` first, the ALGO payment right after it, and
   * (when the rate is above 0) the paired ASA transfer after that. `get_rate` runs in its own inner group
   * before them, because no inner call can start while another inner group is open.
   */
  mint(
    wallet: Application,
    rekeyBack: boolean,
    appId: Application,
    amount: uint64
  ): void {
    const sender = getControlledSpendingAccount(wallet)

    this.assertDualStakeApp(appId)

    const rate = abiCall<typeof DualStake.prototype.get_rate>({ sender, appId }).returnValue

    if (rate > 0) {
      // https://docs.myth.finance/dualSTAKE/rate
      const asaID = op.AppGlobal.getExUint64(appId, Bytes(DualStakeGlobalStateKeyAsaID))[0]
      const precision = op.AppGlobal.getExUint64(appId, Bytes(DualStakeGlobalStateKeyRatePrecision))[0]
      const asaAmount: uint64 = op.divw(...op.mulw(amount, rate), precision) + 1

      const [holdings, isOptedIn] = op.AssetHolding.assetBalance(sender, asaID)
      loggedAssert(isOptedIn && holdings >= asaAmount, errNotEnoughOfAsa)

      itxnCompose.begin<typeof DualStake.prototype.mint>({ sender, appId })
      itxnCompose.next(itxn.payment({ sender, receiver: appId.address, amount }))
      itxnCompose.next(
        itxn.assetTransfer({
          sender,
          assetReceiver: appId.address,
          assetAmount: asaAmount,
          xferAsset: asaID,
          rekeyTo: rekeyAddress(rekeyBack, wallet)
        })
      )
      itxnCompose.submit()
      return
    }

    itxnCompose.begin<typeof DualStake.prototype.mint>({ sender, appId })
    itxnCompose.next(
      itxn.payment({
        sender,
        receiver: appId.address,
        amount,
        rekeyTo: rekeyAddress(rekeyBack, wallet)
      })
    )
    itxnCompose.submit()
  }

  /** Myth's `redeem` reads the dualSTAKE token transfer from the transaction right before it. */
  redeem(wallet: Application, rekeyBack: boolean, appId: Application, amount: uint64): void {
    const sender = getControlledSpendingAccount(wallet)

    this.assertDualStakeApp(appId)

    const dualStakeTokenId: uint64 = op.AppGlobal.getExUint64(appId, Bytes(DualStakePluginGlobalStateKeyLSTID))[0]

    itxnCompose.begin(
      itxn.assetTransfer({
        sender,
        assetReceiver: appId.address,
        assetAmount: amount,
        xferAsset: dualStakeTokenId,
      })
    )
    itxnCompose.next<typeof DualStake.prototype.redeem>({
      sender,
      appId,
      rekeyTo: rekeyAddress(rekeyBack, wallet)
    })
    itxnCompose.submit()
  }

  /**
   * Myth's registry and its pools are created by the same account, so a pool is accepted when its
   * creator is the registry's creator. The registry app's own account creates no pools.
   */
  private assertDualStakeApp(appId: Application): void {
    loggedAssert(this.registry.value.creator === appId.creator, errNotADualstakeApp)
  }
}
