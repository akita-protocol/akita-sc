#!/usr/bin/env node
/**
 * Drive a voted DAO proposal once the DAO is initialized (docs/dao-launch/PLAYBOOK.md, "After launch").
 * Every write is signed by the --mnemonic account; `status` and `--dry-run` never sign.
 *
 *   status   <id>                       the proposal, its tally and when it can be finalized
 *   propose  --actions <file.json>      create and submit a proposal (needs the class's proposal power)
 *   vote     <id> approve|reject|abstain
 *   finalize <id>                       close the vote (after its duration, or early once decided)
 *   execute  <id>                       run an approved proposal's actions
 *
 * Actions use the SDK's ProposalAction shape, e.g.
 *   [{ "type": 80, "field": "update_fields_ps", "value": { "fee": 10000000, "power": "10000000000n", ... } }]
 * (ProposalActionEnum: 80 is UpdateFields). An UpgradeApp proposal needs its execution groups, which the
 * update scripts build; this script does not.
 *
 * Usage (from projects/akita-sc):
 *   npm run dao:vote -- -n testnet status 12
 *   npm run dao:vote -- -n testnet propose --actions lower-quorum.json
 *   npm run dao:vote -- -n testnet vote 12 approve
 */
import dotenv from 'dotenv'
import { readFileSync } from 'node:fs'
import { EMPTY_CID } from 'akita-sdk/dao'
import { parseBaseArgs, runScript, setupContext } from './script-base'
import { finalizeAfter, parseActions, PROPOSAL_STATUS, voteType } from './lib/dao-votes'
import { DAO_STATE_FULLY_INITIALIZED } from './lib/dao-wallet-plugin-migration'

runScript(async () => {
  const args = process.argv.slice(2)
  const value = (key: string) => { const i = args.indexOf(key); return i < 0 ? undefined : args[i + 1] }
  if (!args.includes('--network') && !args.includes('-n')) throw new Error('An explicit --network is required')
  dotenv.config({ path: `.env.${value('--network') ?? value('-n')}` })
  const commands = ['status', 'propose', 'vote', 'finalize', 'execute']
  const command = args.find((a) => commands.includes(a))
  if (!command) throw new Error(`Give one of: ${commands.join(', ')}`)
  const positional = args.slice(args.indexOf(command) + 1).filter((a) => !a.startsWith('-'))
  if (command === 'status' && !args.includes('--dry-run')) process.argv.push('--dry-run')
  const options = parseBaseArgs('dao-vote.ts', `
Commands: status <id> | propose --actions <file.json> | vote <id> <approve|reject|abstain> | finalize <id> | execute <id>`)
  const ctx = await setupContext(options, { minBalance: 1_000_000n })
  const dao = ctx.dao
  const id = () => { if (!positional[0]) throw new Error(`${command} needs a proposal id`); return BigInt(positional[0]) }

  const { state } = await dao.getGlobalState()
  if (Number(state) !== DAO_STATE_FULLY_INITIALIZED) {
    console.log(`DAO ${dao.appId} is not initialized (state ${state}): the creator's proposals execute at once and nobody votes.`)
    if (command !== 'status') return
  }

  const show = async (proposalId: bigint) => {
    // Read as the DAO's reader account: a read-only run has no sender of its own.
    const p = await dao.client.getProposal({ sender: dao.readerAccount, args: { proposalId } })
    if (!p) throw new Error(`No proposal ${proposalId}`)
    console.log(`Proposal ${proposalId}: ${PROPOSAL_STATUS[p.status] ?? p.status}, by ${p.creator}, ${p.actions.length} action(s)`)
    console.log(`  votes: approve ${p.votes.approvals}, reject ${p.votes.rejections}, abstain ${p.votes.abstains} (power, base units)`)
    const tally = await dao.getProposalTally(proposalId).catch(() => undefined)
    if (tally) {
      console.log(`  turnout ${tally.weight} of ${tally.locked} locked; quorum ${Number(tally.participation) / 1000}%, approval ${Number(tally.approval) / 1000}%, ${tally.voteCount} voter(s)`)
      if (p.status === 20) console.log(`  can be finalized after ${new Date(Number(finalizeAfter(p.votingTs, tally.duration)) * 1000).toISOString()} (earlier once the result cannot change)`)
    }
  }

  const dry = options.dryRun
  switch (command) {
    case 'status':
      await show(id())
      return
    case 'propose': {
      const file = value('--actions')
      if (!file) throw new Error('propose needs --actions <file.json>')
      const actions = parseActions(readFileSync(file, 'utf8'))
      const cost = await dao.proposalCost({ sender: ctx.sender, signer: ctx.signer, actions })
      console.log(`${actions.length} action(s); fee and storage ${cost.total} microALGO; vote of ${cost.duration / 86_400n} day(s), quorum ${Number(cost.participation) / 1000}%, approval ${Number(cost.approval) / 1000}%`)
      if (dry) { console.log('Nothing was sent (--dry-run).'); return }
      const { return: created } = await dao.newProposal({ sender: ctx.sender, signer: ctx.signer, cid: EMPTY_CID, actions })
      if (created === undefined) throw new Error('newProposal returned no id')
      await dao.submitProposal({ sender: ctx.sender, signer: ctx.signer, proposalId: created })
      console.log(`Created and submitted proposal ${created}; voting is open.`)
      await show(created)
      return
    }
    case 'vote': {
      const vote = voteType(positional[1] ?? '')
      if (dry) { await show(id()); console.log('Nothing was sent (--dry-run).'); return }
      await dao.voteProposal({ sender: ctx.sender, signer: ctx.signer, proposalId: id(), vote } as unknown as Parameters<typeof dao.voteProposal>[0])
      console.log(`Voted ${positional[1]} on ${id()}.`)
      await show(id())
      return
    }
    case 'finalize':
      if (!dry) await dao.finalizeProposal({ sender: ctx.sender, signer: ctx.signer, proposalId: id() })
      await show(id())
      return
    case 'execute':
      if (!dry) await dao.executeProposal({ sender: ctx.sender, signer: ctx.signer, proposalId: id() })
      await show(id())
  }
})
