import { Application, BigUint, Bytes, bytes, clone, contract, ensureBudget, Global, GlobalState, gtxn, itxn, loggedAssert, op, Txn, uint64 } from "@algorandfoundation/algorand-typescript";
import { abimethod, decodeArc4, methodSelector } from "@algorandfoundation/algorand-typescript/arc4";
import type { AbstractedAccount } from "../../account/contract.algo";
import { GrantContext, grantInfo, GrantPolicyHeaderBytes, GrantPolicyPlugin, policyOwner } from "../../../utils/base-contracts/grant-policy";
import { policyRecordKey, readMetaRecord } from "../../../meta/functions";
import { errPolicyMissing, errPolicyStale } from "../../../utils/errors";
import { errInvalidRegistry } from "../../../meta/errors";
import { getControlledSpendingAccount, rekeyAddress } from "@akita-protocol/plugin/functions";
import { getRekeyIndex } from "../../../utils/functions";
import { errPayAsset, errPayPolicyAssets, errPayPolicyEncoding, errPayPolicyRecipients, errPayProofCount, errPayRecipient } from "./errors";
import { PayParams, PayPolicy, PayProof } from "./types";
import { Proof } from "../../../utils/types/merkles";
import { AbstractAccountGlobalStateKeysCurrentPlugin } from "../../account/constants";
import { CallerTypeAdmin, PluginKey } from "../../account/types";

/** The first byte of a merkle policy body: two merkle roots follow. */
const PayPolicyFormatMerkle: uint64 = 1
/**
 * The most bytes a list policy body may hold: Meta's inline read limit (1024) less the policy's
 * 8-byte install header, so the whole list is read without slicing. About 30 receivers.
 */
const MaxListPolicyBytes: uint64 = 1016
/** Format byte + receivers root + assets root. */
const PayPolicyBytes: uint64 = 65
/**
 * The most bytes of list URI a policy may end with: where callers fetch the receivers and assets
 * the roots were built from (an ipfs:// URI), so they can make proofs. Pay doesn't read it.
 */
const MaxListUriBytes: uint64 = 256
/** Opcode budget per list entry scanned: an extract, a compare and the loop around them. */
const ListEntryBudget: uint64 = 16
/** Opcode budget per proof step: a sha256 (35) plus the compare and concat around it. */
const ProofStepBudget: uint64 = 50

/**
 * Pays ALGO and ASAs from the wallet's spending account.
 *
 * A grant may have a grant policy in Meta (see GrantPolicyPlugin) naming the only receivers it may
 * pay and the only assets it may send, in one of two forms:
 * - a list, held in the policy itself, up to MaxListPolicyBytes (about 30 receivers). `pay` checks
 *   each payment against it; nothing else is needed.
 * - the merkle roots of a receivers tree and an assets tree, for lists of any size. Each payment
 *   carries proofs that its receiver and asset are in those trees (`payWithProofs`); `pay` passes
 *   empty proofs, which only one-entry trees accept.
 * A grant with no policy pays as it always has, except a
 * global grant without an execution key (anyone could call it), which needs one. An admin execution
 * (caller = the wallet) is never limited. A policy written for an earlier install of the
 * grant is refused, so a reinstalled grant pays nothing until an admin configures it again or clears
 * the old policy. Install a limited grant and its policy in one group to leave no unlimited gap.
 */
@contract({ avmVersion: 13 })
export class PayPlugin extends GrantPolicyPlugin {

  /**
   * PayPolicyFormatMerkle: this deployment reads list policies up to MaxListPolicyBytes and merkle
   * policies. Deployments without the key read only lists, of up to 8 receivers and 8 assets.
   */
  public policyFormat = GlobalState<uint64>({ key: 'policy_format' })

  @abimethod({ onCreate: 'require' })
  public create(registry: Application): void {
    loggedAssert(registry.id > 0, errInvalidRegistry)
    this.registry.value = registry
    this.policyFormat.value = PayPolicyFormatMerkle
  }

  /**
   * The policy that limits the running grant. A grant with no policy is not limited (except a global
   * one without an execution key), and an admin execution never is. A policy written for an earlier install of the grant is refused.
   */
  /**
   * True for the wallet's own admin execution: caller the wallet, no escrow, and the window opened as
   * CallerTypeAdmin. The type is read from the window's rekey call, without an inner call; the caller
   * alone is not enough, since a plugin holding a window can open one as the wallet's address with
   * type Other (see GrantPolicyPlugin.isAdminGrant).
   */
  private openedAsAdmin(wallet: Application, key: PluginKey): boolean {
    if (key.caller !== wallet.address || key.escrow !== '') return false
    const index = getRekeyIndex(wallet)
    if (index >= Txn.groupIndex) return false
    const rekey = gtxn.ApplicationCallTxn(index)
    return rekey.appId === wallet &&
      rekey.appArgs(0) === methodSelector<typeof AbstractedAccount.prototype.arc58_rekeyToPlugin>() &&
      op.btoi(rekey.appArgs(1)) === Global.currentApplicationId.id &&
      op.btoi(rekey.appArgs(2)) === CallerTypeAdmin
  }

