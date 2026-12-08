import {
  Account,
  Application,
  BoxMap,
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
import { BadgeRegistryBoxPrefixIssuers, BoxByteMbr, BoxFlatMbr, MaxIssuerNameBytes, MaxIssuerUriBytes } from './constants'
import { errBadArgument, errBadPayment, errNoIssuer, errTooLarge } from './errors'
import { IssuerChanged, IssuerInfo } from './types'

/** 'i' + issuer address */
const IssuerKeyBytes: uint64 = 33

/**
 * Badge registry: the public profiles of badge issuers, and which ones the Akita DAO lists.
 *
 * An issuer registers itself: the sender is the issuer, so an issuer app registers through an
 * inner app call and its app ID is recorded when the caller app is also the sender. The profile is display data only.
 * The BadgeVault never reads it: any account can grant badges, registered or not.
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

  // DAO METHODS ----------------------------------------------------------------------------------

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
