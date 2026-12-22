import { Account, Application, Global, itxn, uint64 } from '@algorandfoundation/algorand-typescript'
import { abiCall, Contract } from '@algorandfoundation/algorand-typescript/arc4'
import { getControlledSpendingAccount, rekeyAddress } from '@akita-protocol/plugin/functions'
import { AirdropPayout, AirdropSchedule, AirdropWeightRule, AirdropWindows } from '../../../interval-airdrop/types'

// CONTRACT IMPORTS
import type { IntervalAirdrop } from '../../../interval-airdrop/contract.algo'

/**
 * Lets an ARC-58 wallet, or one of its escrows, fund and administer an IntervalAirdrop program: the admin
 * of a program is the account that acts here (the escrow when the grant names one). Install it on a DAO
 * wallet only as a grant that needs execution keys, so every use is a group a vote approved: `fund` and
 * `withdraw` move the escrow's assets.
 */
export class IntervalAirdropPlugin extends Contract {

  /** Send `amount` of `asset` (0 = ALGO) from the wallet to the program. */
  fund(wallet: Application, rekeyBack: boolean, airdrop: uint64, asset: uint64, amount: uint64): void {
    const sender = getControlledSpendingAccount(wallet)
    const receiver = Application(airdrop).address
    if (asset === 0) {
      itxn.payment({ sender, receiver, amount, rekeyTo: rekeyAddress(rekeyBack, wallet) }).submit()
      return
    }
    itxn.assetTransfer({ sender, assetReceiver: receiver, xferAsset: asset, assetAmount: amount, rekeyTo: rekeyAddress(rekeyBack, wallet) }).submit()
  }

  /** Opt the program in to `asset`, paying its minimum balance from the wallet. */
  optIn(wallet: Application, rekeyBack: boolean, airdrop: uint64, asset: uint64): void {
    const sender = getControlledSpendingAccount(wallet)
    abiCall<typeof IntervalAirdrop.prototype.optIn>({
      sender,
      appId: airdrop,
      args: [itxn.payment({ sender, receiver: Application(airdrop).address, amount: Global.assetOptInMinBalance }), asset],
      rekeyTo: rekeyAddress(rekeyBack, wallet),
    })
  }

  setSchedule(wallet: Application, rekeyBack: boolean, airdrop: uint64, schedule: AirdropSchedule): void {
    const sender = getControlledSpendingAccount(wallet)
    abiCall<typeof IntervalAirdrop.prototype.setSchedule>({ sender, appId: airdrop, args: [schedule], rekeyTo: rekeyAddress(rekeyBack, wallet) })
  }

  setWindows(wallet: Application, rekeyBack: boolean, airdrop: uint64, windows: AirdropWindows): void {
    const sender = getControlledSpendingAccount(wallet)
    abiCall<typeof IntervalAirdrop.prototype.setWindows>({ sender, appId: airdrop, args: [windows], rekeyTo: rekeyAddress(rekeyBack, wallet) })
  }

  setWeightRule(wallet: Application, rekeyBack: boolean, airdrop: uint64, weightRule: AirdropWeightRule): void {
    const sender = getControlledSpendingAccount(wallet)
    abiCall<typeof IntervalAirdrop.prototype.setWeightRule>({ sender, appId: airdrop, args: [weightRule], rekeyTo: rekeyAddress(rekeyBack, wallet) })
  }

  setPayouts(wallet: Application, rekeyBack: boolean, airdrop: uint64, payouts: AirdropPayout[]): void {
    const sender = getControlledSpendingAccount(wallet)
    abiCall<typeof IntervalAirdrop.prototype.setPayouts>({ sender, appId: airdrop, args: [payouts], rekeyTo: rekeyAddress(rekeyBack, wallet) })
  }

  setPaused(wallet: Application, rekeyBack: boolean, airdrop: uint64, paused: boolean): void {
    const sender = getControlledSpendingAccount(wallet)
    abiCall<typeof IntervalAirdrop.prototype.setPaused>({ sender, appId: airdrop, args: [paused], rekeyTo: rekeyAddress(rekeyBack, wallet) })
  }

  setAdmin(wallet: Application, rekeyBack: boolean, airdrop: uint64, admin: Account): void {
    const sender = getControlledSpendingAccount(wallet)
    abiCall<typeof IntervalAirdrop.prototype.setAdmin>({ sender, appId: airdrop, args: [admin], rekeyTo: rekeyAddress(rekeyBack, wallet) })
  }

  /** Withdraw up to the program's free balance of `asset` back to the wallet. */
  withdraw(wallet: Application, rekeyBack: boolean, airdrop: uint64, asset: uint64, amount: uint64): void {
    const sender = getControlledSpendingAccount(wallet)
    abiCall<typeof IntervalAirdrop.prototype.withdraw>({ sender, appId: airdrop, args: [asset, amount], rekeyTo: rekeyAddress(rekeyBack, wallet) })
  }
}
