import { BaseSDK } from "../../base";
import { BadgesPluginContractArgs, BadgesPluginContractClient } from "../../generated/BadgesPluginContractClient";
import { MaybeSigner, NewContractSDKParams, PluginSDKReturn } from "../../types";
type ContractArgs = BadgesPluginContractArgs["obj"];
type Wrap<T> = Omit<T, 'wallet' | 'rekeyBack'> & MaybeSigner & {
    rekeyBack?: boolean;
};
type GrantArgs = Wrap<ContractArgs['grant(uint64,bool,address,uint64,bool,byte[],byte[],byte[],byte[32])uint64']>;
type RevokeArgs = Wrap<ContractArgs['revoke(uint64,bool,address,uint64)void']>;
type MakePermanentArgs = Wrap<ContractArgs['makePermanent(uint64,bool,address,uint64)void']>;
type SetIssuerArgs = Wrap<ContractArgs['setIssuer(uint64,bool,string,string,string)void']>;
type RemoveIssuerArgs = Wrap<ContractArgs['removeIssuer(uint64,bool)void']>;
type SetListedArgs = Wrap<ContractArgs['setListed(uint64,bool,address,bool)void']>;
/**
 * ARC-58 plugin for the badge vault and registry. Each method, called without arguments, returns the
 * permission entry for installing it; called with arguments, it returns the plugin call for
 * `wallet.usePlugin`. The wallet's spending account is the issuer and pays every deposit.
 */
export declare class BadgesPluginSDK extends BaseSDK<BadgesPluginContractClient> {
    constructor(params: NewContractSDKParams);
    private plugin;
    grant(args?: GrantArgs): PluginSDKReturn;
    revoke(args?: RevokeArgs): PluginSDKReturn;
    makePermanent(args?: MakePermanentArgs): PluginSDKReturn;
    setIssuer(args?: SetIssuerArgs): PluginSDKReturn;
    removeIssuer(args?: RemoveIssuerArgs): PluginSDKReturn;
    setListed(args?: SetListedArgs): PluginSDKReturn;
}
export {};
