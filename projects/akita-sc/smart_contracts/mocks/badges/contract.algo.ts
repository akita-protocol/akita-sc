import { Account, Application, bytes, Global, GlobalState, itxn, itxnCompose, uint64 } from '@algorandfoundation/algorand-typescript'
import { abiCall, abimethod, Contract } from '@algorandfoundation/algorand-typescript/arc4'
import { AkitaDAOGlobalStateKeysWallet } from '../../arc58/dao/constants'
import type { BadgeRegistry } from '../../badges/registry.algo'
import type { BadgeVault } from '../../badges/vault.algo'

/**
 * TEST-ONLY. A badge issuer app: it registers, mints, grants and revokes through inner calls, paying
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

  proposeDesign(registry: uint64, hash: bytes<32>, uri: string): void {
    const cost = abiCall<typeof BadgeRegistry.prototype.designCost>({ appId: registry, args: [uri] }).returnValue
    abiCall<typeof BadgeRegistry.prototype.proposeDesign>({
      appId: registry,
      args: [itxn.payment({ receiver: Application(registry).address, amount: cost }), hash, uri],
    })
  }

  /** Mint a 1-of-1 badge NFT of design `hash` and grant it into the vault in one inner group. */
  issue(vault: uint64, holder: Account, classId: uint64, permanent: boolean, hash: bytes<32>): uint64 {
    const asset = itxn
      .assetConfig({
        total: 1,
        decimals: 0,
        assetName: 'Mock badge',
        unitName: 'MOCK',
        url: 'https://example.com/badge.json#arc3',
        metadataHash: hash,
        manager: Global.currentApplicationAddress,
        fee: 0,
      })
      .submit().createdAsset
    const cost = abiCall<typeof BadgeVault.prototype.grantCost>({ appId: vault }).returnValue
    itxnCompose.begin<typeof BadgeVault.prototype.grant>({
      appId: vault,
      args: [itxn.payment({ receiver: Application(vault).address, amount: cost }), asset, holder, classId, permanent],
    })
    itxnCompose.next(itxn.assetTransfer({ xferAsset: asset, assetReceiver: Application(vault).address, assetAmount: 1 }))
    itxnCompose.submit()
    return asset.id
  }

  revoke(vault: uint64, holder: Account, asset: uint64): uint64 {
    return abiCall<typeof BadgeVault.prototype.revoke>({ appId: vault, args: [holder, asset] }).returnValue
  }
}

/**
 * TEST-ONLY. Stands in for the Akita DAO: its `wallet` global names itself, so its own address is
 * "the DAO wallet" to `getAkitaDAOWallet`, and `list` and `approve` forward DAO-only calls. Never deploy.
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

  approve(registry: uint64, hash: bytes<32>, approved: boolean): void {
    abiCall<typeof BadgeRegistry.prototype.setDesignApproved>({ appId: registry, args: [hash, approved] })
  }
}
