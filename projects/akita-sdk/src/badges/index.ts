import { microAlgo } from '@algorandfoundation/algokit-utils';
import { BaseSDK } from '../base';
import { BadgeRegistryClient, BadgeRegistryFactory, DesignInfo, IssuerInfo } from '../generated/BadgeRegistryClient';
import { BadgeVaultClient, BadgeVaultFactory } from '../generated/BadgeVaultClient';
import { MaybeSigner, NewContractSDKParams } from '../types';
import { Badge, badgePrefix, BadgePermanent, decodeBadge, designBoxName } from './layout';

export * from './errors';
export * from './layout';
export type { DesignInfo, IssuerInfo } from '../generated/BadgeRegistryClient';


export type GrantParams = MaybeSigner & {
  /**
   * A badge NFT the sender minted: one unit, no decimals, no freeze or clawback address, and a
   * metadata hash that is one of the sender's approved designs.
   */
  asset: bigint;
  holder: string;
  classId: bigint;
  permanent?: boolean;
};

export type MintAndGrantParams = Omit<GrantParams, 'asset'> & {
  /** At most 32 bytes. */
  assetName: string;
  /** At most 8 bytes. */
  unitName: string;
  /** At most 96 bytes, such as an ARC-3 metadata URL ending in `#arc3`. */
  url: string;
  /** An approved design of the sender: see `designHash`. */
  metadataHash: Uint8Array;
};

export type HolderBadgeParams = MaybeSigner & { holder: string; asset: bigint };

/**
 * Badge vault: on-chain labels. Anyone grants revocable or permanent badges to anyone; only the
 * issuer can revoke a revocable one, and nobody can remove a permanent one. Every deposit is paid by the SDK in front of the call.
 */
export class BadgeVaultSDK extends BaseSDK<BadgeVaultClient> {
  constructor(params: NewContractSDKParams) {
    super({ factory: BadgeVaultFactory, ...params });
  }

  async grantCost(): Promise<bigint> {
    return await this.client.grantCost({ ...this.getReaderSendParams(), args: {} });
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

  /**
   * Put a badge NFT the sender minted into the vault for `holder`: the deposit, the grant call and
   * the transfer of the unit, in one group.
   */
  async grant(params: GrantParams): Promise<void> {
    const sendParams = this.getRequiredSendParams(params);
    const payment = await this.algorand.createTransaction.payment({
      ...sendParams,
      receiver: this.client.appAddress,
      amount: microAlgo(await this.grantCost()),
    });
    const transfer = await this.algorand.createTransaction.assetTransfer({
      ...sendParams,
      assetId: params.asset,
      receiver: this.client.appAddress,
      amount: 1n,
    });
    await this.client
      .newGroup()
      .grant({
        ...sendParams,
        args: {
          payment,
          asset: params.asset,
          holder: params.holder,
          classId: params.classId,
          permanent: params.permanent ?? false,
        },
      })
      .addTransaction(transfer, sendParams.signer)
      .send({ populateAppCallResources: true, coverAppCallInnerTransactionFees: true });
  }

  /**
   * Mint a badge NFT from the sender (its manager, with no freeze or clawback), then grant it to
   * `holder`. Returns the asset ID.
   */
  async mintAndGrant(params: MintAndGrantParams): Promise<bigint> {
    const sendParams = this.getRequiredSendParams(params);
    const { assetId } = await this.algorand.send.assetCreate({
      sender: sendParams.sender,
      signer: sendParams.signer,
      total: 1n,
      decimals: 0,
      assetName: params.assetName,
      unitName: params.unitName,
      url: params.url,
      metadataHash: params.metadataHash,
      manager: sendParams.sender,
    });
    await this.grant({ ...params, asset: assetId });
    return assetId;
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

}

export type SetIssuerParams = MaybeSigner & {
  name: string;
  image?: string;
  criteria?: string;
};

export type ProposeDesignParams = MaybeSigner & {
  /** The metadata hash the design's NFTs carry: see `designHash`. */
  hash: Uint8Array;
  /** Where the design's files are, for the DAO's review. At most 256 bytes. */
  uri: string;
};

/** Badge registry: issuer profiles, the DAO's listing, and the badge designs the DAO approved. */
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

  /** The design with this metadata hash, or undefined. */
  async getDesign(hash: Uint8Array): Promise<DesignInfo | undefined> {
    const box = await this.algorand.app.getBoxValue(this.appId, designBoxName(hash)).catch(() => undefined);
    if (box === undefined) return undefined;
    return await this.client.getDesign({ ...this.getReaderSendParams(), args: { hash } });
  }

  async isApprovedDesign(issuer: string, hash: Uint8Array): Promise<boolean> {
    return await this.client.isApprovedDesign({ ...this.getReaderSendParams(), args: { issuer, hash } });
  }

  /** Propose a badge design for the DAO to approve. The vault only takes NFTs of approved designs. */
  async proposeDesign({ sender, signer, hash, uri }: ProposeDesignParams): Promise<void> {
    const sendParams = this.getRequiredSendParams({ sender, signer });
    const amount = await this.client.designCost({ ...this.getReaderSendParams(), args: { uri } });
    const payment = await this.algorand.createTransaction.payment({
      ...sendParams,
      receiver: this.client.appAddress,
      amount: microAlgo(amount),
    });
    await this.client.send.proposeDesign({ ...sendParams, args: { payment, hash, uri } });
  }

  /** Remove a design the sender proposed. Badges already granted stay. Returns the refund. */
  async removeDesign({ sender, signer, hash }: MaybeSigner & { hash: Uint8Array }): Promise<bigint> {
    const sendParams = this.getRequiredSendParams({ sender, signer });
    const { return: refund } = await this.client.send.removeDesign({ ...sendParams, args: { hash } });
    return refund ?? 0n;
  }
}
