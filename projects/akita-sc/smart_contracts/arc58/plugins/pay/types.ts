import { Account, bytes, uint64 } from "@algorandfoundation/algorand-typescript"
import { Proof } from "../../../utils/types/merkles"

export type PayParams = {
  receiver: Account
  asset: uint64
  amount: uint64
}

/**
 * Policy body of a delegated PayPlugin grant: a format byte (PayPolicyFormatMerkle), then the root of
 * the tree of receivers it may pay and the root of the tree of assets it may send (0 is ALGO).
 *
 * Both trees hash like Meta's: a leaf is sha256(sha256(value)), where value is the receiver's 32
 * address bytes or the asset ID as 8 big-endian bytes, and a parent is the sha256 of its two
 * children, smaller first. A tree with one leaf has that leaf as its root and takes an empty proof.
 * There is no limit on how many entries a tree holds.
 *
 * The body may end with up to 256 bytes of URI (ipfs://…) of a document listing the receivers and
 * assets, for callers to build proofs from. Pay ignores it.
 */
export type PayPolicy = {
  recipients: bytes<32>
  assets: bytes<32>
}

/** The proofs for one payment: its receiver in the policy's receivers tree, its asset in the assets tree. */
export type PayProof = {
  recipient: Proof
  asset: Proof
}
