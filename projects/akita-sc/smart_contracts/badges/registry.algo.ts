import {
  Account,
  Application,
  BoxMap,
  bytes,
  Bytes,
  clone,
  contract,
  emit,
  Global,
  gtxn,
  itxn,
  loggedAssert,
  op,
  Txn,
  uint64,
} from '@algorandfoundation/algorand-typescript'
import { abimethod, encodeArc4 } from '@algorandfoundation/algorand-typescript/arc4'
import { errNotAkitaDao } from '../errors'
import { UpgradeableAkitaBaseContract } from '../utils/base-contracts/upgradeable'
import {
  BadgeRegistryBoxPrefixDesigns,
  BadgeRegistryBoxPrefixIssuers,
  BoxByteMbr,
  BoxFlatMbr,
  DesignKeyBytes,
  IssuerKeyBytes,
  MaxIssuerNameBytes,
  MaxIssuerUriBytes,
} from './constants'
import {
  errBadArgument,
  errBadPayment,
  errDesignExists,
  errNoDesign,
  errNoIssuer,
  errNotIssuer,
  errTooLarge,
} from './errors'
import { DesignChanged, DesignInfo, IssuerChanged, IssuerInfo } from './types'

/**
 * Badge registry: the public profiles of badge issuers and which ones the Akita DAO lists, and the
 * badge designs (3D pins) the DAO has approved.
 *
 * An issuer registers itself: the sender is the issuer, so an issuer app registers through an
 * inner app call and its app ID is recorded when the caller app is also the sender. The profile is
 * display data only: any account can grant badges, registered or not.
 *
 * Designs: a contract cannot open a 3D file, so the check is a review. An issuer proposes a design
 * by the metadata hash its NFTs will carry (for ARC-3, the SHA-256 of the metadata JSON, which
 * names the pin's files), with a URI of the files. The DAO approves it once it has seen the pin
 * render. The BadgeVault asks `isApprovedDesign` on every grant and takes only NFTs of an approved
 * design of the granting issuer. Unapproving or removing a design stops new grants of it; badges
 * already granted stay.
 *
 * Listing is the DAO's mark that it has reviewed an issuer's criteria. Any change to a profile
 * clears it, so a listed issuer cannot swap its name or criteria after review.
 *
 * Deposits are measured from this app's minimum balance. The issuer pays any growth with a
 * payment argument of exactly that amount (zero otherwise) and is refunded any shrink.
 */
@contract({ avmVersion: 13 })
export class BadgeRegistry extends UpgradeableAkitaBaseContract {
  issuers = BoxMap<Account, IssuerInfo>({ keyPrefix: BadgeRegistryBoxPrefixIssuers })
  designs = BoxMap<bytes<32>, DesignInfo>({ keyPrefix: BadgeRegistryBoxPrefixDesigns })

  // LIFECYCLE ------------------------------------------------------------------------------------

  @abimethod({ onCreate: 'require' })
  create(version: string, akitaDAO: uint64): void {
    this.version.value = version
    this.akitaDAO.value = Application(akitaDAO)
  }

  // ISSUER METHODS (sender is the issuer) -------------------------------------------------------

  /** Create or replace the sender's profile. Clears its listing. */
  @abimethod()
  setIssuer(payment: gtxn.PaymentTxn, name: string, image: string, criteria: string): void {
    const info = this.profile(name, image, criteria)
    const before = this.appMinBalance()
    if (this.issuers(Txn.sender).exists) this.issuers(Txn.sender).delete()
    this.issuers(Txn.sender).value = clone(info)
    const after = this.appMinBalance()
    loggedAssert(payment.receiver === Global.currentApplicationAddress, errBadPayment)
    if (after >= before) {
      loggedAssert(payment.amount === after - before, errBadPayment)
    } else {
      loggedAssert(payment.amount === 0, errBadPayment)
      this.refund(Txn.sender, before - after)
    }
    emit<IssuerChanged>({ issuer: Txn.sender, app: info.app, listed: false, exists: true })
  }

  /** Delete the sender's profile and refund its deposit. */
  @abimethod()
  removeIssuer(): uint64 {
    loggedAssert(this.issuers(Txn.sender).exists, errNoIssuer)
    const app = this.issuers(Txn.sender).value.app
    const before = this.appMinBalance()
    this.issuers(Txn.sender).delete()
    const refund: uint64 = before - this.appMinBalance()
    this.refund(Txn.sender, refund)
    emit<IssuerChanged>({ issuer: Txn.sender, app, listed: false, exists: false })
    return refund
  }

  /**
   * Propose a badge design for review: `hash` is the metadata hash its NFTs will carry, `uri` where
   * its files are. The sender becomes the design's issuer. Takes a deposit of exactly `designCost`.
   */
  @abimethod()
  proposeDesign(payment: gtxn.PaymentTxn, hash: bytes<32>, uri: string): void {
    loggedAssert(hash !== op.bzero(32).toFixed({ length: 32 }) && Bytes(uri).length > 0, errBadArgument)
    loggedAssert(Bytes(uri).length <= MaxIssuerUriBytes, errTooLarge)
    loggedAssert(!this.designs(hash).exists, errDesignExists)
    const before = this.appMinBalance()
    this.designs(hash).value = { issuer: Txn.sender, approved: false, uri }
    loggedAssert(
      payment.receiver === Global.currentApplicationAddress && payment.amount === this.appMinBalance() - before,
      errBadPayment,
    )
    emit<DesignChanged>({ hash, issuer: Txn.sender, approved: false, exists: true })
  }

