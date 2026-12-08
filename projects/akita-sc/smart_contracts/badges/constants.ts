/** Box prefix of the BadgeVault. */
export const BadgeVaultBoxPrefixBadges = 'b'

/** Box prefix of the BadgeRegistry. */
export const BadgeRegistryBoxPrefixIssuers = 'i'

/** Badge flags. */
export const BadgePermanent = 1
export const BadgeHidden = 2
export const BadgeAllFlags = 3

/** Box sizes, for the MBR quotes. Keys include their one-byte prefix. */
export const BadgeKeyBytes = 41 // 'b' + holder (32) + asset (8)
export const BadgeValueBytes = 57 // issuer (32) + classId (8) + flags (1) + round (8) + timestamp (8)
export const BoxFlatMbr = 2_500
export const BoxByteMbr = 400

/** Registry profile limits, in bytes. */
export const MaxIssuerNameBytes = 64
export const MaxIssuerUriBytes = 256

