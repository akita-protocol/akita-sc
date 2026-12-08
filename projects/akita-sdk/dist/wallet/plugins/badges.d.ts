import { BaseSDK } from "../../base";
import { BadgesPluginContractArgs, BadgesPluginContractClient } from "../../generated/BadgesPluginContractClient";
import { MaybeSigner, NewContractSDKParams, PluginSDKReturn } from "../../types";
type ContractArgs = BadgesPluginContractArgs["obj"];
type Wrap<T> = Omit<T, 'wallet' | 'rekeyBack'> & MaybeSigner & {
    rekeyBack?: boolean;
};
type GrantArgs = Wrap<ContractArgs['grant(uint64,bool,uint64,address,uint64,bool)void']>;
type MintAndGrantArgs = Wrap<ContractArgs['mintAndGrant(uint64,bool,address,uint64,bool,byte[],byte[],byte[],byte[32])uint64']>;
type RevokeArgs = Wrap<ContractArgs['revoke(uint64,bool,address,uint64)void']>;
type MakePermanentArgs = Wrap<ContractArgs['makePermanent(uint64,bool,address,uint64)void']>;
type SetIssuerArgs = Wrap<ContractArgs['setIssuer(uint64,bool,string,string,string)void']>;
type ProposeDesignArgs = Wrap<ContractArgs['proposeDesign(uint64,bool,byte[32],string)void']>;
type RemoveDesignArgs = Wrap<ContractArgs['removeDesign(uint64,bool,byte[32])void']>;
type SetDesignApprovedArgs = Wrap<ContractArgs['setDesignApproved(uint64,bool,byte[32],bool)void']>;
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
    /** Grant a badge NFT the spending account minted (one unit, no freeze or clawback). */
    grant(args?: GrantArgs): PluginSDKReturn;
    /** Mint a badge NFT from the spending account and grant it in the same call. */
    mintAndGrant(args?: MintAndGrantArgs): PluginSDKReturn;
    revoke(args?: RevokeArgs): PluginSDKReturn;
    makePermanent(args?: MakePermanentArgs): PluginSDKReturn;
    setIssuer(args?: SetIssuerArgs): PluginSDKReturn;
    removeIssuer(args?: RemoveIssuerArgs): PluginSDKReturn;
    setListed(args?: SetListedArgs): PluginSDKReturn;
    /** Propose a badge design (by its metadata hash) for the DAO to approve. */
    proposeDesign(args?: ProposeDesignArgs): PluginSDKReturn;
    removeDesign(args?: RemoveDesignArgs): PluginSDKReturn;
    /** DAO wallet only: approve a design once it renders, or withdraw the approval. */
    setDesignApproved(args?: SetDesignApprovedArgs): PluginSDKReturn;
}
export {};
