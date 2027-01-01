export const NFDPluginGlobalStateKeyRegistry = 'nfd_registry'

export const NFDGlobalStateKeySaleAmountKey = 'i.sellamt'
export const NFDGlobalStateKeyExpirationTime = 'i.expirationTime'
/** NFD owner (32-byte public key) — internal global state, NFD contract v2+ */
export const NFDGlobalStateKeyOwner = 'i.owner.a'
export const NFDPluginAutoRenewWindow = 30 * 24 * 60 * 60 // 30 days
/**
 * The most `linkNfdAddress` pays into an NFD the linking account does not own: the storage of one
 * verified address, with room to spare (live MainNet link groups pay 20,500 to 40,600 microAlgo).
 */
export const NFDPluginMaxForeignLinkMbr = 100_000

export const NFDFieldCandidateAlgoAddress = 'u.cav.algo.a'
export const NFDFieldVerifiedAlgoAddresses = 'v.caAlgo.0.as'

export const NFDPluginBoxPrefixAutoRenewals = 'r'
/**
 * Storage for one `autoRenewals` box: 2,500 + 400 × (1-byte prefix + 16-byte key + 48-byte value).
 */
export const NFDPluginAutoRenewMbr = 2_500 + 400 * (1 + 16 + 48)

/** The root NFD's app ID (8 bytes). Only a segment has it. */
export const NFDGlobalStateKeyParentAppId = 'i.parentAppID'
/**
 * NFD raises its own standard prices 2% on this date and every 365 days after it, rounded down to a
 * cent each time (the registry's `calcFuturePrice`).
 */
export const NFDStandardPriceStart = 1_725_148_800
export const NFDStandardPriceYear = 365 * 24 * 60 * 60
