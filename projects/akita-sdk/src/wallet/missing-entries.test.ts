import { describe, expect, test } from 'vitest'
import { ALGORAND_ZERO_ADDRESS_STRING } from 'algosdk'
import { WalletSDK } from './index'
import { escrowInfoExists, PluginNotFoundError, pluginInfoExists } from './errors'

// arc58_getPlugins and arc58_getNamedPlugins answer a missing key with an all-zero entry instead of
// failing. Reading that entry as "installed" made apps skip creating the escrow, and the wallet then
// rejected the opt-in with ERR:errNesc.
const plugin = (start: bigint) => [0n, 0, 0n, 0n, [], false, false, false, false, false, 0n, start]

function wallet(answers: { plugins?: unknown[], named?: unknown[] }): WalletSDK {
  const send = {
    arc58GetPlugins: async () => ({ return: answers.plugins }),
    arc58GetNamedPlugins: async () => ({ return: answers.named }),
  }
  return Object.assign(Object.create(WalletSDK.prototype), { client: { send } }) as WalletSDK
}

const key = { plugin: 42n, caller: ALGORAND_ZERO_ADDRESS_STRING, escrow: 'inference' }
const SOME_ADDRESS = 'VCMJKWOY5P5P7SKMZFFOCEROPJCZOTIJMNIYNUCKH7LRO45JMJP6UYBIJA'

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

  test('pluginInfoExists reads start 0 as missing', () => {
    expect(pluginInfoExists(undefined)).toBe(false)
    expect(pluginInfoExists({ start: 0n })).toBe(false)
    expect(pluginInfoExists({ start: 5 })).toBe(true)
  })

  test('escrowInfoExists reads the zero address as missing, and keeps an adopted escrow with app 0', () => {
    expect(escrowInfoExists(undefined)).toBe(false)
    expect(escrowInfoExists({ address: ALGORAND_ZERO_ADDRESS_STRING })).toBe(false)
    expect(escrowInfoExists({ address: SOME_ADDRESS })).toBe(true)
  })
})
