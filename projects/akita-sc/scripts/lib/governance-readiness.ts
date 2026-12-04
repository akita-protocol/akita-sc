/**
 * Can stakers govern the DAO? A read-only check for the launch (`initialize()`, runbook I1) and for any time
 * after it. See docs/dao-launch/PLAYBOOK.md.
 *
 * After `initialize()` only votes change the DAO, and only an account with locked AKTA and BONES has power
 * (DAO-10). The DAO checks that both assets and a staking app are named; it cannot check that anyone can
 * actually propose or that a quorum can be reached. A DAO launched without that is stuck for good: no
 * proposal can pass, so none can lower a threshold either. This module answers those questions from the
 * Staking app's lock boxes and the DAO's nine proposal settings, with the DAO's own rules:
 *
 *   power  = min over AKTA/BONES of amount x min(days left, 365) / 365, and 0 with under a week left
 *   weight = min over AKTA/BONES of the locked amount, for locks that outlast the vote
 *   quorum = participation x min(total live locked AKTA, total live locked BONES)
 *   a proposal passes with turnout (summed weight) >= quorum and approvals >= approval x (approve + reject)
 */
import algosdk from 'algosdk'
import type { AlgorandClient } from '@algorandfoundation/algokit-utils'
import type { SDKClient } from 'akita-sdk'
import { type AkitaDaoSDK, type ProposalAction, ProposalActionEnum } from 'akita-sdk/dao'
import { proposeAndExecute } from '../utils'
import { PROPOSAL_SETTINGS_FIELDS, type Settings, type SettingsField } from './proposal-power'

export const DAY = 86_400n
export const WEEK = 7n * DAY
export const PERCENT = 1_000n // the DAO's 100% is 100_000
export const TOKEN = 1_000_000n
const LOCK_TYPE = 40

export type ProposalSettings = Settings
export type { SettingsField }
/** The nine proposal classes, in the DAO's UpdateFields names. */
export const SETTINGS_FIELDS: readonly SettingsField[] = PROPOSAL_SETTINGS_FIELDS.map(([field]) => field)

/**
 * The thresholds this repository proposes for launch (docs/dao-launch/PLAYBOOK.md, step L3), in base units.
 * Three classes: upgrades (code and anything that can move every asset), plugins and money, and routine
 * housekeeping. Durations and approvals follow what the DAO holds today (read 2026-12-01); power moves from
 * 200-600 (whole tokens, which base-unit comparison reads as under a thousandth of a token) to 10,000-50,000
 * tokens, and quorums from 40-80% to 20-30%, which a spread-out stake can reach. They are sized for a launch where a first BONES drop of a few tens of millions has reached
 * AKTA holders: a few hundred stakers can propose, and a quarter to a third of locked stake decides.
 */
export const LAUNCH_THRESHOLDS: Record<SettingsField, ProposalSettings> = (() => {
  const s = (powerTokens: bigint, days: bigint, participationPct: bigint, approvalPct: bigint): ProposalSettings => ({
    fee: 10_000_000n, power: powerTokens * TOKEN, duration: days * DAY, participation: participationPct * PERCENT, approval: approvalPct * PERCENT,
  })
  const upgrade = s(50_000n, 7n, 30n, 70n)
  const plugin = s(25_000n, 5n, 25n, 60n)
  const routine = s(10_000n, 4n, 20n, 60n)
  return {
    upgrade_app_ps: upgrade,
    add_plugin_ps: plugin,
    add_allowance_ps: plugin,
    new_escrow_ps: plugin,
    // Removals stay fast, as the deployed DAO has them: revoking a bad grant should not wait four days.
    remove_plugin_ps: { ...routine, duration: 2n * DAY },
    remove_execute_plugin_ps: { ...routine, duration: 1n * DAY },
    remove_allowance_ps: routine,
    toggle_escrow_lock_ps: routine,
    update_fields_ps: routine,
  }
})()

export type Lock = { amount: bigint; lastUpdate: bigint; expiration: bigint }
/** address -> asset -> LOCK stake */
export type Locks = Map<string, Map<bigint, Lock>>

/** One AKTA/BONES lock's power and weight at `now`, for a vote ending at `through` (the DAO's lockedThrough). */
export function lockedThrough(lock: Lock | undefined, now: bigint, through: bigint): { power: bigint; weight: bigint } {
  if (!lock || lock.expiration <= through) return { power: 0n, weight: 0n }
  const remaining = lock.expiration - now
  if (remaining < WEEK) return { power: 0n, weight: lock.amount }
  let days = remaining / DAY
  if (days > 365n) days = 365n
  return { power: (lock.amount * days) / 365n, weight: lock.amount }
}

export type Holder = { address: string; power: bigint; weight: bigint }

export type ClassReport = {
  field: SettingsField
  settings: ProposalSettings
  /** accounts whose power clears the proposal threshold now */
  proposers: number
  /** turnout the class needs, in base units of locked stake */
  quorum: bigint
  /** the fewest holders (largest first) whose weight reaches quorum; undefined: all of them together cannot */
  holdersForQuorum: number | undefined
}

