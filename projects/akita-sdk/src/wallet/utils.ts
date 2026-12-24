import { Address, decodeAddress } from "algosdk";
import { AllowanceInfo as SubAllowanceInfo } from "../generated/AbstractedAccountClient";
import { AddAllowanceArgs, AllowanceInfo, EscrowDeleteWarning, EscrowTeardown } from "./types";
import { encodeLease } from "@algorandfoundation/algokit-utils";
import { PluginHookParams, PluginTxn } from "../types";

type ComposerTransactionWithMaxFee<TFee> = {
  type: string;
  maxFee?: TFee;
};

/**
 * What a person has to be told before they confirm the delete of an escrow: what becomes of its
 * address. An escrow with app id 0 is an ordinary account rekeyed to the wallet, and any other is the
 * account of an app the escrow factory made.
 */
export function escrowDeleteWarnings(id: bigint, address: string): EscrowDeleteWarning[] {
  if (id === 0n) {
    return [{
      code: 'address-returns-to-its-key',
      message: `Deleting this escrow closes the account ${address} and ends its rekey to the wallet. `
        + 'From then on the address is controlled by whoever holds its private key, and no longer by this wallet. '
        + 'Anything sent to it afterwards goes to that key holder. This cannot be undone.',
    }];
  }
  return [{
    code: 'address-under-nobodys-control',
    message: `After this delete nobody controls the escrow's address ${address}. `
      + 'ALGO sent to it afterwards is lost for good. '
      + 'An asset can no longer be sent to it, because the address cannot opt in to one again. '
      + 'This cannot be undone.',
  }];
}

/** Throw, naming the reason, when an escrow cannot be deleted as the chain shows it. */
/**
 * Throws when the plan cannot be carried out. Only the wallet's own `deleteEscrow` can opt the
 * wallet's account in to the plan's `optIns` (a flash rekey to the admin), so anything else that
 * carries out a plan, such as a DAO or Guild proposal, leaves `canOptIn` unset and is refused while
 * the plan lists any.
 */
export function assertEscrowCanBeDeleted(plan: EscrowTeardown, unlock: boolean, canOptIn: boolean = false): void {
  const blockers = canOptIn || plan.optIns.length === 0
    ? plan.blockers
    : [...plan.blockers, `the wallet's account is not opted in to ${plan.optIns.join(', ')}, which the escrow holds: opt it in first`];
  if (blockers.length > 0) {
    throw new Error(`Escrow '${plan.escrow}' cannot be deleted: ${blockers.join('; ')}`);
  }
  if (plan.locked && !unlock) {
    throw new Error(`Escrow '${plan.escrow}' is locked: unlock it first, or pass unlock`);
  }
}

/**
 * Applies a default max fee to composer inputs that resolve to app calls.
 *
 * algokit-utils represents raw app calls as `appCall` and ABI app calls as
 * `methodCall` until the composer builds them. Both become application-call
 * transactions and require a max fee when inner-transaction fee coverage is
 * enabled.
 */
export function applyDefaultAppCallMaxFees<TFee>(
  transactions: ComposerTransactionWithMaxFee<TFee>[],
  maxFee: TFee,
): void {
  for (const transaction of transactions) {
    if (
      (transaction.type === 'appCall' || transaction.type === 'methodCall')
      && transaction.maxFee === undefined
    ) {
      transaction.maxFee = maxFee;
    }
  }
}


// AppCallParams | AppCreateParams | AppUpdateParams

// export function isAppCall(params: Txn): params is AppCallParams {
//   return params.type === 'appCall' && 'appId' in params;
// }

export function SpendAllowanceTypeFromString(type: string): bigint {
  switch (type) {
    case 'flat': { return 1n }
    case 'window': { return 2n }
    case 'drip': { return 3n }
    default: {
      throw new Error(`Invalid allowance type: ${type}`);
    }
  }
}

