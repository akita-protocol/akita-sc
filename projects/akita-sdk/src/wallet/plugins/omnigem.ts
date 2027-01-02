import { microAlgo } from '@algorandfoundation/algokit-utils';
import { BaseSDK } from '../../base';
import { OmnigemPluginArgs, OmnigemPluginClient, OmnigemPluginFactory } from '../../generated/OmnigemPluginClient';
import { encodeTraits, OmnigemTraits } from '../../omnigems/traits';
import { MaybeSigner, NewContractSDKParams, PluginHookParams, PluginSDKReturn } from '../../types';
import { getTxns } from '../utils';

type ReadableAddress = string | import('algosdk').Address;
type ContractArgs = OmnigemPluginArgs['obj'];

type PublishArgs = MaybeSigner & {
  rekeyBack?: boolean
  asset: bigint
  /** the traits the picture shows; pass the nine raw bytes for a blank Omnigem */
  traits: OmnigemTraits | Uint8Array
  /** the ARC-19 reserve address of the new metadata */
  reserve: string
};

type ConfigureArgs = MaybeSigner & {
  rekeyBack?: boolean
  config: ContractArgs['configure(uint64,bool,(address,uint64,bool,uint64,uint64,uint64,uint64,uint64,uint64,uint64),string)void']['config']
  cardUrl: string
};

/**
 * Publishes Omnigem pictures, and changes the Omnigem Kennel's settings, from the DAO wallet.
 * Grant the art server `publish()` only.
 */
export class OmnigemPluginSDK extends BaseSDK<OmnigemPluginClient> {

  constructor(params: NewContractSDKParams) {
    super({ factory: OmnigemPluginFactory, ...params });
  }

  private selectors(method: 'publish' | 'configure'): Uint8Array[] {
    return [this.client.appClient.getABIMethod(method).getSelector()];
  }

  publish(): PluginSDKReturn;
  publish(args: PublishArgs): PluginSDKReturn;
  publish(args?: PublishArgs): PluginSDKReturn {
    const plugin = { appId: this.client.appId, selectors: this.selectors('publish') };
    if (args === undefined) {
      // Called without arguments - return selector for method restrictions
      return () => ({ ...plugin, getTxns });
    }

    const { sender, signer, rekeyBack = true, asset, traits, reserve } = args;
    const sendParams = this.getRequiredSendParams({ sender, signer });
    return (_spendingAddress?: ReadableAddress) => ({
      ...plugin,
      getTxns: async ({ wallet }: PluginHookParams) => [{
        type: 'methodCall',
        ...(await this.client.params.publish({
          ...sendParams,
          args: { wallet, rekeyBack, asset, traits: traits instanceof Uint8Array ? traits : encodeTraits(traits), reserve },
          // the Kennel call and the asset update
          extraFee: microAlgo(2_000),
        })),
      }],
    });
  }

  configure(): PluginSDKReturn;
  configure(args: ConfigureArgs): PluginSDKReturn;
  configure(args?: ConfigureArgs): PluginSDKReturn {
    const plugin = { appId: this.client.appId, selectors: this.selectors('configure') };
    if (args === undefined) {
      return () => ({ ...plugin, getTxns });
    }

    const { sender, signer, rekeyBack = true, config, cardUrl } = args;
    const sendParams = this.getRequiredSendParams({ sender, signer });
    return (_spendingAddress?: ReadableAddress) => ({
      ...plugin,
      getTxns: async ({ wallet }: PluginHookParams) => [{
        type: 'methodCall',
        ...(await this.client.params.configure({
          ...sendParams,
          args: { wallet, rekeyBack, config, cardUrl },
          extraFee: microAlgo(1_000),
        })),
      }],
    });
  }
}
