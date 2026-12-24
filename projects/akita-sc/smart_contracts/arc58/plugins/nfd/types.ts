import { Account, uint64 } from '@algorandfoundation/algorand-typescript'

export type AutoRenewalKey = {
  /** the wallet app the enrollment belongs to */
  wallet: uint64
  /** the NFD app it may renew */
  nfd: uint64
}

export type AutoRenewal = {
  /** the yearly price the owner accepted, in US cents, which is how NFD sets its prices */
  maxPriceUsd: uint64
  /** when the owner set it (unix seconds) */
  setAt: uint64
  /** the spending account that enrolled and paid the box's storage */
  account: Account
}
