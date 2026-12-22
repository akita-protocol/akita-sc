/**
 * Helpers for driving a voted proposal once the DAO is initialized (`dao:vote`, docs/dao-launch/PLAYBOOK.md):
 * create as a staker, submit, vote, finalize after the vote's duration, execute.
 */
import type { SDKClient } from 'akita-sdk'
import type { ProposalAction } from 'akita-sdk/dao'

export const PROPOSAL_STATUS: Record<number, string> = { 0: 'draft', 10: 'invalid', 20: 'voting', 30: 'rejected', 40: 'approved', 50: 'executed' }
export const VOTE_TYPES = { approve: 10, reject: 20, abstain: 30 } as const
export type VoteName = keyof typeof VOTE_TYPES

export function voteType(name: string): number {
  const v = VOTE_TYPES[name.toLowerCase() as VoteName]
  if (v === undefined) throw new Error(`Vote must be one of ${Object.keys(VOTE_TYPES).join(', ')} (got ${name})`)
  return v
}

/**
 * Proposal actions from JSON, in the SDK's ProposalAction shape. Integers above 2^53 must be written as
 * strings ending in `n` ("1000000000000n"), which become bigints; every other value is kept as written.
 */
export function parseActions(json: string): ProposalAction<SDKClient>[] {
  const parsed = JSON.parse(json, (_key, v) => (typeof v === 'string' && /^\d+n$/.test(v) ? BigInt(v.slice(0, -1)) : v))
  const actions = Array.isArray(parsed) ? parsed : [parsed]
  for (const a of actions) {
    if (typeof a !== 'object' || a === null || typeof a.type !== 'number') throw new Error('Each action needs a numeric "type" (ProposalActionEnum)')
  }
  return actions as ProposalAction<SDKClient>[]
}

/** When a vote can be finalized: after votingTs + duration (earlier only when the result can no longer change). */
export function finalizeAfter(votingTs: bigint, duration: bigint): bigint {
  return votingTs + duration + 1n
}
