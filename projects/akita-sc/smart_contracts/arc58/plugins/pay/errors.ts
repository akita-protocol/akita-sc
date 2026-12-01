/** A PayPlugin policy body is not a format byte, two 32-byte roots and at most 256 bytes of list URI. */
export const errPayPolicyEncoding = 'errPpen'
/** A PayPlugin policy's receivers root is empty. */
export const errPayPolicyRecipients = 'errPprc'
/** A PayPlugin policy's assets root is empty. */
export const errPayPolicyAssets = 'errPpas'
/** The payment's receiver is not in the grant's policy, or its proof is wrong. */
export const errPayRecipient = 'errPpnr'
/** The payment's asset is not in the grant's policy, or its proof is wrong. */
export const errPayAsset = 'errPpna'
/** A limited grant's payments need one proof each. */
export const errPayProofCount = 'errPppc'
