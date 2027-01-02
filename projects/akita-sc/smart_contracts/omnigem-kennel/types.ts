import { Account, bytes, uint64 } from '@algorandfoundation/algorand-typescript'
import { Uint8 } from '@algorandfoundation/algorand-typescript/arc4'

export type KennelConfig = {
  /** registers revealed dogs, stocks diamonds and returns blank dogs to the unsold supply */
  operator: Account
  /** the only app that may mark a picture published */
  artPlugin: uint64
  paused: boolean
  /** AKTA base units per shuffle, by tier */
  diamondPrice: uint64
  gemPrice: uint64
  normalPrice: uint64
  /** AKTA base units per boost unit; each unit adds one extra chance for the chosen trait */
  boostPrice: uint64
  maxBoost: uint64
  /** dogs to trade in before a dog can shuffle */
  gemUnlock: uint64
  normalUnlock: uint64
}

/** A dog's record, created the first time it is used. Its tier never changes. */
export type Dog = {
  tier: Uint8
  /** dogs traded in toward unlocking this one */
  credits: Uint8
  unlocked: boolean
  /** this gem has already been used to claim a diamond */
  used: boolean
  /** a draw is waiting for randomness */
  pending: boolean
  /** the picture does not match the traits yet */
  artDue: boolean
  /** traded in, and not given new traits yet */
  blank: boolean
  traits: bytes<9>
}

export type ShuffleRequest = {
  round: uint64
  requester: Account
  fee: uint64
  /** slot 1 to 8, or 0 for no boost */
  boostSlot: Uint8
  boostTrait: Uint8
  boostUnits: uint64
  /** a new diamond's first draw: there is no old combination to free */
  first: boolean
}

export type Shuffled = { asset: uint64; traits: bytes<9>; changed: boolean }
