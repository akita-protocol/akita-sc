type ReadableAddress = string | import('algosdk').Address;
import { BaseSDK } from "../../base";
import { BadgesPluginContractArgs, BadgesPluginContractClient, BadgesPluginContractFactory } from "../../generated/BadgesPluginContractClient";
import { MaybeSigner, NewContractSDKParams, PluginHookParams, PluginSDKReturn, PluginTxn } from "../../types";
import { getTxns } from "../utils";

type ContractArgs = BadgesPluginContractArgs["obj"];
type Wrap<T> = Omit<T, 'wallet' | 'rekeyBack'> & MaybeSigner & { rekeyBack?: boolean };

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

type Method =
  | 'setConsent'
  | 'withdrawConsent'
  | 'discard'
  | 'setHidden'
  | 'grant'
  | 'revoke'
  | 'makePermanent'
  | 'setIssuer'
  | 'removeIssuer'
  | 'setListed';

/**
 * ARC-58 plugin for the badge vault and registry. Each method, called without arguments, returns the
 * permission entry for installing it; called with arguments, it returns the plugin call for
 * `wallet.usePlugin`. The wallet's spending account is the holder or issuer and pays every deposit.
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

  setConsent(args?: SetConsentArgs): PluginSDKReturn { return this.plugin('setConsent', args); }
  withdrawConsent(args?: WithdrawConsentArgs): PluginSDKReturn { return this.plugin('withdrawConsent', args); }
  discard(args?: DiscardArgs): PluginSDKReturn { return this.plugin('discard', args); }
  setHidden(args?: SetHiddenArgs): PluginSDKReturn { return this.plugin('setHidden', args); }
  grant(args?: GrantArgs): PluginSDKReturn { return this.plugin('grant', args); }
  revoke(args?: RevokeArgs): PluginSDKReturn { return this.plugin('revoke', args); }
  makePermanent(args?: MakePermanentArgs): PluginSDKReturn { return this.plugin('makePermanent', args); }
  setIssuer(args?: SetIssuerArgs): PluginSDKReturn { return this.plugin('setIssuer', args); }
  removeIssuer(args?: RemoveIssuerArgs): PluginSDKReturn { return this.plugin('removeIssuer', args); }
  setListed(args?: SetListedArgs): PluginSDKReturn { return this.plugin('setListed', args); }
}
