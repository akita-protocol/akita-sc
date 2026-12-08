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

- **Grant.** The issuer mints the badge NFT itself: a 1-of-1 ASA (one unit, no decimals) with no
  freeze or clawback address. Those two can never be added later, so once the vault holds the unit
  only the vault can move it. The issuer then sends, in one group: a payment of `grantCost()`,
  `grant(payment, asset, holder, classId, permanent)`, and right after it the transfer of the unit
  to the vault. The vault opts in to the asset inside the call. It checks that the sender created
  the asset and that the asset's metadata hash is an approved design of the sender's (see below).
  The issuer stays creator and manager. `classId` is the issuer's own number for the kind of badge.
  `BadgeVaultSDK.grant` builds the group, and `mintAndGrant` mints first.
- **Revoke.** `revoke(holder, asset)`, only by the issuer that granted the badge, sends the NFT
  back to the issuer, closes the vault's holding and refunds the deposit. The NFT never reaches
  anyone else. The issuer can grant it again later, to anyone, under the same checks. It fails on a
  permanent badge. `makePermanent(holder, asset)` makes a revocable badge permanent.
- **No holder methods.** Since anyone can label anyone, which labels to show is up to clients: for
  example only badges from issuers the DAO listed in the registry, or from issuers the user follows.
- **Reads.** `getBadge(holder, asset)` and `grantCost()`. A badge NFT's ASA reserve is not the
  holder, so find a badge's holder from the vault's boxes or its `BadgeGranted` events.

Why the vault is never updatable: a permanent badge is permanent only because no code path can
remove it. If the DAO could update the vault, "permanent" would mean "until the DAO decides
otherwise". Only `grant` reads another app (the registry). `revoke` and `makePermanent` read
nothing, so neither the DAO nor a registry upgrade can remove a badge or change its mode; at most a
registry change can stop new grants. A bug fix means a new vault; permanent badges in this one stay
where they are.

### 3D pin designs

Akita's badges are 3D enamel pins (a pin meta JSON plus baked textures, about 400 KB, rendered by
the app). A contract can't open those files, so the check is a review, recorded in the registry:

1. The issuer writes the badge's ARC-3 metadata JSON, which names the pin's files, and puts the
   files on IPFS. The design's hash is the SHA-256 of that JSON (`designHash` in the SDK). Every
   NFT of the design carries it as its ASA metadata hash.
2. The issuer calls `proposeDesign(payment, hash, uri)` on the registry, paying `designCost(uri)`.
   The sender becomes the design's issuer. A hash can be proposed once.
3. The DAO wallet checks that the pin renders and calls `setDesignApproved(hash, true)`.
4. On every grant the vault asks `isApprovedDesign(sender, assetMetadataHash)` and rejects the NFT
   unless the design is approved and is the sender's own.

Withdrawing an approval (`setDesignApproved(hash, false)`) or removing a design
(`removeDesign(hash)`, by its issuer, refunded) stops new grants of it. Badges already granted stay.

### BadgeRegistry

Public profiles of issuers, keyed by the issuer's address: name, image URI, criteria URI, the
issuer's app ID when an app registered itself, and `listed`. An issuer calls
`setIssuer(payment, name, image, criteria)` and `removeIssuer()`. The DAO wallet calls
`setListed(issuer, listed)`. Any change to a profile clears `listed`, so a listed issuer cannot
swap its name or criteria after review. It also holds the designs above.

A profile isn't needed to grant: an unlisted or unregistered issuer can grant badges of its
approved designs. The listing is for clients deciding which badges to show.

### BadgesPluginContract

ARC-58 plugin so Akita wallets can issue badges. The wallet's spending account is the issuer, mints
the NFTs and pays every deposit. Issuer methods: `mintAndGrant`, `grant`, `revoke`,
`makePermanent`, `setIssuer`, `removeIssuer`, `proposeDesign`, `removeDesign`. DAO methods:
`setListed`, `setDesignApproved`. A wallet needs nothing installed to hold badges.

## Deposits

| What | Paid by | Refunded to | Amount |
|---|---|---|---|
| Badge box (41-byte name, 57-byte value) and the vault's opt-in | the issuer | the issuer, on revoke | 41,700 + 100,000 µA |
| Issuer profile box | the issuer | the issuer | 2,500 + 400 × (33 + profile bytes) µA |
| Design box | the issuer | the issuer, on `removeDesign` | 2,500 + 400 × (33 + 37 + URI bytes) µA |

The issuer also holds the minimum balance of each NFT it creates, as with any ASA.

A permanent badge's deposit is never refunded.

## Box layouts

- Badge: name `"b" || holder || asset` (41 bytes, so a holder's badges share a prefix), value
  `issuer (32) || classId (8) || flags (1) || round (8) || timestamp (8)`. Flags: `1` permanent.
- Issuer: name `"i" || issuer`, value the ARC-4 encoding of
  `(uint64 app, bool listed, string name, string image, string criteria)`.
- Design: name `"d" || metadata hash`, value the ARC-4 encoding of
  `(address issuer, bool approved, string uri)`.

## SDK

`akita-sdk/badges` exports `BadgeVaultSDK` (`grant`, `mintAndGrant`, `revoke`, `makePermanent`),
`BadgeRegistrySDK` (profiles and `proposeDesign`, `removeDesign`, `getDesign`), the box-name
helpers, `designHash`, `decodeBadge` and the error translator. `BadgeVaultSDK.listBadges(holder)` reads a holder's
badges from the vault's boxes. `akita-sdk/wallet` exports `BadgesPluginSDK`.

## Not done yet

- Deploy scripts and rollout steps. Nothing is deployed to any network.
- The review-badge issuer app.
- The vault is created with the registry's app ID. Deploy the registry first.
- What the pin metadata JSON must contain, and a check in the app that the files match it.
- Clients: the Badges tab in akita-rn and akita-desktop, and which issuers' badges to show.
