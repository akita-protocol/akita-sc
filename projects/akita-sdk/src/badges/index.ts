import { microAlgo } from '@algorandfoundation/algokit-utils';
import { BaseSDK } from '../base';
import { BadgeRegistryClient, BadgeRegistryFactory, IssuerInfo } from '../generated/BadgeRegistryClient';
import { BadgeVaultClient, BadgeVaultFactory } from '../generated/BadgeVaultClient';
import { MaybeSigner, NewContractSDKParams } from '../types';
import { Badge, badgePrefix, BadgeHidden, BadgePermanent, decodeBadge } from './layout';

export * from './errors';
export * from './layout';
export type { IssuerInfo } from '../generated/BadgeRegistryClient';

const enc = (s: string | Uint8Array) => (typeof s === 'string' ? new TextEncoder().encode(s) : s);
const ZERO_HASH = new Uint8Array(32);

export type SetConsentParams = MaybeSigner & {
  issuer: string;
  /** ConsentRevocable, ConsentPermanent or ConsentAll. */
  modes: number;
};

export type GrantParams = MaybeSigner & {
  holder: string;
  classId: bigint;
  permanent?: boolean;
  /** At most 32 bytes. */
  assetName: string | Uint8Array;
  /** At most 8 bytes. */
  unitName: string | Uint8Array;
  /** At most 96 bytes, such as an ARC-3 metadata URL ending in `#arc3`. */
  url: string | Uint8Array;
  /** 32 bytes; omit for none. */
  metadataHash?: Uint8Array;
};

export type HolderBadgeParams = MaybeSigner & { holder: string; asset: bigint };
export type OwnBadgeParams = MaybeSigner & { asset: bigint };

/**
 * Badge vault: holders consent to issuers, issuers grant revocable or permanent badges, holders hide
 * them or discard revocable ones. Every deposit is paid by the SDK in front of the call.
 */
export class BadgeVaultSDK extends BaseSDK<BadgeVaultClient> {
  constructor(params: NewContractSDKParams) {
    super({ factory: BadgeVaultFactory, ...params });
  }

  async grantCost(): Promise<bigint> {
    return await this.client.grantCost({ ...this.getReaderSendParams(), args: {} });
  }

  async consentCost(holder: string, issuer: string): Promise<bigint> {
    return await this.client.consentCost({ ...this.getReaderSendParams(), args: { holder, issuer } });
  }

  /** The modes `holder` allows `issuer`; 0 when there is no consent. */
  async getConsent(holder: string, issuer: string): Promise<number> {
    return Number(await this.client.getConsent({ ...this.getReaderSendParams(), args: { holder, issuer } }));
  }

  /** The badge, or undefined when `holder` has no badge `asset`. */
  async getBadge(holder: string, asset: bigint): Promise<Badge | undefined> {
    const view = await this.client.getBadge({ ...this.getReaderSendParams(), args: { holder, asset } });
    if (!view.exists) return undefined;
    return {
      asset,
      holder,
      issuer: view.issuer,
      classId: view.classId,
      permanent: (view.flags & BadgePermanent) !== 0,
      hidden: (view.flags & BadgeHidden) !== 0,
      round: view.round,
      timestamp: view.timestamp,
    };
  }

  /** Every badge `holder` has in the vault, read from its boxes. */
  async listBadges(holder: string): Promise<Badge[]> {
    const prefix = badgePrefix(holder);
    const names = await this.algorand.app.getBoxNames(this.appId);
    const mine = names.filter(
      ({ nameRaw }) => nameRaw.length === 41 && prefix.every((byte, i) => nameRaw[i] === byte),
    );
    const values = await this.algorand.app.getBoxValues(this.appId, mine.map(({ nameRaw }) => nameRaw));
    return mine.map(({ nameRaw }, i) => decodeBadge(nameRaw, values[i]));
  }

  /** Create or change the sender's consent for `issuer`. */
  async setConsent({ sender, signer, issuer, modes }: SetConsentParams): Promise<void> {
    const sendParams = this.getRequiredSendParams({ sender, signer });
    const amount = await this.consentCost(sendParams.sender.toString(), issuer);
    const payment = await this.algorand.createTransaction.payment({
      ...sendParams,
      receiver: this.client.appAddress,
      amount: microAlgo(amount),
    });
    await this.client.send.setConsent({ ...sendParams, args: { payment, issuer, modes: BigInt(modes) } });
  }

