import { describe, expect, test } from 'vitest'
import { ALGORAND_ZERO_ADDRESS_STRING } from 'algosdk'
import { WalletSDK } from './index'
import { EscrowNotFoundError, escrowInfoExists, PluginNotFoundError, pluginInfoExists } from './errors'

// arc58_getPlugins / arc58_getNamedPlugins / arc58_getEscrows answer a missing key with an all-zero
// entry instead of failing. Reading that entry as "installed" made apps skip creating the escrow,
// and the wallet then rejected the opt-in with ERR:errNesc.
const plugin = (start: bigint) => [0n, 0, 0n, 0n, [], false, false, false, false, false, 0n, start]
const escrow = (id: bigint, address = ALGORAND_ZERO_ADDRESS_STRING) => [id, address, false]

function wallet(answers: { plugins?: unknown[], named?: unknown[], escrows?: unknown[] }): WalletSDK {
  const send = {
    arc58GetPlugins: async () => ({ return: answers.plugins }),
    arc58GetNamedPlugins: async () => ({ return: answers.named }),
    arc58GetEscrows: async () => ({ return: answers.escrows }),
  }
  return Object.assign(Object.create(WalletSDK.prototype), { client: { send } }) as WalletSDK
}

const key = { plugin: 42n, caller: ALGORAND_ZERO_ADDRESS_STRING, escrow: 'inference' }

describe('reading entries the wallet does not have', () => {
  test('a missing grant throws PluginNotFoundError', async () => {
    await expect(wallet({ plugins: [plugin(0n)] }).getPluginByKey(key)).rejects.toBeInstanceOf(PluginNotFoundError)
    await expect(wallet({ named: [plugin(0n)] }).getPluginByName('inference')).rejects.toBeInstanceOf(PluginNotFoundError)
  })

  test('an installed grant comes back with its methods', async () => {
    const info = await wallet({ plugins: [plugin(1_700_000_000n)] }).getPluginByKey(key)
    expect(info.start).toBe(1_700_000_000n)
    expect(info.methods).toEqual([])
  })

  test('a missing escrow throws EscrowNotFoundError, a real one comes back', async () => {
    await expect(wallet({ escrows: [escrow(0n)] }).getEscrow('inference')).rejects.toBeInstanceOf(EscrowNotFoundError)
    expect((await wallet({ escrows: [escrow(7n)] }).getEscrow('inference')).id).toBe(7n)
  })

  test('the exists helpers read the all-zero answer as missing', () => {
    expect(pluginInfoExists(undefined)).toBe(false)
    expect(pluginInfoExists({ start: 0n })).toBe(false)
    expect(pluginInfoExists({ start: 5 })).toBe(true)
    expect(escrowInfoExists({ id: 0n })).toBe(false)
    expect(escrowInfoExists({ id: 9n })).toBe(true)
  })
})