  /** Remove a design the sender proposed and refund its deposit. Badges already granted stay. */
  @abimethod()
  removeDesign(hash: bytes<32>): uint64 {
    loggedAssert(this.designs(hash).exists, errNoDesign)
    loggedAssert(this.designs(hash).value.issuer === Txn.sender, errNotIssuer)
    const before = this.appMinBalance()
    this.designs(hash).delete()
    const refund: uint64 = before - this.appMinBalance()
    this.refund(Txn.sender, refund)
    emit<DesignChanged>({ hash, issuer: Txn.sender, approved: false, exists: false })
    return refund
  }

  // DAO METHODS ----------------------------------------------------------------------------------

  /** Approve a design once it renders, or withdraw the approval. Only the Akita DAO's wallet. */
  @abimethod()
  setDesignApproved(hash: bytes<32>, approved: boolean): void {
    loggedAssert(Txn.sender === this.getAkitaDAOWallet().address, errNotAkitaDao)
    loggedAssert(this.designs(hash).exists, errNoDesign)
    const info = clone(this.designs(hash).value)
    info.approved = approved
    this.designs(hash).value = clone(info)
    emit<DesignChanged>({ hash, issuer: info.issuer, approved, exists: true })
  }

  /** List or unlist an issuer. Only the Akita DAO's wallet. */
  @abimethod()
  setListed(issuer: Account, listed: boolean): void {
    loggedAssert(Txn.sender === this.getAkitaDAOWallet().address, errNotAkitaDao)
    loggedAssert(this.issuers(issuer).exists, errNoIssuer)
    const info = clone(this.issuers(issuer).value)
    info.listed = listed
    this.issuers(issuer).value = clone(info)
    emit<IssuerChanged>({ issuer, app: info.app, listed, exists: true })
  }

  // READS ----------------------------------------------------------------------------------------

  /**
   * The payment `setIssuer` takes from `issuer` for this profile: the growth in deposit, or zero
   * when the new profile is no larger than the stored one.
   */
  @abimethod({ readonly: true })
  issuerCost(issuer: Account, name: string, image: string, criteria: string): uint64 {
    const next: uint64 = this.boxMbr(encodeArc4(this.profile(name, image, criteria)).length)
    const [length, exists] = op.Box.length(this.issuers(issuer).key)
    const stored: uint64 = exists ? this.boxMbr(length) : 0
    return next > stored ? next - stored : 0
  }

  /** The deposit `proposeDesign` takes for a design with this URI. */
  @abimethod({ readonly: true })
  designCost(uri: string): uint64 {
    const value: DesignInfo = { issuer: Global.zeroAddress, approved: false, uri }
    return BoxFlatMbr + BoxByteMbr * (DesignKeyBytes + encodeArc4(value).length)
  }

  /** Whether `hash` is a design `issuer` proposed and the DAO approved. The vault asks this on every grant. */
  @abimethod({ readonly: true })
  isApprovedDesign(issuer: Account, hash: bytes<32>): boolean {
    if (!this.designs(hash).exists) return false
    const info = clone(this.designs(hash).value)
    return info.approved && info.issuer === issuer
  }

  @abimethod({ readonly: true })
  getDesign(hash: bytes<32>): DesignInfo {
    loggedAssert(this.designs(hash).exists, errNoDesign)
    return clone(this.designs(hash).value)
  }

  @abimethod({ readonly: true })
  isIssuer(issuer: Account): boolean {
    return this.issuers(issuer).exists
  }

  @abimethod({ readonly: true })
  getIssuer(issuer: Account): IssuerInfo {
    loggedAssert(this.issuers(issuer).exists, errNoIssuer)
    return clone(this.issuers(issuer).value)
  }

  // PRIVATE --------------------------------------------------------------------------------------

  private profile(name: string, image: string, criteria: string): IssuerInfo {
    loggedAssert(Bytes(name).length > 0, errBadArgument)
    loggedAssert(
      Bytes(name).length <= MaxIssuerNameBytes &&
        Bytes(image).length <= MaxIssuerUriBytes &&
        Bytes(criteria).length <= MaxIssuerUriBytes,
      errTooLarge,
    )
    // An app registering itself is the sender of an inner call. A plugin calling for a wallet is
    // the caller but not the sender, so it is not recorded.
    const caller = Global.callerApplicationId
    const app: uint64 = caller !== 0 && Txn.sender === Application(caller).address ? caller : 0
    return { app, listed: false, name, image, criteria }
  }

  private boxMbr(valueBytes: uint64): uint64 {
    return BoxFlatMbr + BoxByteMbr * (IssuerKeyBytes + valueBytes)
  }

  private appMinBalance(): uint64 {
    return Global.currentApplicationAddress.minBalance
  }

  private refund(to: Account, amount: uint64): void {
    if (amount === 0) return
    let receiver = to
    const [balance] = op.AcctParams.acctBalance(to)
    if (balance === 0 && amount < Global.minBalance) receiver = Txn.sender
    itxn.payment({ receiver, amount, fee: 0 }).submit()
  }
}
