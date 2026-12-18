/**
 * ARC-65 short error codes for the IntervalAirdrop contract and its plugin. The human-readable mapping
 * lives in `akita-sdk/src/interval-airdrop/errors.ts`; keep the two in sync.
 */

export const errNotAdmin = 'errAdrp'
export const errPaused = 'errPaus'
export const errNotStarted = 'errNstr'
export const errEnded = 'errEndd'
export const errAlreadyRolled = 'errRold'
export const errTooEarly = 'errTery'
export const errRollPending = 'errRpnd'
export const errNoRoll = 'errNrol'
/** same code and meaning as the Raffle's */
export const errBeaconNotReady = 'errBnrd'
/** same code and meaning as the Raffle's */
export const errNotEnoughTime = 'errNetm'
export const errDropNotFound = 'errDnfd'
export const errRegistrationClosed = 'errRgcl'
export const errRegistrationOpen = 'errRgop'
export const errClaimClosed = 'errClcl'
export const errAlreadyRegistered = 'errArgd'
export const errNotEligible = 'errNelg'
export const errNotRegistered = 'errNrgs'
export const errDropClosed = 'errDcls'
export const errDropOpen = 'errDopn'
export const errBadSchedule = 'errBsch'
export const errBadPayouts = 'errBpay'
export const errBadWeightRule = 'errBwgt'
export const errBadWindows = 'errBwnd'
export const errOverdraw = 'errOvdr'
export const errInvalidPayment = 'errIpay'
