import { Account, uint64 } from '@algorandfoundation/algorand-typescript'

export type AutoRenewalKey = {
  /** the wallet app the enrollment belongs to */
  wallet: uint64
  /** the NFD app it may renew */
  nfd: uint64
}

export type AutoRenewal = {
  /** the most one renewal may cost, set by the wallet's owner */
  maxPrice: uint64
  /** the spending account that enrolled and paid the box's storage */
  account: Account
}
