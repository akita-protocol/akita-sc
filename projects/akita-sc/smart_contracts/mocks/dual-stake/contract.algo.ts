import { Asset, assert, Global, GlobalState, gtxn, itxn, op, TransactionType, Txn, uint64 } from '@algorandfoundation/algorand-typescript'
import { Contract } from '@algorandfoundation/algorand-typescript/arc4'

/**
 * Test-only dualSTAKE pool with Myth's group rules (MainNet pool 2972884762): `mint` reads the ALGO
 * payment at its own index + 1 and, when the rate is above 0, the paired ASA transfer at + 2.
 * `redeem` reads the dualSTAKE token transfer at its own index - 1. Rate and fee handling are simplified.
 */
export class MockDualStake extends Contract {
  asaId = GlobalState<uint64>({ key: 'asa_id' })
  lstId = GlobalState<uint64>({ key: 'lst_id' })
  ratePrecision = GlobalState<uint64>({ key: 'rate_precision' })
  staked = GlobalState<uint64>({ key: 'staked' })

  bootstrap(asa: Asset): void {
    assert(Txn.sender === Global.creatorAddress)
    this.asaId.value = asa.id
    this.ratePrecision.value = 10_000_000_000
    this.staked.value = 0
    itxn.assetTransfer({ assetReceiver: Global.currentApplicationAddress, xferAsset: asa, assetAmount: 0 }).submit()
    this.lstId.value = itxn
      .assetConfig({ total: 1_000_000_000_000_000, decimals: 6, unitName: 'dsMOCK', assetName: 'Mock dualSTAKE' })
      .submit().createdAsset.id
  }

  get_rate(): uint64 {
    return this.rate()
  }

  mint(): void {
    const payment = gtxn.Transaction(Txn.groupIndex + 1)
    assert(payment.type === TransactionType.Payment, 'ERR PAY')
    assert(payment.receiver === Global.currentApplicationAddress, 'ERR PAY')
    assert(payment.amount >= 1_000_000, 'ERR MIN AMT')

    const rate = this.rate()
    if (rate > 0) {
      const deposit = gtxn.Transaction(Txn.groupIndex + 2)
      assert(deposit.type === TransactionType.AssetTransfer, 'ERR PAY')
      assert(deposit.assetReceiver === Global.currentApplicationAddress, 'ERR PAY')
      assert(deposit.xferAsset.id === this.asaId.value, 'ERR AID')
      const required: uint64 = op.divw(...op.mulw(payment.amount, rate), this.ratePrecision.value) + 1
      assert(deposit.assetAmount >= required, 'ERR RATE')
    }

    this.staked.value += payment.amount
    itxn.assetTransfer({ assetReceiver: Txn.sender, xferAsset: this.lstId.value, assetAmount: payment.amount }).submit()
  }

  redeem(): void {
    const tokens = gtxn.Transaction(Txn.groupIndex - 1)
    assert(tokens.type === TransactionType.AssetTransfer, 'ERR PAY')
    assert(tokens.assetReceiver === Global.currentApplicationAddress, 'ERR PAY')
    assert(tokens.xferAsset.id === this.lstId.value, 'ERR AID')

    const amount = tokens.assetAmount
    const [asaBalance] = op.AssetHolding.assetBalance(Global.currentApplicationAddress, this.asaId.value)
    const asaShare: uint64 = op.divw(...op.mulw(asaBalance, amount), this.staked.value)
    this.staked.value -= amount
    itxn.payment({ receiver: Txn.sender, amount }).submit()
    if (asaShare > 0) {
      itxn.assetTransfer({ assetReceiver: Txn.sender, xferAsset: this.asaId.value, assetAmount: asaShare }).submit()
    }
  }

  private rate(): uint64 {
    if (this.staked.value === 0) return 0
    const [asaBalance] = op.AssetHolding.assetBalance(Global.currentApplicationAddress, this.asaId.value)
    return op.divw(...op.mulw(this.ratePrecision.value, asaBalance), this.staked.value)
  }
}
