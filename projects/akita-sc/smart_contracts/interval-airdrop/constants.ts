import { uint64 } from '@algorandfoundation/algorand-typescript'

export const IntervalAirdropGlobalStateKeyAdmin = 'admin'
export const IntervalAirdropGlobalStateKeySchedule = 'schedule'
export const IntervalAirdropGlobalStateKeyWindows = 'windows'
export const IntervalAirdropGlobalStateKeyWeightRule = 'weight_rule'
export const IntervalAirdropGlobalStateKeyPayouts = 'payouts'
export const IntervalAirdropGlobalStateKeyPaused = 'paused'
export const IntervalAirdropGlobalStateKeyLastDrop = 'last_drop'
export const IntervalAirdropGlobalStateKeyNextEpoch = 'next_epoch'
export const IntervalAirdropGlobalStateKeyDrops = 'drops'
export const IntervalAirdropGlobalStateKeyPending = 'pending'
export const IntervalAirdropGlobalStateKeySalt = 'salt'
export const IntervalAirdropGlobalStateKeyVRFFailures = 'vrf_failures'

export const IntervalAirdropBoxPrefixDrops = 'd'
export const IntervalAirdropBoxPrefixRegistrations = 'r'
export const IntervalAirdropBoxPrefixReserved = 'v'

/** room for later versions: the schema is fixed at create */
export const IntervalAirdropGlobalBytes: uint64 = 16
export const IntervalAirdropGlobalUints: uint64 = 16

export const PPM: uint64 = 1_000_000
export const BPS: uint64 = 10_000

export const WeightModeLock: uint64 = 1
export const WeightModeHeartbeat: uint64 = 2
export const WeightModeOne: uint64 = 3

export const PayoutModeFixed: uint64 = 1
export const PayoutModeBps: uint64 = 2

export const MaxPayouts: uint64 = 4

/** 'r' + drop id (8) + address (32) -> weight (8) */
export const RegistrationMBR: uint64 = 2_500 + 400 * (1 + 8 + 32 + 8)
/** 'v' + asset id (8) -> reserved (8) */
export const ReservedMBR: uint64 = 2_500 + 400 * (1 + 8 + 8)
/** 'd' + drop id (8) -> AirdropDrop: 6 uint64 + bool + 3 offsets + 3 array headers, plus 3 x 8 per asset */
export const DropBaseMBR: uint64 = 2_500 + 400 * (1 + 8 + 48 + 1 + 6 + 6)
export const DropPerAssetMBR: uint64 = 400 * 24

// VRF draw (commit-reveal), the same timing the Raffle and Auction use against MainNet beacon 1615566206:
// it stores one value per multiple of BEACON_ROUND_INTERVAL rounds and submits it a few rounds later.
export const DRAW_DELAY_ROUNDS: uint64 = 8
export const BEACON_ROUND_INTERVAL: uint64 = 8
export const BEACON_LAG_ROUNDS: uint64 = 4
export const BEACON_MAX_WAIT_ROUNDS: uint64 = 1_000

export const MaxLockDays: uint64 = 365