export function AllowancesToTuple(allowances: AddAllowanceArgs[]): [number | bigint, number | bigint, number | bigint, number | bigint, number | bigint, boolean][] {
  return allowances.map(({ asset, type, useRounds = false, ...rest }) => {
    const max = 'max' in rest ? rest.max : 0n;
    const interval = 'interval' in rest ? rest.interval : 0n;
    const amount = 'amount' in rest ? rest.amount : 'rate' in rest ? rest.rate : 0n;
    return [asset, SpendAllowanceTypeFromString(type), amount, max, interval, useRounds];
  }) as [number | bigint, number | bigint, number | bigint, number | bigint, number | bigint, boolean][];
}

export function AllowanceInfoTranslate(info: SubAllowanceInfo): AllowanceInfo {

  const commonFields = {
    last: info.last,
    start: info.start,
    useRounds: info.useRounds
  }

  switch (info.type) {
    case 1:
      return {
        type: 'flat',
        amount: info.amount,
        spent: info.spent,
        ...commonFields
      };
    case 2:
      return {
        type: 'window',
        amount: info.amount,
        spent: info.spent,
        interval: info.interval,
        ...commonFields
      };
    case 3:
      return {
        type: 'drip',
        lastLeftover: info.spent,
        max: info.max,
        rate: info.amount,
        interval: info.interval,
        ...commonFields
      };
    default:
      throw new Error(`Unknown allowance type ${info.type}`);
  }
}

export function executionBoxKey(lease: string): Uint8Array {

  const prefix = new Uint8Array(Buffer.from('x'));
  const encodedLease = encodeLease(lease)!;

  const result = new Uint8Array(prefix.length + encodedLease.length);
  result.set(prefix, 0);
  result.set(encodedLease, prefix.length);

  return result;
}

/**
 * Size of the wallet's execution key box (`'x' + lease`) for a key with `groups` group ids: an
 * `ExecutionInfo` of two rounds and a list of 32-byte ids, 20 B plus 32 B per group.
 */
export function executionKeyBoxBytes(groups: number): number {
  return 20 + 32 * groups;
}

export function domainBoxKey(address: string | Address): Uint8Array {
  return new Uint8Array(
    Buffer.concat([
      Buffer.from('d'),
      typeof address === 'string' ? decodeAddress(address).publicKey : address.publicKey
    ])
  );
}

export class ValueMap<K extends object, V> {
  private map = new Map<string, V>();
  private keyGenerator: (obj: K) => string;

  constructor(keyGenerator: (obj: K) => string, iterable?: Iterable<readonly [K | Partial<K> | string, V]>) {
    this.keyGenerator = keyGenerator;
    if (iterable) {
      for (const [key, value] of iterable) {
        this.set(key, value);
      }
    }
  }

  private generateKey(key: K | Partial<K> | string): string {
    if (typeof key === 'string') {
      return key;
    }
    // If it's a partial key, we need to call the key generator which should handle defaults
    return this.keyGenerator(key as K);
  }

  set(key: K | Partial<K> | string, value: V): this {
    const stringKey = this.generateKey(key);
    this.map.set(stringKey, value);
    return this;
  }

  get(key: K | Partial<K> | string): V | undefined {
    const stringKey = this.generateKey(key);
    return this.map.get(stringKey);
  }

  has(key: K | Partial<K> | string): boolean {
    const stringKey = this.generateKey(key);
    return this.map.has(stringKey);
  }

  delete(key: K | Partial<K> | string): boolean {
    const stringKey = this.generateKey(key);
    return this.map.delete(stringKey);
  }

  clear(): void {
    this.map.clear();
  }

  get size(): number {
    return this.map.size;
  }

  keys(): IterableIterator<string> {
    return this.map.keys();
  }

  values(): IterableIterator<V> {
    return this.map.values();
  }

  entries(): IterableIterator<[string, V]> {
    return this.map.entries();
  }

  forEach(callbackfn: (value: V, key: string, map: Map<string, V>) => void): void {
    this.map.forEach(callbackfn);
  }

  [Symbol.iterator](): IterableIterator<[string, V]> {
    return this.map[Symbol.iterator]();
  }
}

export const getTxns = async ({ }: PluginHookParams): Promise<PluginTxn[]> => []