  private limits(wallet: Application): { limited: boolean; merkle: boolean; body: bytes } {
    const none = { limited: false, merkle: false, body: Bytes('') }
    // Called through another plugin's window (a proxy that rekeyed the account here), there is no
    // PayPlugin grant to limit: that plugin's own grant governs, as before policies existed.
    const [current, open] = op.AppGlobal.getExBytes(wallet, Bytes(AbstractAccountGlobalStateKeysCurrentPlugin))
    if (!open) return none
    const key = decodeArc4<PluginKey>(current)
    if (key.plugin !== Global.currentApplicationId.id) return none
    if (this.openedAsAdmin(wallet, key)) return none

    // Without a policy no inner call is needed, so an unlimited grant costs what it did before.
    const record = readMetaRecord(this.registry.value, policyOwner(wallet), policyRecordKey(key.plugin, key.caller, key.escrow))
    if (!record.exists) {
      // A grant anyone may call, with no execution key, would let anyone pay anything: it needs a policy.
      loggedAssert(
        key.caller !== Global.zeroAddress || grantInfo(wallet, key.plugin, key.caller, key.escrow).useExecutionKey,
        errPolicyMissing,
      )
      return none
    }
    const grant: GrantContext = this.grant(wallet)
    loggedAssert(record.data.length >= GrantPolicyHeaderBytes, errPolicyMissing)
    loggedAssert(op.extractUint64(record.data, 0) === grant.start, errPolicyStale)
    // Layout checked by validatePolicy when it was written. A list starts with its ARC-4 head
    // (byte 0 is 0); a merkle policy with PayPolicyFormatMerkle.
    const body = record.data.slice(GrantPolicyHeaderBytes)
    return { limited: true, merkle: op.getByte(body, 0) === PayPolicyFormatMerkle, body }
  }

  /** True when a list policy body names `receiver`, scanning its canonical (address[],uint64[]) layout. */
  private listsReceiver(body: bytes, receiver: bytes): boolean {
    const count = op.extractUint16(body, 4)
    for (let i: uint64 = 0; i < count; i += 1) {
      if (op.extract(body, 6 + i * 32, 32) === receiver) return true
    }
    return false
  }

  /** True when a list policy body names `asset`. */
  private listsAsset(body: bytes, asset: uint64): boolean {
    const assetsAt = op.extractUint16(body, 2)
    const count = op.extractUint16(body, assetsAt)
    for (let i: uint64 = 0; i < count; i += 1) {
      if (op.extractUint64(body, assetsAt + 2 + i * 8) === asset) return true
    }
    return false
  }

  /** Sorted-pair sha256, as Meta hashes its trees. */
  private hashPair(a: bytes<32>, b: bytes<32>): bytes<32> {
    if (BigUint(a) > BigUint(b)) return op.sha256(b.concat(a))
    return op.sha256(a.concat(b))
  }

  /** True when `value`'s leaf, sha256(sha256(value)), climbs `proof` to `root`. */
  private included(value: bytes, proof: Proof, root: bytes<32>): boolean {
    let hash = op.sha256(op.sha256(value))
    for (let i: uint64 = 0; i < proof.length; i += 1) {
      hash = this.hashPair(proof[i], hash)
    }
    return hash === root
  }

  /** Pays without proofs: any grant with no policy, or one whose trees each hold one entry. */
  pay(wallet: Application, rekeyBack: boolean, payments: PayParams[]): void {
    this.send(wallet, rekeyBack, payments, [])
  }

  /**
   * Pays with one proof per payment, in order, that its receiver and asset are in the grant's
   * policy trees. Without a policy the proofs are ignored.
   */
  payWithProofs(wallet: Application, rekeyBack: boolean, payments: PayParams[], proofs: PayProof[]): void {
    this.send(wallet, rekeyBack, payments, proofs)
  }

