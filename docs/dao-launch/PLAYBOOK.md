# DAO launch playbook: drop first, no sale

How to take the Akita DAO from Draft to live, so that people who lock AKTA and BONES propose and vote, and nothing else changes the DAO. It replaces the "initialize()" half of rollout step I1 in `docs/rollout/MAINNET-ROLLOUT.md` (the rest of I1, the rescale of the old thresholds, is superseded by step L5 below).

The owner's direction (2026-12-01): no public BONES sale for now. BONES reaches people through airdrops, and the first drop goes to AKTA lockers so that they hold both halves of the governance pair.

Every command below plans by default and sends nothing without its confirm flag. Run each one with `--dry-run` on the network first, then on TestNet, then on MainNet. Nothing in this repository touches MainNet without an operator running a confirm flag with the creator's key.

## Where things stand (read from MainNet, 2026-12-01)

- DAO 3569556034, version 2.0.0, **Draft**. Only the creator proposes, and its proposals execute at once. TestNet DAO 763128236 is also in Draft.
- **Nobody can govern today.** No account has AKTA or BONES locked in Staking, on MainNet or on TestNet. All 1,000,000,000 BONES sit in eight DAO-wallet escrows: `bones_dau` 200M, `bones_gov` 200M, `bones_public` 150M, `bones_akta` 100M, `bones_nft` 100M, `bones_team` 100M, `bones_event` 100M, `bones_liquidity` 50M.
- If `initialize()` ran now, no proposal could ever pass, and the DAO could not fix that, since fixing it takes a passed proposal. `dao:initialize` now refuses in that case (see L6).
- The nine proposal thresholds hold whole-token powers of 200 to 600. The DAO has compared power in base units since rollout B2, so today they mean 0.0002 to 0.0006 tokens: dust could propose an upgrade. Quorums are 40% to 80%, which a spread-out stake rarely reaches.
- Revenue splits 80/5/15 to `rec_krby`, `rec_mod`, `rec_gov` (since 2026-11-18). See `REVENUE-DISTRIBUTIONS.md`.

## How governance works once live

- **Power** to propose and vote = min over AKTA and BONES of (locked amount x min(days left, 365) / 365), in base units. A lock with under a week left has none. Locks last at most a year.
- **Weight** toward quorum = min over AKTA and BONES of the locked amount, counting only locks that outlast the vote.
- **Quorum** = participation% x min(total live locked AKTA, total live locked BONES). Unpaired stake raises the bar and never votes, so a lopsided lock base makes quorum harder.
- **Approval** = approvals / (approvals + rejections) must reach the class's approval%.
- A proposal in a class needs the proposer's power at or above that class's `power`. It runs for the class's `duration`, then anyone finalizes it, and an approved one is executed.

## The sequence

| Step | What | Who | One-way? |
| :-- | :-- | :-- | :-- |
| L0 | Rollout stages B to H done; `rollout:status` clean except named steps | creator | no |
| L1 | Deploy the airdrop programs; install their grants; fund them | creator proposals | no |
| L2 | Announce the genesis drop and its AKTA lock deadline | team | no |
| L3 | Roll the genesis drop; register and claim | keeper, anyone | no |
| L4 | Holders lock their BONES next to their AKTA | holders | no |
| L5 | Set the launch thresholds | creator proposals | no |
| L6 | Governance check; revoke bootstrap keys; `initialize()` | creator | **yes** |
| L7 | First staker proposal; keep the programs rolling | stakers, keeper | no |

Everything that configures the DAO wallet happens before L6, while the creator's proposals still execute at once. After L6 each such change is a vote.

### L0. Prerequisites

```bash
npm run rollout:status -- --network mainnet
```

Every step done except those meant to be named in `--allow-pending` at L6 (today `plugin:dualStakePlugin` and `social-claim`).

### L1. Deploy the programs and fund them

The presets are in `scripts/lib/airdrop-programs.ts`. Each program is one IntervalAirdrop app whose admin is the escrow that funds it.

| Program | Escrow | Schedule | Who | Pays |
| :-- | :-- | :-- | :-- | :-- |
| `genesis` | `bones_akta` | one drop, certain | AKTA locked (time-weighted) before the roll, 30+ days left | 20M BONES once |
| `akta` | `bones_akta` | random, about 20 in 10 years, 1 to 3 a year, stops at 20 | AKTA held, least of recent heartbeats | 4M BONES a drop (80M) |
| `nft` | `bones_nft` | same | one share per account passing the NFT gate | 5M BONES a drop (100M) |
| `gov` | `bones_gov` | monthly, certain, 120 months | locked AKTA+BONES pairs (time-weighted) that voted in the last 90 days | 1,666,666 BONES a month (200M) |
| `revenue` | `rec_gov` | weekly, certain | locked AKTA+BONES pairs, time-weighted | all of `rec_gov`'s ALGO, USDC, AKTA |

