type ReadableAddress = string | import('algosdk').Address;
import { BaseSDK } from "../../base";
import { BadgesPluginContractArgs, BadgesPluginContractClient, BadgesPluginContractFactory } from "../../generated/BadgesPluginContractClient";
import { MaybeSigner, NewContractSDKParams, PluginHookParams, PluginSDKReturn, PluginTxn } from "../../types";
import { getTxns } from "../utils";

type ContractArgs = BadgesPluginContractArgs["obj"];
type Wrap<T> = Omit<T, 'wallet' | 'rekeyBack'> & MaybeSigner & { rekeyBack?: boolean };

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

type Method =
  | 'grant'
  | 'mintAndGrant'
  | 'revoke'
  | 'makePermanent'
  | 'setIssuer'
  | 'removeIssuer'
  | 'setListed'
  | 'proposeDesign'
  | 'removeDesign'
  | 'setDesignApproved';

/**
 * ARC-58 plugin for the badge vault and registry. Each method, called without arguments, returns the
 * permission entry for installing it; called with arguments, it returns the plugin call for
 * `wallet.usePlugin`. The wallet's spending account is the issuer and pays every deposit.
 */
export class BadgesPluginSDK extends BaseSDK<BadgesPluginContractClient> {

  constructor(params: NewContractSDKParams) {
    super({ factory: BadgesPluginContractFactory, ...params });
  }

  private plugin(methodName: Method, args?: MaybeSigner & { rekeyBack?: boolean } & Record<string, unknown>): PluginSDKReturn {
    const selectors = [this.client.appClient.getABIMethod(methodName).getSelector()];
    if (args === undefined) {
      return (_spendingAddress?: ReadableAddress) => ({ appId: this.client.appId, selectors, getTxns });
    }
    const { sender, signer, rekeyBack = true, ...rest } = args;
    const sendParams = this.getRequiredSendParams({ sender, signer });
    return (_spendingAddress?: ReadableAddress) => ({
      appId: this.client.appId,
      selectors,
      getTxns: async ({ wallet }: PluginHookParams) => {
        // Every method takes (wallet, rekeyBack, ...rest); the generated params builder checks the rest.
        const build = this.client.params[methodName] as (params: unknown) => Promise<unknown>;
        const params = await build({ ...sendParams, args: { wallet, rekeyBack, ...rest } });
        return [{ type: "methodCall", ...(params as object) }] as PluginTxn[];
      },
    });
  }

  /** Grant a badge NFT the spending account minted (one unit, no freeze or clawback). */
  grant(args?: GrantArgs): PluginSDKReturn { return this.plugin('grant', args); }
  /** Mint a badge NFT from the spending account and grant it in the same call. */
  mintAndGrant(args?: MintAndGrantArgs): PluginSDKReturn { return this.plugin('mintAndGrant', args); }
  revoke(args?: RevokeArgs): PluginSDKReturn { return this.plugin('revoke', args); }
  makePermanent(args?: MakePermanentArgs): PluginSDKReturn { return this.plugin('makePermanent', args); }
  setIssuer(args?: SetIssuerArgs): PluginSDKReturn { return this.plugin('setIssuer', args); }
  removeIssuer(args?: RemoveIssuerArgs): PluginSDKReturn { return this.plugin('removeIssuer', args); }
  setListed(args?: SetListedArgs): PluginSDKReturn { return this.plugin('setListed', args); }
  /** Propose a badge design (by its metadata hash) for the DAO to approve. */
  proposeDesign(args?: ProposeDesignArgs): PluginSDKReturn { return this.plugin('proposeDesign', args); }
  removeDesign(args?: RemoveDesignArgs): PluginSDKReturn { return this.plugin('removeDesign', args); }
  /** DAO wallet only: approve a design once it renders, or withdraw the approval. */
  setDesignApproved(args?: SetDesignApprovedArgs): PluginSDKReturn { return this.plugin('setDesignApproved', args); }
}