  private send(wallet: Application, rekeyBack: boolean, payments: PayParams[], proofs: PayProof[]): void {
    const { limited, merkle, body } = this.limits(wallet)
    const sender = getControlledSpendingAccount(wallet)

    for (let i: uint64 = 0; i < payments.length; i++) {
      const { receiver, asset, amount } = payments[i];

      if (limited && !merkle) {
        // A list policy needs no proofs; any passed are ignored. Each entry is at least 8 bytes, so
        // this covers scanning every entry.
        ensureBudget((body.length / 8) * ListEntryBudget)
        loggedAssert(this.listsReceiver(body, receiver.bytes), errPayRecipient)
        loggedAssert(this.listsAsset(body, asset), errPayAsset)
      } else if (limited) {
        const policy: PayPolicy = { recipients: body.slice(1, 33).toFixed({ length: 32 }), assets: body.slice(33, 65).toFixed({ length: 32 }) }
        let recipientProof: Proof = []
        let assetProof: Proof = []
        if (proofs.length > 0) {
          loggedAssert(proofs.length === payments.length, errPayProofCount)
          recipientProof = clone(proofs[i].recipient)
          assetProof = clone(proofs[i].asset)
        }
        ensureBudget((recipientProof.length + assetProof.length + 4) * ProofStepBudget)
        loggedAssert(this.included(receiver.bytes, recipientProof, policy.recipients), errPayRecipient)
        loggedAssert(this.included(op.itob(asset), assetProof, policy.assets), errPayAsset)
      }

      if (asset === 0) {
        itxn
          .payment({
            sender,
            receiver,
            amount,
            rekeyTo: i < (payments.length - 1) ? Global.zeroAddress : rekeyAddress(rekeyBack, wallet),
          })
          .submit()
      } else {
        itxn
          .assetTransfer({
            sender,
            assetReceiver: receiver,
            assetAmount: amount,
            xferAsset: asset,
            rekeyTo: i < (payments.length - 1) ? Global.zeroAddress : rekeyAddress(rekeyBack, wallet),
          })
          .submit()
      }
    }
  }

  /**
   * Policy body, one of:
   * - a list: an ARC-4 `(address[],uint64[])` PayListPolicy, canonically encoded, both lists sorted
   *   ascending without repeats and not empty, at most MaxListPolicyBytes in all.
   * - merkle: one byte PayPolicyFormatMerkle, the receivers root, the assets root, then optionally the
   *   URI of the lists the roots were built from (up to MaxListUriBytes, not read by Pay). Neither
   *   root may be zero.
   */
  @abimethod({ readonly: true })
  public validatePolicy(body: bytes): void {
    loggedAssert(body.length > 0, errPayPolicyEncoding)
    if (op.getByte(body, 0) !== PayPolicyFormatMerkle) {
      this.validateListPolicy(body)
      return
    }
    loggedAssert(
      body.length >= PayPolicyBytes && body.length <= PayPolicyBytes + MaxListUriBytes && op.getByte(body, 0) === PayPolicyFormatMerkle,
      errPayPolicyEncoding,
    )
    loggedAssert(body.slice(1, 33) !== op.bzero(32), errPayPolicyRecipients)
    loggedAssert(body.slice(33, 65) !== op.bzero(32), errPayPolicyAssets)
  }

  private validateListPolicy(body: bytes): void {
    // Canonical layout: two head offsets, then the recipients (length + 32 bytes each), then the assets
    // (length + 8 bytes each), with nothing after them.
    loggedAssert(body.length >= 8 && body.length <= MaxListPolicyBytes, errPayPolicyEncoding)
    const recipientCount = op.extractUint16(body, 4)
    const assetsAt: uint64 = 6 + recipientCount * 32
    loggedAssert(op.extractUint16(body, 0) === 4 && op.extractUint16(body, 2) === assetsAt, errPayPolicyEncoding)
    loggedAssert(body.length >= assetsAt + 2, errPayPolicyEncoding)
    const assetCount = op.extractUint16(body, assetsAt)
    loggedAssert(body.length === assetsAt + 2 + assetCount * 8, errPayPolicyEncoding)
    loggedAssert(recipientCount > 0, errPayPolicyRecipients)
    loggedAssert(assetCount > 0, errPayPolicyAssets)
    for (let i: uint64 = 1; i < recipientCount; i += 1) {
      loggedAssert(BigUint(op.extract(body, 6 + i * 32, 32)) > BigUint(op.extract(body, 6 + (i - 1) * 32, 32)), errPayPolicyRecipients)
    }
    for (let i: uint64 = 1; i < assetCount; i += 1) {
      loggedAssert(op.extractUint64(body, assetsAt + 2 + i * 8) > op.extractUint64(body, assetsAt + 2 + (i - 1) * 8), errPayPolicyAssets)
    }
  }
}