The genesis size is 20M (owner, 2026-12-01). `bones_dau` stays with the existing daily Rewards. `bones_public` (150M, the old sale and reserve) stays parked for governance to decide later. `bones_team`, `bones_event` and `bones_liquidity` are not touched.

Deploy each program (no funds move, no proposal):

```bash
npm run deploy:interval-airdrop -- -n mainnet --program genesis --admin <bones_akta address> --start <unix time> --dry-run
npm run deploy:interval-airdrop -- -n mainnet --program genesis --admin <bones_akta address> --start <unix time> --confirm
# repeat for akta (admin bones_akta), nft (bones_nft, --nft-gate <gate app>), gov (bones_gov), revenue (rec_gov)
```

`--start` for `genesis` is the lock deadline announced in L2. The random programs can start the same day.

Then, per BONES escrow, two creator proposals (they execute at once in Draft):

1. **AddPlugin**: IntervalAirdropPlugin as a global grant on the escrow (`bones_akta`, `bones_nft`, `bones_gov`), with execution keys (`useExecutionKey: true`) and the upgrade thresholds. Methods: `fund`, `optIn`, `setPayouts`, `setSchedule`, `setWindows`, `setWeightRule`, `setPaused`, `setAdmin`, `withdraw`. After launch every use is a vote.
2. **ExecutePlugin**: one group per program: `optIn(BONES)`, `fund(BONES, budget)`, `setPayouts([[BONES, FIXED, amount]])`.

**Not in this PR (gap G1):** the script for these two proposals. It is the same pattern as `scripts/lib/grant-policy-steps.ts` (`installPolicyWriterGrant`, then `wallet.build.usePlugin` and an ExecutePlugin proposal), plus a small `IntervalAirdropPluginSDK` wrapper for the calls. Until it exists, L1's funding is by hand.

The `revenue` program is funded continuously, not once: see `REVENUE-DISTRIBUTIONS.md`.

Each program also needs a little ALGO for its reveal fees and storage (0.2 ALGO plus the drop boxes), sent by anyone.

### L2. Announce

Publish: the genesis program's app id, its `start` (the lock deadline), the rule ("AKTA locked in Staking, with 30 or more days left at the drop, counts by amount x days left / 365"), the 20M pot, and that BONES claimed should be locked next to the AKTA to vote. Locks must exist before the roll is committed. A lock made or topped up after the commit does not count.

### L3. Roll, register, claim

After `start`, anyone (the backend keeper) calls `commitRoll`, then `revealRoll` 12 or more rounds later. The genesis schedule fires for certain. Then for 7 days anyone registers each eligible account (a keeper can register everyone and is refunded each deposit when the share is claimed), and for 60 days after that anyone claims each share to its account. A share an account cannot receive (not opted in to BONES) is skipped and goes back to the pot when the drop closes; the DAO can drop it again or withdraw it.

### L4. Lock BONES

Holders lock the claimed BONES in Staking for up to a year, next to their AKTA. Power needs both.

### L5. Launch thresholds

`LAUNCH_THRESHOLDS` in `scripts/lib/governance-readiness.ts`, in tokens (base units = tokens x 1e6). Fee 10 ALGO each.

| Class | Fields | Power to propose | Duration | Quorum | Approval |
| :-- | :-- | :-- | :-- | :-- | :-- |
| Upgrade | `upgrade_app_ps` | 50,000 | 7 days | 30% | 70% |
| Plugins and money | `add_plugin_ps`, `add_allowance_ps`, `new_escrow_ps` | 25,000 | 5 days | 25% | 60% |
| Routine | `update_fields_ps`, `toggle_escrow_lock_ps`, `remove_allowance_ps` | 10,000 | 4 days | 20% | 60% |
| Removals | `remove_plugin_ps` (2 days), `remove_execute_plugin_ps` (1 day) | 10,000 | 1 to 2 days | 20% | 60% |

Power 10,000 means, for example, 10,000 of each token locked for a year, or 20,000 of each with half a year left. Durations and approvals keep what the DAO holds today. Quorums drop to 20% to 30% because turnout counts only paired, outlasting locks, and a quorum the DAO can never meet can never be lowered. Adjust the table to the stake the genesis drop actually produced (`--from <file.json>` takes any values), then:

