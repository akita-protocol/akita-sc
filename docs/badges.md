# Badges: vault, registry and wallet plugin

Badges are on-chain labels: NFTs that any account or app (the issuer) can attach to any account
(the holder). The **BadgeVault** keeps them for the holder, so the holder never opts in to a badge
asset. A label is the issuer's statement about the holder, so the holder has no say over it: no
opt-in, no removal, no hiding. Every badge has one of two modes, chosen by the issuer when it grants
the badge:

| Mode | Issuer can revoke | Holder can remove | Anyone can transfer |
|---|---|---|---|
| Revocable (semi soul-bound) | yes | no | no |
| Permanent (soul-bound) | no | no | no |

An issuer can turn a revocable badge permanent, never the reverse.

This is phase 4 of the security review badges design. The review-badge issuer comes later, as the
first issuer app.

## Contracts

| Contract | Source | Updatable |
|---|---|---|
| `BadgeVault` | `projects/akita-sc/smart_contracts/badges/vault.algo.ts` | never |
| `BadgeRegistry` | `projects/akita-sc/smart_contracts/badges/registry.algo.ts` | by the DAO |
| `BadgesPluginContract` | `projects/akita-sc/smart_contracts/arc58/plugins/badges/contract.algo.ts` | never |

### BadgeVault

- **Grant.** The issuer mints the badge asset itself. The one hard rule is no clawback address,
  which can never be added later, so once the vault holds a unit only the vault can move it. Freeze,
  any number of units and decimals are all fine: one asset can badge many holders, one unit each,
  and each holder at most once. The issuer sends, in one group: a payment of `grantCost(asset)`,
  `grant(payment, asset, holder, classId, permanent)`, and right after it the transfer of one unit
  to the vault. On an asset's first badge the vault opts in inside the call and starts a unit count.
  It checks that the sender created the asset. The issuer stays creator and manager. `classId` is
  the issuer's own number for the kind of badge. `BadgeVaultSDK.grant` builds the group, and
  `mintAndGrant` mints first.
- **Revoke.** `revoke(holder, asset)`, only by the issuer that granted the badge, sends the unit
  back to the issuer and refunds the deposit. On the asset's last badge the vault also closes its
  holding to the issuer (with any units someone sent it outside a grant) and refunds the opt-in and
  the count. A unit never reaches anyone else. The issuer can grant it again later. It fails on a
  permanent badge. `makePermanent(holder, asset)` makes a revocable badge permanent.
- **The vault doesn't check the NFT's format.** Akita's clients only show badges whose metadata is
  in Akita's 3D badge format; anything else stays in the vault but isn't shown.
- **No holder methods.** Since anyone can label anyone, which labels to show is up to clients: for
  example only badges from issuers the DAO listed in the registry, or from issuers the user follows.
- **Reads.** `getBadge(holder, asset)` and `grantCost(asset)`. The ASA's reserve isn't the holder,
  so find a badge's holder from the vault's boxes or its `BadgeGranted` events.

Why the vault is never updatable: a permanent badge is permanent only because no code path can
remove it. If the DAO could update the vault, "permanent" would mean "until the DAO decides
otherwise". The vault reads no other app for the same reason, so nothing outside its own program
can change what it does. A bug fix means a new vault; permanent badges in this one stay where they
are.

### BadgeRegistry

Public profiles of issuers, keyed by the issuer's address: name, image URI, criteria URI, the
issuer's app ID when an app registered itself, and `listed`. An issuer calls
`setIssuer(payment, name, image, criteria)` and `removeIssuer()`. The DAO wallet calls
`setListed(issuer, listed)`. Any change to a profile clears `listed`, so a listed issuer cannot
swap its name or criteria after review.

The vault never reads the registry, so an unlisted or unregistered issuer can still grant. The
listing is for clients deciding which badges to show.

### BadgesPluginContract

ARC-58 plugin so Akita wallets can issue badges. The wallet's spending account is the issuer, mints
the assets and pays every deposit. Issuer methods: `mintAndGrant` (mints `total` units and grants
one), `grant`, `revoke`, `makePermanent`, `setIssuer`, `removeIssuer`. DAO method: `setListed`. A wallet needs nothing installed to hold badges.

## Deposits

| What | Paid by | Refunded to | Amount |
|---|---|---|---|
| Badge box (41-byte name, 57-byte value) | the issuer | the issuer, on revoke | 41,700 µA |
| The vault's opt-in and unit count box (9-byte name, 8-byte value), on an asset's first badge | the issuer | the issuer, on the asset's last revoke | 100,000 + 9,300 µA |
| Issuer profile box | the issuer | the issuer | 2,500 + 400 × (33 + profile bytes) µA |

The issuer also holds the minimum balance of each NFT it creates, as with any ASA.

A permanent badge's deposit is never refunded.

## Box layouts

- Badge: name `"b" || holder || asset` (41 bytes, so a holder's badges share a prefix), value
  `issuer (32) || classId (8) || flags (1) || round (8) || timestamp (8)`. Flags: `1` permanent.
- Issuer: name `"i" || issuer`, value the ARC-4 encoding of
  `(uint64 app, bool listed, string name, string image, string criteria)`.
- Unit count: name `"n" || asset`, value the number of badges of the asset in the vault (uint64).

## SDK

`akita-sdk/badges` exports `BadgeVaultSDK` (`grant`, `mintAndGrant`, `revoke`, `makePermanent`),
`BadgeRegistrySDK`, the box-name helpers, `decodeBadge` and the error translator. `BadgeVaultSDK.listBadges(holder)` reads a holder's
badges from the vault's boxes. `akita-sdk/wallet` exports `BadgesPluginSDK`.

## Not done yet

- Deployment. `npm run deploy:badges` (from `projects/akita-sc`) plans the deployment and sends nothing without `--confirm`. With `--confirm --manifest <receipt> --register` it creates BadgeRegistry, BadgeVault and BadgesPluginContract, funds each 0.1 ALGO and records `badgeRegistry`, `badgeVault` and `badgesPlugin` in the SDK and README. No DAO proposal is needed. Nothing is deployed to any network yet.
- The review-badge issuer app.
- Akita's 3D badge metadata format (the pin profile of the render-bundle ARC), and the client check that only shows badges in it.
- Clients: the Badges tab in akita-rn and akita-desktop, and which issuers' badges to show.
