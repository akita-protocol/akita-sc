/**
 * Box prefixes of the BadgeVault. A consent box name is holder || issuer with no prefix, because
 * a box name is at most 64 bytes; badge names are 41 bytes, so the two never collide.
 */
export const BadgeVaultBoxPrefixConsents = ''
export const BadgeVaultBoxPrefixBadges = 'b'

/** Box prefix of the BadgeRegistry. */
export const BadgeRegistryBoxPrefixIssuers = 'i'

/**
 * Consent modes, a bitmask a holder sets per issuer. An issuer can grant a badge only in a mode the
 * holder's consent includes, and can make a badge permanent only while the consent includes
 * ConsentPermanent.
 */
export const ConsentRevocable = 1
export const ConsentPermanent = 2
export const ConsentAll = 3

/** Badge flags. */
export const BadgePermanent = 1
export const BadgeHidden = 2
export const BadgeAllFlags = 3

/** Box sizes, for the MBR quotes. Keys include their one-byte prefix. */
export const ConsentKeyBytes = 64 // holder (32) + issuer (32)
export const ConsentValueBytes = 1 // modes
export const BadgeKeyBytes = 41 // 'b' + holder (32) + asset (8)
export const BadgeValueBytes = 57 // issuer (32) + classId (8) + flags (1) + round (8) + timestamp (8)
export const BoxFlatMbr = 2_500
export const BoxByteMbr = 400

/** Registry profile limits, in bytes. */
export const MaxIssuerNameBytes = 64
export const MaxIssuerUriBytes = 256