```bash
npm run dao:set-thresholds -- -n mainnet --dry-run --sender "$CREATOR"
npm run dao:set-thresholds -- -n mainnet --confirm-thresholds
```

This writes all nine classes in base units, so it also does the job of `dao:rescale-power` (rollout I1), whose `power` step it satisfies.

### L6. Check, then launch

```bash
npm run dao:governance-check -- -n mainnet --top 20
npx ts-node --transpile-only scripts/revoke-dao-bootstrap-grants.ts --network mainnet --dry-run --sender "$CREATOR"
npx ts-node --transpile-only scripts/revoke-dao-bootstrap-grants.ts --network mainnet --confirm-revoke
npm run dao:initialize -- -n mainnet --allow-pending plugin:dualStakePlugin,social-claim --dry-run
npm run dao:initialize -- -n mainnet --allow-pending plugin:dualStakePlugin,social-claim --confirm-initialize
```

`dao:governance-check` reads every AKTA and BONES lock and reports, per class, how many accounts can propose and how many of the largest holders it takes to reach quorum. It exits non-zero when something blocks governance:

- nobody has power (no paired lock with a week or more left);
- no account can propose in some class;
- all holders voting together could not reach some class's quorum.

It warns (and does not block) when fewer than 10 accounts can propose a routine change, when fewer than 3 holders reach a quorum, when one holder has over half the voting weight, or when locked AKTA and BONES differ by more than 10%.

`dao:initialize` runs the same check and refuses on a blocking problem. `--accept-governance-risk` overrides it, for rehearsals only.

Suggested bar before `--confirm-initialize`: no warnings about a single holder, at least 25 accounts able to propose a routine change, and every quorum needing 3 or more holders.

### L7. After launch

- **Drive a proposal** with `dao:vote` (staker's key):

  ```bash
  npm run dao:vote -- -n mainnet propose --actions change.json --dry-run --sender <staker>
  npm run dao:vote -- -n mainnet propose --actions change.json
  npm run dao:vote -- -n mainnet vote <id> approve
  npm run dao:vote -- -n mainnet status <id>
  npm run dao:vote -- -n mainnet finalize <id>
  npm run dao:vote -- -n mainnet execute <id>
  ```

  `change.json` is a list of SDK `ProposalAction`s, for example `[{"type": 80, "field": "min_rewards_impact", "value": 500}]`. Write integers over 2^53 as strings ending in `n`. An UpgradeApp or ExecutePlugin proposal needs its execution groups, which the update scripts build; `dao:vote` does not (gap G2).
- **Keep the programs rolling**: a daily keeper calls `commitRoll`/`revealRoll` on each random program and registers eligible accounts when a drop fires. Anyone can do it, so it is not a point of failure.
- **Re-run `dao:governance-check` monthly.** Locks expire within a year, so power decays unless holders extend.

## Dry run

1. **LocalNet**: `npx vitest run tests/dao-launch-rehearsal.e2e.spec.ts` runs L1 to L7 end to end with the real Staking contract and real ASAs. AKTA holders lock; the check blocks; a genesis program pays 600k test BONES pro rata (a late locker gets nothing); holders lock BONES; the creator sets the launch thresholds; the check passes; `initialize()`; a holder under 10,000 power and the creator are refused; a staker's proposal is voted 3 to 1, cannot close early, is finalized after 4 days and executed. 4 tests, about 25 seconds.
2. **TestNet**: run every command above with `-n testnet`, first with `--dry-run`, then confirmed. TestNet's AKTA and BONES are test assets the team holds, so the team plays the holders: several accounts lock test AKTA before the genesis `start`, roll, register, claim, lock BONES. Stop before `--confirm-initialize` to keep the TestNet DAO in Draft, or run it to rehearse governance; it is one-way there too.
3. **MainNet**: only with the owner's go-ahead, step by step.

## Gaps

- **G1**: no script yet for the IntervalAirdropPlugin grant and its ExecutePlugin funding group (L1), nor an e2e test of the plugin on a DAO wallet.
- **G2**: `dao:vote` drives proposals whose actions are plain data. Upgrades and plugin executions after launch need the update scripts to propose instead of `proposeAndExecute`, which assumes Draft.
- **G3**: the `nft` program needs an NFT-holding gate app.
- **G4**: the `revenue` program's 15% is below the whitepaper's 40%. See `REVENUE-DISTRIBUTIONS.md`.
