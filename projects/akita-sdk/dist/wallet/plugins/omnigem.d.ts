import { BaseSDK } from '../../base';
import { OmnigemPluginArgs, OmnigemPluginClient } from '../../generated/OmnigemPluginClient';
import { OmnigemTraits } from '../../omnigems/traits';
import { MaybeSigner, NewContractSDKParams, PluginSDKReturn } from '../../types';
type ContractArgs = OmnigemPluginArgs['obj'];
type PublishArgs = MaybeSigner & {
    rekeyBack?: boolean;
    asset: bigint;
    /** the traits the picture shows; pass the nine raw bytes for a blank Omnigem */
    traits: OmnigemTraits | Uint8Array;
    /** the ARC-19 reserve address of the new metadata */
    reserve: string;
};
type ConfigureArgs = MaybeSigner & {
    rekeyBack?: boolean;
    config: ContractArgs['configure(uint64,bool,(address,uint64,bool,uint64,uint64,uint64,uint64,uint64,uint64,uint64),string)void']['config'];
    cardUrl: string;
};
/**
 * Publishes Omnigem pictures, and changes the Omnigem Kennel's settings, from the DAO wallet.
 * Grant the art server `publish()` only.
 */
export declare class OmnigemPluginSDK extends BaseSDK<OmnigemPluginClient> {
    constructor(params: NewContractSDKParams);
    private selectors;
    publish(): PluginSDKReturn;
    publish(args: PublishArgs): PluginSDKReturn;
    configure(): PluginSDKReturn;
    configure(args: ConfigureArgs): PluginSDKReturn;
}
export {};