export type GovernanceReport = {
  holders: Holder[]
  /** accounts with power > 0 (both assets locked, a week or more left) */
  voters: number
  lockedAkta: bigint
  lockedBones: bigint
  /** the quorum denominator: min(live locked AKTA, live locked BONES) */
  lockedStake: bigint
  /** the largest holder's share of all voters' weight, in the DAO's percent units */
  largestShare: bigint
  classes: ClassReport[]
  problems: string[]
  warnings: string[]
}

export type GovernanceTargets = {
  /** at least this many distinct accounts must be able to propose a routine change (update_fields) */
  minProposers: number
  /** quorum of every class must need at least this many holders (no single holder decides) */
  minHoldersForQuorum: number
}

export const LAUNCH_TARGETS: GovernanceTargets = { minProposers: 10, minHoldersForQuorum: 3 }

/**
 * Judge whether stakers can govern. `now` is the chain time; each class's quorum is judged for a vote of its
 * own duration starting now (locks that end before the vote does count for nothing).
 */
export function assessGovernance(
  locks: Locks,
  akta: bigint,
  bones: bigint,
  settings: Record<SettingsField, ProposalSettings>,
  now: bigint,
  targets: GovernanceTargets = LAUNCH_TARGETS,
): GovernanceReport {
  let lockedAkta = 0n
  let lockedBones = 0n
  for (const assets of locks.values()) {
    const a = assets.get(akta)
    const b = assets.get(bones)
    if (a && a.expiration > now) lockedAkta += a.amount
    if (b && b.expiration > now) lockedBones += b.amount
  }
  const lockedStake = lockedAkta < lockedBones ? lockedAkta : lockedBones

  const holdersAt = (through: bigint): Holder[] => {
    const out: Holder[] = []
    for (const [address, assets] of locks) {
      const a = lockedThrough(assets.get(akta), now, through)
      const b = lockedThrough(assets.get(bones), now, through)
      const power = a.power < b.power ? a.power : b.power
      const weight = a.weight < b.weight ? a.weight : b.weight
      if (power > 0n) out.push({ address, power, weight })
    }
    return out.sort((x, y) => (y.weight > x.weight ? 1 : y.weight < x.weight ? -1 : 0))
  }

  // Proposing reads power through one week from now (createOrUpdateProposal).
  const holders = holdersAt(now + WEEK)
  const totalWeight = holders.reduce((sum, h) => sum + h.weight, 0n)
  const largestShare = totalWeight === 0n ? 0n : (holders[0].weight * 100_000n) / totalWeight

  const classes: ClassReport[] = SETTINGS_FIELDS.map((field) => {
    const s = settings[field]
    const quorum = (lockedStake * s.participation) / 100_000n
    const voters = holdersAt(now + s.duration)
    let acc = 0n
    let holdersForQuorum: number | undefined
    for (let i = 0; i < voters.length; i++) {
      acc += voters[i].weight
      if (acc >= quorum && acc > 0n) { holdersForQuorum = i + 1; break }
    }
    return { field, settings: s, proposers: holders.filter((h) => h.power >= s.power).length, quorum, holdersForQuorum }
  })

  const problems: string[] = []
  const warnings: string[] = []
  if (holders.length === 0) problems.push('No account has governance power: nobody has both AKTA and BONES locked with a week or more left')
  else for (const c of classes) {
    if (c.proposers === 0) problems.push(`${c.field}: no account has the ${c.settings.power} power needed to propose`)
    if (c.holdersForQuorum === undefined) problems.push(`${c.field}: every holder voting together cannot reach the ${c.settings.participation / PERCENT}% quorum (${c.quorum} of ${lockedStake})`)
    else if (c.holdersForQuorum < targets.minHoldersForQuorum) warnings.push(`${c.field}: ${c.holdersForQuorum} holder(s) alone reach quorum (target: at least ${targets.minHoldersForQuorum})`)
    if (c.settings.participation >= 60n * PERCENT) warnings.push(`${c.field}: a ${c.settings.participation / PERCENT}% quorum is rarely met once stake spreads out; a DAO that cannot pass a vote cannot lower it either`)
  }
  const routine = classes.find((c) => c.field === 'update_fields_ps')!
  if (routine.proposers > 0 && routine.proposers < targets.minProposers) warnings.push(`only ${routine.proposers} account(s) can propose a routine change (target: at least ${targets.minProposers})`)
  if (largestShare > 50_000n) warnings.push(`the largest holder has ${largestShare / PERCENT}% of all voting weight: it can block or pass votes alone`)
  if (lockedAkta !== lockedBones) {
    const gap = lockedAkta > lockedBones ? lockedAkta - lockedBones : lockedBones - lockedAkta
    if (lockedStake > 0n && gap * 10n > lockedStake) warnings.push(`locked AKTA (${lockedAkta}) and BONES (${lockedBones}) differ by more than 10%: unpaired stake adds to no one's weight`)
  }
  return { holders, voters: holders.length, lockedAkta, lockedBones, lockedStake, largestShare, classes, problems, warnings }
}

