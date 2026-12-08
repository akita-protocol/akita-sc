/**
 * ARC-65 short error codes for the badge vault and registry, logged as `ERR:{code}`.
 * The SDK maps them to messages in akita-sdk/src/badges/errors.ts.
 */

export const errBadArgument = 'errBgBa'
export const errBadPayment = 'errBgBp'
export const errNoBadge = 'errBgNb'
export const errNotIssuer = 'errBgNi'
export const errPermanent = 'errBgPm'
export const errNoIssuer = 'errBgNo'
export const errTooLarge = 'errBgTl'
export const errBadAsset = 'errBgBs'
export const errNoTransfer = 'errBgNt'
export const errNoDesign = 'errBgNd'
export const errDesignExists = 'errBgDe'
export const errNotApproved = 'errBgNa'
