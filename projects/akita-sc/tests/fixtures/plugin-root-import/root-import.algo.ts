// Compiled by tests/plugin-index.test.ts: a third-party plugin that imports everything from the
// package root, the way the docs tell plugin authors to.
import { Account, Application, GlobalState, itxn, loggedAssert, uint64 } from '@algorandfoundation/algorand-typescript'
import {
  ARC58_ERR_PLUGIN_NOT_AUTH_ADDR,
  getControlledSpendingAccount,
  Plugin,
  pluginPrincipal,
  rekeyAddress,
  windowHint,
} from '@akita-protocol/plugin'
import type { Principal } from '@akita-protocol/plugin'

export class RootImportPlugin extends Plugin {
  walletFactory = GlobalState<uint64>({ initialValue: 0 })

  tip(wallet: Application, rekeyBack: boolean, receiver: Account, amount: uint64): uint64 {
    const p: Principal = pluginPrincipal(wallet, this.walletFactory.value)
    loggedAssert(p.principal !== receiver, ARC58_ERR_PLUGIN_NOT_AUTH_ADDR)
    itxn
      .payment({ sender: getControlledSpendingAccount(wallet), receiver, amount, rekeyTo: rekeyAddress(rekeyBack, wallet) })
      .submit()
    return windowHint(wallet)
  }
}