/** Every LOCK stake in `assets` held by the Staking app, read from its `s` boxes (address, asset, type). */
export async function readLocks(algorand: AlgorandClient, stakingApp: bigint, assets: bigint[]): Promise<Locks> {
  const locks: Locks = new Map()
  const names = await algorand.app.getBoxNames(stakingApp)
  const wanted = names.filter((b) => b.nameRaw.length === 42 && b.nameRaw[0] === 0x73 && b.nameRaw[41] === LOCK_TYPE)
  for (const box of wanted) {
    const raw = box.nameRaw
    const asset = algosdk.bytesToBigInt(raw.slice(33, 41))
    if (!assets.includes(asset)) continue
    const value = await algorand.app.getBoxValue(stakingApp, raw)
    const word = (i: number) => algosdk.bytesToBigInt(value.slice(i * 8, i * 8 + 8))
    const address = algosdk.encodeAddress(raw.slice(1, 33))
    if (!locks.has(address)) locks.set(address, new Map())
    locks.get(address)!.set(asset, { amount: word(0), lastUpdate: word(1), expiration: word(2) })
  }
  return locks
}

export function describeGovernance(report: GovernanceReport, tokens = (v: bigint) => `${(Number(v) / 1e6).toLocaleString('en-US')}`): string[] {
  const lines = [
    `Locked: ${tokens(report.lockedAkta)} AKTA, ${tokens(report.lockedBones)} BONES; quorum base ${tokens(report.lockedStake)}`,
    `Voters with power: ${report.voters}; largest holder ${Number(report.largestShare) / 1000}% of voting weight`,
  ]
  for (const c of report.classes) {
    lines.push(`${c.field.padEnd(25)} propose >= ${tokens(c.settings.power).padStart(10)} power: ${String(c.proposers).padStart(5)} can | ` +
      `${c.settings.duration / DAY}d, quorum ${c.settings.participation / PERCENT}% = ${tokens(c.quorum)} (${c.holdersForQuorum ?? 'unreachable'} holders), approval ${c.settings.approval / PERCENT}%`)
  }
  for (const p of report.problems) lines.push(`BLOCKED: ${p}`)
  for (const w of report.warnings) lines.push(`WARNING: ${w}`)
  return lines
}

/** The DAO's nine proposal settings as they stand. */
export async function readProposalSettings(dao: Pick<AkitaDaoSDK, 'client'>): Promise<Record<SettingsField, ProposalSettings>> {
  const g = dao.client.state.global
  const values = await Promise.all(PROPOSAL_SETTINGS_FIELDS.map(([, reader]) => g[reader]() as Promise<Settings | undefined>))
  const out = {} as Record<SettingsField, ProposalSettings>
  PROPOSAL_SETTINGS_FIELDS.forEach(([field], i) => {
    const v = values[i]
    if (!v) throw new Error(`The DAO has no ${field} global`)
    out[field] = { fee: v.fee, power: v.power, duration: v.duration, participation: v.participation, approval: v.approval }
  })
  return out
}

export type ThresholdChange = { field: SettingsField; current: ProposalSettings; target: ProposalSettings }

/** The classes whose settings differ from `target`, in the DAO's field order. */
export function planThresholds(current: Record<SettingsField, ProposalSettings>, target: Partial<Record<SettingsField, ProposalSettings>>): ThresholdChange[] {
  const same = (a: ProposalSettings, b: ProposalSettings) =>
    a.fee === b.fee && a.power === b.power && a.duration === b.duration && a.participation === b.participation && a.approval === b.approval
  return SETTINGS_FIELDS.filter((f) => target[f] !== undefined && !same(current[f], target[f]!)).map((field) => ({ field, current: current[field], target: target[field]! }))
}

export function describeSettings(s: ProposalSettings): string {
  return `power ${(Number(s.power) / 1e6).toLocaleString('en-US')}, ${s.duration / DAY}d (${s.duration}s), quorum ${Number(s.participation) / 1000}%, approval ${Number(s.approval) / 1000}%, fee ${Number(s.fee) / 1e6} ALGO`
}

/**
 * Write `changes` with creator UpdateFields proposals, at most `actionLimit` actions each, and read them
 * back. Only works before `initialize()`: afterwards a threshold changes by vote (`dao:vote`).
 */
export async function runThresholds(
  algorand: AlgorandClient,
  dao: AkitaDaoSDK,
  changes: ThresholdChange[],
  actionLimit: number,
  log: (line: string) => void = console.log,
): Promise<bigint[]> {
  const ids: bigint[] = []
  for (let i = 0; i < changes.length; i += actionLimit) {
    const batch = changes.slice(i, i + actionLimit)
    const actions: ProposalAction<SDKClient>[] = batch.map((c) => ({ type: ProposalActionEnum.UpdateFields, field: c.field, value: c.target }))
    ids.push(await proposeAndExecute(algorand, dao, actions))
    log(`  Proposal ${ids.at(-1)} executed: ${batch.map((c) => c.field).join(', ')}`)
  }
  const after = await readProposalSettings(dao)
  const left = planThresholds(after, Object.fromEntries(changes.map((c) => [c.field, c.target])))
  if (left.length > 0) throw new Error(`Not as planned after the proposals: ${left.map((c) => c.field).join(', ')}`)
  return ids
}
