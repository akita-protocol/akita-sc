import { Account, Application, Asset, bytes, GlobalState, itxn, itxnCompose, uint64 } from '@algorandfoundation/algorand-typescript'
import { abiCall, abimethod } from '@algorandfoundation/algorand-typescript/arc4'
import { getControlledSpendingAccount, rekeyAddress } from '@akita-protocol/plugin/functions'
import { AkitaBaseContract } from '../../../utils/base-contracts/upgradeable'

// CONTRACT IMPORTS
import type { BadgeRegistry } from '../../../badges/registry.algo'
import type { BadgeVault } from '../../../badges/vault.algo'

const BadgesPluginGlobalStateKeyVault = 'vault'
const BadgesPluginGlobalStateKeyRegistry = 'registry'

/**
 * ARC-58 plugin for the badge vault and registry, so an Akita wallet can issue badges (mintAndGrant,
 * grant, revoke, makePermanent) and manage its issuer profile (setIssuer, removeIssuer). The wallet's
 * spending account is the issuer and pays every deposit. The DAO wallet lists issuers through
 * setListed. A wallet needs nothing installed to hold badges.
 */
export class BadgesPluginContract extends AkitaBaseContract {
  vault = GlobalState<Application>({ key: BadgesPluginGlobalStateKeyVault })
  registry = GlobalState<Application>({ key: BadgesPluginGlobalStateKeyRegistry })

  // LIFE CYCLE METHODS ---------------------------------------------------------------------------

  @abimethod({ onCreate: 'require' })
  create(version: string, vault: uint64, registry: uint64, akitaDAO: uint64): void {
    this.version.value = version
    this.vault.value = Application(vault)
    this.registry.value = Application(registry)
    this.akitaDAO.value = Application(akitaDAO)
  }

  // ISSUER METHODS -------------------------------------------------------------------------------

  /** Grant one unit of an asset the spending account created, which has no clawback. */
  grant(wallet: Application, rekeyBack: boolean, asset: Asset, holder: Account, classId: uint64, permanent: boolean): void {
    const sender = getControlledSpendingAccount(wallet)
    this.sendGrant(wallet, rekeyBack, sender, asset, holder, classId, permanent, false)
  }

  /**
   * Mint a badge asset of `total` units from the spending account (its manager, with no freeze or
   * clawback) and grant one unit of it. Grant the rest later with `grant`. Returns the asset ID.
   */
  mintAndGrant(
    wallet: Application,
    rekeyBack: boolean,
    holder: Account,
    classId: uint64,
    permanent: boolean,
    total: uint64,
    assetName: bytes,
    unitName: bytes,
    url: bytes,
    metadataHash: bytes<32>,
  ): uint64 {
    const sender = getControlledSpendingAccount(wallet)
    const asset = itxn
      .assetConfig({
        sender,
        total,
        decimals: 0,
        assetName,
        unitName,
        url,
        metadataHash,
        manager: sender,
      })
      .submit().createdAsset
    this.sendGrant(wallet, rekeyBack, sender, asset, holder, classId, permanent, true)
    return asset.id
  }

  revoke(wallet: Application, rekeyBack: boolean, holder: Account, asset: uint64): void {
    const sender = getControlledSpendingAccount(wallet)
    abiCall<typeof BadgeVault.prototype.revoke>({
      sender,
      appId: this.vault.value,
      args: [holder, asset],
      rekeyTo: rekeyAddress(rekeyBack, wallet),
    })
  }

  makePermanent(wallet: Application, rekeyBack: boolean, holder: Account, asset: uint64): void {
    const sender = getControlledSpendingAccount(wallet)
    abiCall<typeof BadgeVault.prototype.makePermanent>({
      sender,
      appId: this.vault.value,
      args: [holder, asset],
      rekeyTo: rekeyAddress(rekeyBack, wallet),
    })
  }

  setIssuer(wallet: Application, rekeyBack: boolean, name: string, image: string, criteria: string): void {
    const sender = getControlledSpendingAccount(wallet)
    const registry = this.registry.value
    const amount = abiCall<typeof BadgeRegistry.prototype.issuerCost>({
      appId: registry,
      args: [sender, name, image, criteria],
    }).returnValue
    abiCall<typeof BadgeRegistry.prototype.setIssuer>({
      sender,
      appId: registry,
      args: [itxn.payment({ sender, receiver: registry.address, amount }), name, image, criteria],
      rekeyTo: rekeyAddress(rekeyBack, wallet),
    })
  }

  removeIssuer(wallet: Application, rekeyBack: boolean): void {
    const sender = getControlledSpendingAccount(wallet)
    abiCall<typeof BadgeRegistry.prototype.removeIssuer>({
      sender,
      appId: this.registry.value,
      rekeyTo: rekeyAddress(rekeyBack, wallet),
    })
  }

  // DAO METHODS ----------------------------------------------------------------------------------

  setListed(wallet: Application, rekeyBack: boolean, issuer: Account, listed: boolean): void {
    const sender = getControlledSpendingAccount(wallet)
    abiCall<typeof BadgeRegistry.prototype.setListed>({
      sender,
      appId: this.registry.value,
      args: [issuer, listed],
      rekeyTo: rekeyAddress(rekeyBack, wallet),
    })
  }

  // PRIVATE --------------------------------------------------------------------------------------

  /** payment, grant and the transfer of the unit, as one inner group; the transfer rekeys back. */
  private sendGrant(
    wallet: Application,
    rekeyBack: boolean,
    sender: Account,
    asset: Asset,
    holder: Account,
    classId: uint64,
    permanent: boolean,
    minted: boolean,
  ): void {
    const vault = this.vault.value
    // A new asset is quoted as asset 0, which is never in the vault: its ID isn't known when the
    // group's box references are filled in.
    const quoted: uint64 = minted ? 0 : asset.id
    const amount = abiCall<typeof BadgeVault.prototype.grantCost>({ appId: vault, args: [quoted] }).returnValue
    itxnCompose.begin<typeof BadgeVault.prototype.grant>({
      sender,
      appId: vault,
      args: [itxn.payment({ sender, receiver: vault.address, amount }), asset, holder, classId, permanent],
    })
    itxnCompose.next(
      itxn.assetTransfer({
        sender,
        xferAsset: asset,
        assetReceiver: vault.address,
        assetAmount: 1,
        rekeyTo: rekeyAddress(rekeyBack, wallet),
      }),
    )
    itxnCompose.submit()
  }
}
