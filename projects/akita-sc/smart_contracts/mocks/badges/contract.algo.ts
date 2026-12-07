import { Account, Application, Bytes, Global, GlobalState, itxn, op, uint64 } from '@algorandfoundation/algorand-typescript'
import { abiCall, abimethod, Contract } from '@algorandfoundation/algorand-typescript/arc4'
import { AkitaDAOGlobalStateKeysWallet } from '../../arc58/dao/constants'
import type { BadgeRegistry } from '../../badges/registry.algo'
import type { BadgeVault } from '../../badges/vault.algo'

/**
 * TEST-ONLY. A badge issuer app: it registers, grants and revokes through inner calls, paying
 * deposits from its own balance, so the suite covers issuers that are apps. Never deploy.
 */
export class MockBadgeIssuer extends Contract {
  register(registry: uint64, name: string): void {
    const cost = abiCall<typeof BadgeRegistry.prototype.issuerCost>({
      appId: registry,
      args: [Global.currentApplicationAddress, name, '', ''],
    }).returnValue
    abiCall<typeof BadgeRegistry.prototype.setIssuer>({
      appId: registry,
      args: [itxn.payment({ receiver: Application(registry).address, amount: cost }), name, '', ''],
    })
  }

  issue(vault: uint64, holder: Account, classId: uint64, permanent: boolean): uint64 {
    const cost = abiCall<typeof BadgeVault.prototype.grantCost>({ appId: vault }).returnValue
    return abiCall<typeof BadgeVault.prototype.grant>({
      appId: vault,
      args: [
        itxn.payment({ receiver: Application(vault).address, amount: cost }),
        holder,
        classId,
        permanent,
        Bytes('Mock badge'),
        Bytes('MOCK'),
        Bytes('https://example.com/badge.json#arc3'),
        op.bzero(32).toFixed({ length: 32 }),
      ],
    }).returnValue
  }

  revoke(vault: uint64, holder: Account, asset: uint64): uint64 {
    return abiCall<typeof BadgeVault.prototype.revoke>({ appId: vault, args: [holder, asset] }).returnValue
  }
}

/**
 * TEST-ONLY. Stands in for the Akita DAO: its `wallet` global names itself, so its own address is
 * "the DAO wallet" to `getAkitaDAOWallet`, and `list` forwards a DAO-only call. Never deploy.
 */
export class MockBadgeDao extends Contract {
  wallet = GlobalState<uint64>({ key: AkitaDAOGlobalStateKeysWallet })

  @abimethod({ onCreate: 'require' })
  create(): void {
    this.wallet.value = Global.currentApplicationId.id
  }

  list(registry: uint64, issuer: Account, listed: boolean): void {
    abiCall<typeof BadgeRegistry.prototype.setListed>({ appId: registry, args: [issuer, listed] })
  }
}
