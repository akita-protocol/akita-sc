/**
 * ARC-65 error codes emitted by the AbstractedAccount (wallet) contracts.
 *
 * The contracts log `ERR:{code}` via `loggedAssert` / `loggedErr` before
 * failing, where `code` is one of the short alphanumeric tags in this file.
 * Keep this in sync with `akita-sc/smart_contracts/arc58/account/errors.ts` —
 * the short codes are the shared wire format between contract and SDK.
 * Tables include both current camelCase codes and legacy uppercase aliases.
 *
 * Use `translateWalletError(code)` to turn a code back into a human-readable
 * message for display in a UI or log.
 */
/**
 * Short code → human-readable message for every error the AbstractedAccount
 * contracts can emit. Ordered roughly the same way as the contract-side file.
 */
export declare const WALLET_ERROR_MESSAGES: Record<string, string>;
/**
 * Extracts the short code from an ARC-65 log entry.
 *
 * Accepts either the raw code (`NPLG`), a full ARC-65 log line
 * (`ERR:NPLG` / `AER:NPLG`), or an entry with an appended message
 * (`ERR:NPLG:Plugin does not exist`).
 *
 * Returns `undefined` if the input isn't a recognizable ARC-65 error string.
 */
export declare function parseWalletErrorCode(input: string): string | undefined;
/**
 * Translates a short wallet error code (or raw ARC-65 log entry) into a
 * human-readable message. Unknown codes pass through as-is so the caller
 * still sees *something* useful.
 */
export declare function translateWalletError(input: string): string;
/**
 * Thrown when a wallet has no grant under a plugin key or name.
 *
 * `arc58_getPlugins` and `arc58_getNamedPlugins` answer a missing key with an all-zero entry rather
 * than failing, so the SDK checks `start` and throws this instead of handing back an empty grant.
 */
export declare class PluginNotFoundError extends Error {
    readonly key: {
        plugin: bigint;
        caller: string;
        escrow: string;
    } | {
        name: string;
    };
    constructor(key: {
        plugin: bigint;
        caller: string;
        escrow: string;
    } | {
        name: string;
    });
}
/**
 * Thrown when a wallet has no escrow by that name.
 *
 * `arc58_getEscrows` answers a missing name with an all-zero entry rather than failing, so the SDK
 * checks `id` and throws this instead of handing back app 0 and the zero address.
 */
export declare class EscrowNotFoundError extends Error {
    readonly escrow: string;
    constructor(escrow: string);
}
/** Whether an `arc58_getPlugins` / `arc58_getNamedPlugins` entry is a real grant (not the all-zero answer for a missing key). */
export declare function pluginInfoExists(info: {
    start: bigint | number;
} | undefined): boolean;
/** Whether an `arc58_getEscrows` entry is a real escrow (not the all-zero answer for a missing name). */
export declare function escrowInfoExists(info: {
    id: bigint | number;
} | undefined): boolean;
