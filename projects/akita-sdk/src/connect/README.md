# @akta/sdk/connect

Wire format for pairing two peers over a `liquid://` URI, then an authenticated WebRTC data channel.

Two families:

- **v1/v2 agent-install** — owner grants an agent address plugins + escrow allowances
- **v3 wallet-connect** — dApp pairs to Hyperspace, signs as a Falcon-1024 key unlocked by a site passkey's PRF


## Sequence

```mermaid
sequenceDiagram
  participant DApp
  participant Signaling
  participant Hyperspace
  participant Chain
  DApp->>DApp: create secret + requestId
  DApp->>Signaling: link(requestId)
  DApp->>DApp: show liquid:// URI with v and secret
  Hyperspace->>Signaling: scan, answer, ICE
  DApp->>Hyperspace: HMAC wallet-connect
  Hyperspace->>DApp: wallet-connect-approved
  DApp->>DApp: WebAuthn create, PRF, derive Falcon key
  DApp->>Hyperspace: HMAC wallet-connect-finalize
  Hyperspace->>Chain: grant caller approved plugins
  Hyperspace->>DApp: wallet-connect-ready
  DApp->>Chain: validateSession
```

Signaling only sees `requestId`. The HMAC secret stays in the QR.

## URI

`liquid://signal.akita.community?requestId=<uuid>&v=3&secret=<base64url>`

`origin` is the host only (`signal.akita.community`), not an `https://` URL.

```ts
import { encodeConnectUri, decodeConnectUri, createConnectSecret } from '@akta/sdk/connect'
const secret = createConnectSecret()
const uri = encodeConnectUri({ origin: 'signal.akita.community', requestId, v: 3, secret })
```

v3 requires `secret`. Legacy agent-install may omit `v` and `secret`.

## Authenticated envelopes

`authenticateConnectMessage`, `verifyConnectMessage`, `createNonceTracker`.

`mac` is HMAC-SHA256 over the canonical envelope (sorted keys) using the URI secret. Verify rejects a bad MAC, a foreign `requestId`, an expired stamp, or a reused nonce.

## wallet-connect v3 messages

| Type | Direction |
| --- | --- |
| `wallet-connect` | dApp → wallet |
| `wallet-connect-approved` | wallet → dApp |
| `wallet-connect-finalize` | dApp → wallet (passkey id, Falcon public key, Falcon caller) |
| `wallet-connect-ready` | wallet → dApp (`WalletConnectSession`) |
| `wallet-connect-revoke` / `-revoked` | teardown |
| `error` | either |

`WalletConnectSession`: `account`, `credential` (incl. caller), `plugins`, preview policy, optional `nativePreview` `{ endpoint, token }`, expiry.

### Wallet-created passkeys (`passkey.createdBy: 'wallet'`)

With `createdBy: 'wallet'` the dApp never registers a passkey. After the owner picks an account and approves, the wallet saves the site passkey in Akita Hyperspace from that account's root, derives the Falcon caller, grants it, and answers the `wallet-connect` request with `wallet-connect-ready` directly (no `-approved`, no `-finalize`). The session's credential carries the passkey id, so the dApp asks for that passkey (`get` with `allowCredentials`) whenever it signs, and the platform offers the Akita one without asking where to save a new passkey. A wallet that predates the field answers `wallet-connect-approved`; a dApp that sends it should then fall back to creating the passkey itself.

```mermaid
sequenceDiagram
  DApp->>Hyperspace: HMAC wallet-connect (passkey.createdBy = wallet)
  Hyperspace->>Hyperspace: owner picks account, approves
  Hyperspace->>Hyperspace: save site passkey from that account's root, derive Falcon caller
  Hyperspace->>Chain: grant caller approved plugins
  Hyperspace->>DApp: wallet-connect-ready
```

`transactionPreview`: `never` | `optional` | `required`. `required` means the dApp must publish the unsigned group before the passkey prompt.

### Sub-accounts (`account.escrow`, `newAccount`)

