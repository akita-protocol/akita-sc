import algosdk from 'algosdk';
export declare const SITE_FALCON_SCHEME: "falcon-1024";
export declare const SITE_FALCON_PRF_SALT_LABEL = "akita/falcon-1024-site-prf-salt/v1";
export declare const SITE_FALCON_SEED_INFO = "akita/falcon-1024-site-seed/v1";
export declare const FALCON_PRF_LENGTH = 32;
export declare const FALCON_SEED_LENGTH = 32;
export declare const FALCON_1024_PUBLIC_KEY_LENGTH = 1793;
/**
 * The PRF input that unlocks a site's Falcon caller. Public and the same for
 * every site; the authenticator mixes in the credential's own secret.
 */
export declare const SITE_FALCON_PRF_SALT: Uint8Array;
/** The Falcon-1024 primitives this module needs. */
export interface Falcon1024Binding {
    /** Generates a keypair, deterministically from `seed` when given. */
    generateKey(seed?: Uint8Array): {
        publicKey: Uint8Array;
        privateKey: Uint8Array;
    };
    /** Signs `message` with a compressed (variable-length) Falcon-1024 signature. */
    signCompressed(privateKey: Uint8Array, message: Uint8Array): Uint8Array;
    /** Verifies a compressed signature. May return false or throw when invalid. */
    verifyCompressed(publicKey: Uint8Array, signature: Uint8Array, message: Uint8Array): boolean;
}
/** The public half of a site's Falcon caller, safe to store and send. */
export interface SiteFalconAccount {
    scheme: typeof SITE_FALCON_SCHEME;
    publicKey: Uint8Array;
    /** Unpadded base64url of {@link publicKey}. */
    publicKeyBase64Url: string;
    /** The native Falcon-1024 Algorand address. */
    address: string;
}
export declare function falconPublicKeyFromBase64Url(value: string): Uint8Array;
/** The 32-byte Falcon keygen seed for a site passkey's PRF output. The caller zeroes it. */
export declare function deriveSiteFalconSeed(sitePrf: Uint8Array): Uint8Array;
/** The native Algorand address of a Falcon-1024 public key. */
export declare function falconAddress(publicKey: Uint8Array): string;
export declare function siteFalconAccountFromPublicKey(publicKey: Uint8Array): SiteFalconAccount;
/** Derives the public Falcon caller for a site passkey's PRF output. */
export declare function deriveSiteFalconAccount(falcon: Falcon1024Binding, sitePrf: Uint8Array): SiteFalconAccount;
/**
 * Signs `indexesToSign` of `txnGroup` with the Falcon key unlocked by
 * `sitePrf`. A PRF output that derives a different key than `expectedPublicKey`
 * is refused. Each signature is verified before it is returned, and the seed
 * and private key are zeroed before this returns.
 */
export declare function signTransactionsWithSiteFalcon(params: {
    falcon: Falcon1024Binding;
    sitePrf: Uint8Array;
    expectedPublicKey: Uint8Array;
    txnGroup: algosdk.Transaction[];
    indexesToSign: number[];
}): Promise<Uint8Array[]>;
/**
 * A signer that attaches the Falcon public key with an empty signature, for
 * simulating a group so algod charges the post-quantum fee without a prompt.
 */
export declare function siteFalconEmptySigner(publicKey: Uint8Array): algosdk.TransactionSigner;
/**
 * The transaction signer for a site's Falcon caller. `unlock` returns the
 * site passkey's PRF output for {@link SITE_FALCON_PRF_SALT}; it is called once
 * per group signed, so each group gets its own passkey prompt. The signer
 * carries its empty signer, so the SDK simulates and pays the PQ fee.
 */
export declare function createSiteFalconSigner(params: {
    falcon: Falcon1024Binding | (() => Promise<Falcon1024Binding>);
    publicKey: Uint8Array;
    unlock: (txnGroup: algosdk.Transaction[], indexesToSign: number[]) => Promise<Uint8Array>;
}): algosdk.TransactionSigner;
/**
 * Marks any signer (a wallet adapter's, say) as signing for the Falcon key
 * `publicKey`, so SDK groups simulate with its envelope and pay the
 * post-quantum fee.
 */
export declare function withSiteFalconFees(signer: algosdk.TransactionSigner, publicKey: Uint8Array): algosdk.TransactionSigner;
