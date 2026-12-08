/** Box prefix of the BadgeVault. */
export const BadgeVaultBoxPrefixBadges = 'b'
export const BadgeVaultBoxPrefixUnits = 'n'

/** Box prefix of the BadgeRegistry. */
export const BadgeRegistryBoxPrefixIssuers = 'i'

/** Badge flags. */
export const BadgePermanent = 1

/** Box sizes, for the MBR quotes. Keys include their one-byte prefix. */
export const BadgeKeyBytes = 41 // 'b' + holder (32) + asset (8)
export const BadgeValueBytes = 57 // issuer (32) + classId (8) + flags (1) + round (8) + timestamp (8)
export const UnitsKeyBytes = 9 // 'n' + asset (8)
export const UnitsValueBytes = 8 // badges of the asset in the vault
export const BoxFlatMbr = 2_500
export const BoxByteMbr = 400

/** Registry profile limits, in bytes. */
export const MaxIssuerNameBytes = 64
export const MaxIssuerUriBytes = 256

