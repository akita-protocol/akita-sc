import { BaseSDK } from "../../base";
import { BadgesPluginContractArgs, BadgesPluginContractClient } from "../../generated/BadgesPluginContractClient";
import { MaybeSigner, NewContractSDKParams, PluginSDKReturn } from "../../types";
type ContractArgs = BadgesPluginContractArgs["obj"];
type Wrap<T> = Omit<T, 'wallet' | 'rekeyBack'> & MaybeSigner & {
    rekeyBack?: boolean;
};
type SetConsentArgs = Wrap<ContractArgs['setConsent(uint64,bool,address,uint64)void']>;
type WithdrawConsentArgs = Wrap<ContractArgs['withdrawConsent(uint64,bool,address)void']>;
type DiscardArgs = Wrap<ContractArgs['discard(uint64,bool,uint64)void']>;
type SetHiddenArgs = Wrap<ContractArgs['setHidden(uint64,bool,uint64,bool)void']>;
type GrantArgs = Wrap<ContractArgs['grant(uint64,bool,address,uint64,bool,byte[],byte[],byte[],byte[32])uint64']>;
type RevokeArgs = Wrap<ContractArgs['revoke(uint64,bool,address,uint64)void']>;
type MakePermanentArgs = Wrap<ContractArgs['makePermanent(uint64,bool,address,uint64)void']>;
type SetIssuerArgs = Wrap<ContractArgs['setIssuer(uint64,bool,string,string,string)void']>;
type RemoveIssuerArgs = Wrap<ContractArgs['removeIssuer(uint64,bool)void']>;
type SetListedArgs = Wrap<ContractArgs['setListed(uint64,bool,address,bool)void']>;
/**
 * ARC-58 plugin for the badge vault and registry. Each method, called without arguments, returns the
 * permission entry for installing it; called with arguments, it returns the plugin call for
 * `wallet.usePlugin`. The wallet's spending account is the holder or issuer and pays every deposit.
 */
export declare class BadgesPluginSDK extends BaseSDK<BadgesPluginContractClient> {
    constructor(params: NewContractSDKParams);
    private plugin;
    setConsent(args?: SetConsentArgs): PluginSDKReturn;
    withdrawConsent(args?: WithdrawConsentArgs): PluginSDKReturn;
    discard(args?: DiscardArgs): PluginSDKReturn;
    setHidden(args?: SetHiddenArgs): PluginSDKReturn;
    grant(args?: GrantArgs): PluginSDKReturn;
    revoke(args?: RevokeArgs): PluginSDKReturn;
    makePermanent(args?: MakePermanentArgs): PluginSDKReturn;
    setIssuer(args?: SetIssuerArgs): PluginSDKReturn;
    removeIssuer(args?: RemoveIssuerArgs): PluginSDKReturn;
    setListed(args?: SetListedArgs): PluginSDKReturn;
}
export {};