The owner may connect the dApp to a sub-account (an ARC-58 escrow) instead of the main account. The session's `account.escrow` then names it and `account.address` is the sub-account's address, which owns what the plugins do. The grants live in that escrow's scope, so every `arc58_rekeyToPlugin` the dApp sends must name it. Absent `escrow` means the main account (escrow `''`).

A request may add `newAccount: { name, allowances }` to suggest a sub-account of the dApp's own. The wallet offers it next to the owner's accounts and may change the name and limits. The allowances cap what plugin calls draw from the main account into the sub-account (`fundsRequest`).

## Site Falcon caller

New connections use a `WalletConnectFalconCredential` (`scheme: 'falcon-1024'`):

```
sitePrf = PRF(site passkey, SITE_FALCON_PRF_SALT)   // sha256("akita/falcon-1024-site-prf-salt/v1")
seed    = HKDF-SHA256(sitePrf, info "akita/falcon-1024-site-seed/v1", 32)
keypair = Falcon-1024 deterministic keygen(seed)
caller  = addressFromPQKey("f1", publicKey)
```

The passkey only unlocks the key. `createSiteFalconSigner` asks `unlock` for a fresh PRF output for every group it signs, then zeroes the PRF output, seed and private key. It carries its empty signer, so SDK groups simulate and pay the post-quantum fee (3 minimum fees per Falcon signature). `withSiteFalconFees` marks any other signer the same way, such as a wallet adapter's. The Falcon implementation is passed in (`Falcon1024Binding`), for example `@algorandfoundation/falcon-wasm`.

The wallet checks the caller by deriving the same PRF output from its own copy of the site passkey. `validateWalletConnectFinalizeRequest` refuses any other credential; `validateWalletConnectSession` still reads P-256 sessions so a wallet can show and revoke them.

## Passkey LogicSig (P-256, earlier sessions)

- `extractP256PublicKeyCoordinates`
- `compileP256PasskeyLogicSig`
- `getP256PasskeyCaller`
- `getPasskeyTransactionChallenge`
- `signTransactionsWithP256Passkey`

The challenge is the txid (single) or group id (atomic), base64url. The LogicSig uses `ecdsa_verify` secp256r1.

## agent-install v1/v2

v2 moves allowances to the request root. Plugins are `{ id, methods?: { name, cooldown }[] }`.

```ts
const request = {
  type: 'agent-install',
  walletAppId,
  plugins: [{ id: PAY_PLUGIN_APP_ID, methods: [{ name: 'pay', cooldown: 0n }] }],
  allowances: [{ escrow, asset: 0n, type: 'flat', amount: 1_000_000n }],
}
```

Success: `{ type: 'agent-install', walletAppId, escrowAddress, network }`.

## Exports

**URI:** `encodeConnectUri`, `decodeConnectUri`

**Auth:** `createConnectSecret`, `createConnectNonce`, `createNonceTracker`, `authenticateConnectMessage`, `verifyConnectMessage`, `validateConnectPayload`, `validateWalletConnectRequest`, `validateWalletConnectFinalizeRequest`, `validateWalletConnectSession`

**Falcon:** `SITE_FALCON_PRF_SALT`, `deriveSiteFalconSeed`, `deriveSiteFalconAccount`, `siteFalconAccountFromPublicKey`, `falconAddress`, `falconPublicKeyFromBase64Url`, `signTransactionsWithSiteFalcon`, `siteFalconEmptySigner`, `createSiteFalconSigner`, `withSiteFalconFees`, `isFalconCredential`, `validateFalconCredential`

**Passkey:** `extractP256PublicKeyCoordinates`, `getP256PasskeyTeal`, `compileP256PasskeyLogicSig`, `getP256PasskeyCaller`, `parseP256DerSignature`, `createP256PasskeyLogicSigArgs`, `getPasskeyTransactionChallenge`, `signTransactionsWithP256Passkey`

Browser WebRTC / WebAuthn / session store / use-wallet adapter live in `@akta/use-wallet-akita`, not here. See [`@akta/use-wallet-akita`](../../../../../akita-use-wallet/README.md).

v3 is local-only / unpublished.
