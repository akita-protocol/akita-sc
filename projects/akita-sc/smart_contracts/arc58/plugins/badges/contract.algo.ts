import { Account, Application, bytes, GlobalState, itxn, uint64 } from '@algorandfoundation/algorand-typescript'
import { abiCall, abimethod } from '@algorandfoundation/algorand-typescript/arc4'
import { getControlledSpendingAccount, rekeyAddress } from '@akita-protocol/plugin/functions'
import { AkitaBaseContract } from '../../../utils/base-contracts/upgradeable'

// CONTRACT IMPORTS
import type { BadgeRegistry } from '../../../badges/registry.algo'
import type { BadgeVault } from '../../../badges/vault.algo'

const BadgesPluginGlobalStateKeyVault = 'vault'
const BadgesPluginGlobalStateKeyRegistry = 'registry'

/**
 * ARC-58 plugin for the badge vault and registry. The wallet's spending account is the holder or
 * the issuer, and it pays every deposit. Install the holder methods (setConsent, withdrawConsent,
 * discard, setHidden) to manage a wallet's badges, and the issuer methods (grant, revoke,
 * makePermanent, setIssuer, removeIssuer) on a wallet that issues them. The DAO wallet lists
 * issuers through setListed.
 *
 * Badges are held for the spending account, so a wallet that wants its badges in a named escrow
 * installs this plugin on that escrow.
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

  // HOLDER METHODS -------------------------------------------------------------------------------

  setConsent(wallet: Application, rekeyBack: boolean, issuer: Account, modes: uint64): void {
    const sender = getControlledSpendingAccount(wallet)
    const vault = this.vault.value
    const amount = abiCall<typeof BadgeVault.prototype.consentCost>({ appId: vault, args: [sender, issuer] }).returnValue
    abiCall<typeof BadgeVault.prototype.setConsent>({
      sender,
      appId: vault,
      args: [itxn.payment({ sender, receiver: vault.address, amount }), issuer, modes],
      rekeyTo: rekeyAddress(rekeyBack, wallet),
    })
  }

  withdrawConsent(wallet: Application, rekeyBack: boolean, issuer: Account): void {
    const sender = getControlledSpendingAccount(wallet)
    abiCall<typeof BadgeVault.prototype.withdrawConsent>({
      sender,
      appId: this.vault.value,
      args: [issuer],
      rekeyTo: rekeyAddress(rekeyBack, wallet),
    })
  }

  discard(wallet: Application, rekeyBack: boolean, asset: uint64): void {
    const sender = getControlledSpendingAccount(wallet)
    abiCall<typeof BadgeVault.prototype.discard>({
      sender,
      appId: this.vault.value,
      args: [asset],
      rekeyTo: rekeyAddress(rekeyBack, wallet),
    })
  }

  setHidden(wallet: Application, rekeyBack: boolean, asset: uint64, hidden: boolean): void {
    const sender = getControlledSpendingAccount(wallet)
    abiCall<typeof BadgeVault.prototype.setHidden>({
      sender,
      appId: this.vault.value,
      args: [asset, hidden],
      rekeyTo: rekeyAddress(rekeyBack, wallet),
    })
  }

  // ISSUER METHODS -------------------------------------------------------------------------------

  grant(
    wallet: Application,
    rekeyBack: boolean,
    holder: Account,
    classId: uint64,
    permanent: boolean,
    assetName: bytes,
    unitName: bytes,
    url: bytes,
    metadataHash: bytes<32>,
  ): uint64 {
    const sender = getControlledSpendingAccount(wallet)
    const vault = this.vault.value
    const amount = abiCall<typeof BadgeVault.prototype.grantCost>({ appId: vault }).returnValue
    return abiCall<typeof BadgeVault.prototype.grant>({
      sender,
      appId: vault,
      args: [
        itxn.payment({ sender, receiver: vault.address, amount }),
        holder,
        classId,
        permanent,
        assetName,
        unitName,
        url,
        metadataHash,
      ],
      rekeyTo: rekeyAddress(rekeyBack, wallet),
    }).returnValue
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
}
