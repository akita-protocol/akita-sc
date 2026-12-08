# Badges: vault, registry and wallet plugin

Badges are NFTs that any account or app can grant to any account. The **BadgeVault** keeps them
for the holder, so the holder never has to opt in to a badge asset, or do anything at all, to
receive one. Every badge has one of two modes, chosen by the issuer when it grants the badge:

| Mode | Issuer can revoke | Holder can discard | Anyone can transfer | Holder can hide |
|---|---|---|---|---|
| Revocable (semi soul-bound) | yes | yes | no | yes |
| Permanent (soul-bound) | no | no | no | yes |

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

- **Grant.** Anyone, as the issuer (the sender), calls `grant(payment, holder, classId, permanent, assetName,
  unitName, url, metadataHash)`. The vault creates a 1-of-1 ASA and keeps it: creator and manager
  are the vault, reserve is the holder, and there is no freeze or clawback address. `classId` is the
  issuer's own number for the kind of badge. `url` and `metadataHash` follow ARC-3; point them at
  the record that justifies the badge.
- **Revoke and discard.** `revoke(holder, asset)` by the issuer and `discard(asset)` by the holder
  both destroy the asset, so a removed badge can never be granted again or reach anyone else. Both
  fail on a permanent badge.
- **Hide.** `setHidden(asset, hidden)` by the holder sets a flag. Clients should leave hidden
  badges off the profile. Since anyone can grant, and a permanent badge can't be removed, this is
  how a holder deals with an unwanted one. Clients can also show only badges from issuers the DAO
  listed in the registry, or from issuers the user follows.
- **Reads.** `getBadge(holder, asset)` and `grantCost()`.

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

ARC-58 plugin so Akita wallets can hold and issue badges. The wallet's spending account is the
holder or issuer and pays every deposit. Holder methods: `discard`, `setHidden`. Issuer methods: `grant`, `revoke`, `makePermanent`, `setIssuer`,
`removeIssuer`. DAO method: `setListed`.

## Deposits

| What | Paid by | Refunded to | Amount |
|---|---|---|---|
| Badge box (41-byte name, 57-byte value) and asset | the issuer | the issuer, on revoke or discard | 41,700 + 100,000 µA |
| Issuer profile box | the issuer | the issuer | 2,500 + 400 × (33 + profile bytes) µA |

A permanent badge's deposit is never refunded.

## Box layouts

- Badge: name `"b" || holder || asset` (41 bytes, so a holder's badges share a prefix), value
  `issuer (32) || classId (8) || flags (1) || round (8) || timestamp (8)`. Flags: `1` permanent,
  `2` hidden.
- Issuer: name `"i" || issuer`, value the ARC-4 encoding of
  `(uint64 app, bool listed, string name, string image, string criteria)`.

## SDK

`akita-sdk/badges` exports `BadgeVaultSDK`, `BadgeRegistrySDK`, the box-name helpers,
`decodeBadge` and the error translator. `BadgeVaultSDK.listBadges(holder)` reads a holder's
badges from the vault's boxes. `akita-sdk/wallet` exports `BadgesPluginSDK`.

## Not done yet

- Deploy scripts and rollout steps. Nothing is deployed to any network.
- The review-badge issuer app.
- Clients: the Badges tab and hiding badges in akita-rn and akita-desktop.
