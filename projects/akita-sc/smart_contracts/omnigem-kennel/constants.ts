import { uint64 } from '@algorandfoundation/algorand-typescript'

// Trait slots, in the order a combination is written (one byte each). The ids are the indexes of the
// generator's trait lists; the names live in `akita-sdk/src/omnigems/traits.ts`.
export const SLOTS: uint64 = 9
export const SLOT_FUR: uint64 = 3
export const SLOT_BODY: uint64 = 5
export const SLOT_HEAD: uint64 = 6
export const SLOT_EYES: uint64 = 7

/** How many trait ids each slot has, one byte per slot. */
export const TRAIT_COUNTS = '13031915052524141c'

// Tiers. The background decides the tier and never changes.
export const TIER_NORMAL: uint64 = 0
export const TIER_EMERALD: uint64 = 1
export const TIER_RUBY: uint64 = 2
export const TIER_SAPPHIRE: uint64 = 3
export const TIER_TOPAZ: uint64 = 4
export const TIER_DIAMOND: uint64 = 5

export const BACKGROUND_DIAMOND: uint64 = 3
export const BACKGROUND_EMERALD: uint64 = 4
export const BACKGROUND_RUBY: uint64 = 12
export const BACKGROUND_SAPPHIRE: uint64 = 13
export const BACKGROUND_TOPAZ: uint64 = 16

export const FUR_DIAMOND: uint64 = 7
export const FUR_EMERALD: uint64 = 8
export const FUR_RUBY: uint64 = 17
export const FUR_SAPPHIRE: uint64 = 18
export const FUR_TOPAZ: uint64 = 20

// Traits only gems have: a card never adds them to a normal. Bit n is trait id n.
/** Emerald Arrows */
export const GEM_ONLY_BACK: uint64 = 2 ** 10
/** Emerald, Ruby, Sapphire, Topaz */
export const GEM_ONLY_FUR: uint64 = 2 ** 8 + 2 ** 17 + 2 ** 18 + 2 ** 20
/** Emerald Cloak, Ruby CyberTux, Sapphire Mage Cloak, Topaz Detective Suit */
export const GEM_ONLY_BODY: uint64 = 2 ** 11 + 2 ** 24 + 2 ** 26 + 2 ** 34
/** Ruby Demon Horns, Sapphire Mage Hat, and the five two-part heads */
export const GEM_ONLY_HEAD: uint64 = 2 ** 18 + 2 ** 21 + 2 ** 30 + 2 ** 31 + 2 ** 32 + 2 ** 33 + 2 ** 34
/** Topaz Detective Pipe */
export const GEM_ONLY_SNOUT: uint64 = 2 ** 25

// Eyes that do not fit some heads and bodies (the generator's rule). Bit n is eye id n.
export const EYES_SNORKEL: uint64 = 2 ** 14
export const EYES_BEANIE: uint64 = 2 ** 12 + 2 ** 14
/** Safety Goggles, Snorkel, Snow Goggles */
export const EYES_GOGGLES: uint64 = 2 ** 12 + 2 ** 14 + 2 ** 15
export const EYES_BUSHY: uint64 = 2 ** 5
export const EYES_TECH: uint64 = 2 ** 19
/** Beret */
export const HEAD_BERET: uint64 = 2
/** Beanie */
export const HEAD_BEANIE: uint64 = 22
/** Biker Helmet, Mage Hats, Mushroom Head, Third Eye and its combinations, Ushanka, Viking and Watermelon Helmets */
export const HEADS_NO_GOGGLES: uint64 =
  2 ** 3 + 2 ** 14 + 2 ** 15 + 2 ** 21 + 2 ** 24 + 2 ** 27 + 2 ** 28 + 2 ** 29 + 2 ** 30 + 2 ** 31 + 2 ** 34
/** Biker Helmet, Viking Helmet, Watermelon Helmet */
export const HEADS_NO_TECH: uint64 = 2 ** 3 + 2 ** 28 + 2 ** 29
/** Mage Hat, Sapphire Mage Hat */
export const HEADS_NO_BUSHY: uint64 = 2 ** 14 + 2 ** 21
/** Dino Suit, Fish Suit */
export const BODIES_NO_GOGGLES_OR_TECH: uint64 = 2 ** 8 + 2 ** 13

// A pool is eight slots (background excluded) of one count byte and up to 16 distinct trait ids.
export const POOL_CHOICES: uint64 = 16
export const POOL_SLOT_SIZE: uint64 = 17
export const POOL_SIZE: uint64 = 136

/** Omnigem unit names are AOG0001 to AOG5000. The generator left 0001 to 0249 for diamonds. */
export const UNIT_PREFIX = 'AOG'
export const LAST_DIAMOND_SERIAL: uint64 = 249
export const LAST_SERIAL: uint64 = 5000
/** One bit per serial. */
export const SERIALS_SIZE: uint64 = 626

/** Combinations one draw tries before it gives up. */
export const DRAW_ATTEMPTS: uint64 = 8

// Randomness beacon timing, the same as raffles.
export const DRAW_DELAY_ROUNDS: uint64 = 8
export const BEACON_ROUND_INTERVAL: uint64 = 8
export const BEACON_LAG_ROUNDS: uint64 = 4
export const BEACON_MAX_WAIT_ROUNDS: uint64 = 1000

/** Storage of one combination box: 2500 + 400 * (10 + 8). Held for a claimed diamond until its first draw. */
export const COMBO_MBR: uint64 = 9_700
/** Storage of one request box: 2500 + 400 * (9 + 59). Returned to the requester at the draw. */
export const REQUEST_MBR: uint64 = 29_700

export const BoxPrefixCombos = 'c'
export const BoxPrefixDogs = 'd'
export const BoxPrefixPools = 'p'
export const BoxPrefixRequests = 'r'
export const BoxPrefixCards = 'k'
export const BoxPrefixOwners = 'o'
export const BoxPrefixDiamonds = 'q'
export const BoxKeySerials = 'serials'