  async withdrawConsent({ sender, signer, issuer }: MaybeSigner & { issuer: string }): Promise<bigint> {
    const sendParams = this.getRequiredSendParams({ sender, signer });
    const { return: refund } = await this.client.send.withdrawConsent({
      ...sendParams,
      args: { issuer },
    });
    return refund ?? 0n;
  }

  /** Grant a badge to `holder`. Returns its asset ID. */
  async grant(params: GrantParams): Promise<bigint> {
    const sendParams = this.getRequiredSendParams(params);
    const payment = await this.algorand.createTransaction.payment({
      ...sendParams,
      receiver: this.client.appAddress,
      amount: microAlgo(await this.grantCost()),
    });
    const { return: asset } = await this.client.send.grant({
      ...sendParams,
      args: {
        payment,
        holder: params.holder,
        classId: params.classId,
        permanent: params.permanent ?? false,
        assetName: enc(params.assetName),
        unitName: enc(params.unitName),
        url: enc(params.url),
        metadataHash: params.metadataHash ?? ZERO_HASH,
      },
    });
    return asset!;
  }

  async revoke({ sender, signer, holder, asset }: HolderBadgeParams): Promise<bigint> {
    const sendParams = this.getRequiredSendParams({ sender, signer });
    const { return: refund } = await this.client.send.revoke({
      ...sendParams,
      args: { holder, asset },
    });
    return refund ?? 0n;
  }

  async makePermanent({ sender, signer, holder, asset }: HolderBadgeParams): Promise<void> {
    const sendParams = this.getRequiredSendParams({ sender, signer });
    await this.client.send.makePermanent({ ...sendParams, args: { holder, asset } });
  }

  async discard({ sender, signer, asset }: OwnBadgeParams): Promise<bigint> {
    const sendParams = this.getRequiredSendParams({ sender, signer });
    const { return: refund } = await this.client.send.discard({
      ...sendParams,
      args: { asset },
    });
    return refund ?? 0n;
  }

  async setHidden({ sender, signer, asset, hidden }: OwnBadgeParams & { hidden: boolean }): Promise<void> {
    const sendParams = this.getRequiredSendParams({ sender, signer });
    await this.client.send.setHidden({ ...sendParams, args: { asset, hidden } });
  }
}

export type SetIssuerParams = MaybeSigner & {
  name: string;
  image?: string;
  criteria?: string;
};

/** Badge registry: issuer profiles and the DAO's listing. */
export class BadgeRegistrySDK extends BaseSDK<BadgeRegistryClient> {
  constructor(params: NewContractSDKParams) {
    super({ factory: BadgeRegistryFactory, ...params });
  }

  async getIssuer(issuer: string): Promise<IssuerInfo | undefined> {
    const exists = await this.client.isIssuer({ ...this.getReaderSendParams(), args: { issuer } });
    if (!exists) return undefined;
    return await this.client.getIssuer({ ...this.getReaderSendParams(), args: { issuer } });
  }

  /** Create or replace the sender's profile. Any change clears the DAO's listing. */
  async setIssuer({ sender, signer, name, image = '', criteria = '' }: SetIssuerParams): Promise<void> {
    const sendParams = this.getRequiredSendParams({ sender, signer });
    const amount = await this.client.issuerCost({
      ...this.getReaderSendParams(),
      args: { issuer: sendParams.sender.toString(), name, image, criteria },
    });
    const payment = await this.algorand.createTransaction.payment({
      ...sendParams,
      receiver: this.client.appAddress,
      amount: microAlgo(amount),
    });
    await this.client.send.setIssuer({
      ...sendParams,
      args: { payment, name, image, criteria },
    });
  }

  async removeIssuer({ sender, signer }: MaybeSigner = {}): Promise<bigint> {
    const sendParams = this.getRequiredSendParams({ sender, signer });
    const { return: refund } = await this.client.send.removeIssuer({
      ...sendParams,
      args: {},
    });
    return refund ?? 0n;
  }
}
