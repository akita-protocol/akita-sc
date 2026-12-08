import { Account, bytes, uint64 } from '@algorandfoundation/algorand-typescript'
import { Uint8 } from '@algorandfoundation/algorand-typescript/arc4'

// VAULT ------------------------------------------------------------------------------------------

/** Badge box key: `'b' || holder || asset`, so a holder's badges share a prefix. */
export type BadgeKey = {
  holder: Account
  asset: uint64
}

/** Badge box value, 57 bytes. */
export type BadgeInfo = {
  /** The account that granted the badge (an app issuer's app address). It is refunded the deposit. */
  issuer: Account
  /** Issuer-defined badge class, so clients can group badges of one kind. */
  classId: uint64
  /** BadgePermanent */
  flags: Uint8
  round: uint64
  timestamp: uint64
}

/** `getBadge` result; every other field is zero when `exists` is false. */
export type BadgeView = {
  exists: boolean
  issuer: Account
  classId: uint64
  flags: Uint8
  round: uint64
  timestamp: uint64
}

// REGISTRY ---------------------------------------------------------------------------------------

/** Issuer profile, keyed by the issuer's address. */
export type IssuerInfo = {
  /** The issuer's app ID when it registered through an app call from that app, otherwise 0. */
  app: uint64
  /** Set by the Akita DAO. Any change to the profile clears it. */
  listed: boolean
  name: string
  /** Badge art or issuer logo URI. */
  image: string
  /** URI of the document that says when the issuer grants and revokes badges. */
  criteria: string
}

/**
 * A badge design (a 3D pin), keyed by the metadata hash its NFTs carry. The vault only takes NFTs
 * whose metadata hash is an approved design of the issuer granting them.
 */
export type DesignInfo = {
  /** The account that proposed it; only it can grant NFTs of this design. */
  issuer: Account
  /** Set by the Akita DAO once it has seen the pin render. */
  approved: boolean
  /** Where the design's files are, for review. */
  uri: string
}

// ARC-28 EVENTS ----------------------------------------------------------------------------------

export type BadgeGranted = {
  asset: uint64
  holder: Account
  issuer: Account
  classId: uint64
  flags: Uint8
}

export type BadgeRevoked = {
  asset: uint64
  holder: Account
  issuer: Account
}

export type BadgeChanged = {
  asset: uint64
  holder: Account
  flags: Uint8
}

export type IssuerChanged = {
  issuer: Account
  app: uint64
  listed: boolean
  /** false when the profile was removed. */
  exists: boolean
}

export type DesignChanged = {
  hash: bytes<32>
  issuer: Account
  approved: boolean
  /** false when the design was removed. */
  exists: boolean
}
