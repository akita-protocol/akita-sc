import { Account, Application, Asset, bytes, GlobalState, itxn } from '@algorandfoundation/algorand-typescript'
import { abiCall, abimethod, Contract } from '@algorandfoundation/algorand-typescript/arc4'
import { getControlledSpendingAccount, rekeyAddress } from '@akita-protocol/plugin/functions'
import { KennelConfig } from '../../../omnigem-kennel/types'

// CONTRACT IMPORTS
import type { OmnigemKennel } from '../../../omnigem-kennel/contract.algo'

/**
 * Publishes Omnigem pictures from the DAO wallet, whose `collections` escrow manages every Omnigem.
 *
 * `publish` and `configure` are for different callers: grant the art server `publish` on the escrow
 * only, and leave `configure` to DAO proposals.
 */
export class OmnigemPlugin extends Contract {

  kennel = GlobalState<Application>({ key: 'kennel' })

  @abimethod({ onCreate: 'require' })
  create(kennel: Application): void {
    this.kennel.value = kennel
  }

  /**
   * Point an Omnigem at new metadata (ARC-19: the reserve address holds the CID). The Kennel refuses
   * any Omnigem without a picture due, and `traits` other than its current ones. The manager, freeze and
   * clawback addresses stay as they are.
   */
  publish(wallet: Application, rekeyBack: boolean, asset: Asset, traits: bytes<9>, reserve: Account): void {
    const sender = getControlledSpendingAccount(wallet)

    abiCall<typeof OmnigemKennel.prototype.markPublished>({ appId: this.kennel.value, args: [asset, traits] })

    itxn
      .assetConfig({
        sender,
        configAsset: asset,
        manager: asset.manager,
        reserve,
        freeze: asset.freeze,
        clawback: asset.clawback,
        rekeyTo: rekeyAddress(rekeyBack, wallet),
      })
      .submit()
  }

  /** Change the Kennel's prices, roles or pause. The Kennel accepts it only from the DAO wallet itself. */
  configure(wallet: Application, rekeyBack: boolean, config: KennelConfig, cardUrl: string): void {
    const sender = getControlledSpendingAccount(wallet)

    abiCall<typeof OmnigemKennel.prototype.setConfig>({
      sender,
      appId: this.kennel.value,
      args: [config, cardUrl],
      rekeyTo: rekeyAddress(rekeyBack, wallet),
    })
  }
}
