# Revenue distributions

How protocol revenue reaches its receivers, what is already live, and what the launch adds so that locked AKTA+BONES stakers are paid on-chain. Read with `PLAYBOOK.md`.

## The flow today (MainNet, read 2026-12-01)

```
fee-generating apps ──> rev_* escrows (12, DAO wallet)
                              │  RevenueManagerPlugin payout, split by the DAO's revenue_splits
                              ├── 80% ──> rec_krby ── PayPlugin + policy (rollout H6) ──> Akita Labs address
                              ├──  5% ──> rec_mod  ── RewardsPlugin disbursements ──> moderators
                              └── 15% ──> rec_gov  ── (nothing yet pays stakers)
```

- The split is the DAO's `revenue_splits` global: `rec_krby` 80%, `rec_mod` 5%, `rec_gov` 15% (owner, 2026-11-18; `update:revenue-splits`, rollout B3b). `rec_gov` is the last entry and takes each payout's rounding remainder.
- A payout skips an asset a receiver is not opted in to. Rollout G3b opts the three receivers in to USDC (31566704) and AKTA (523683256).
- `rec_krby` pays only the Labs address, through PayPlugin and a Meta policy that names it; anyone may trigger the payment.
- `rec_mod` and `rec_gov` carry RewardsPlugin grants that create disbursements in the Rewards contract, whose allocations are computed off-chain.

## What the launch adds: the `revenue` program

`rec_gov` funds an IntervalAirdrop program that pays **locked AKTA+BONES pairs, time-weighted like voting power**, once a week, from everything that arrived. That is the whitepaper's "revenue to locked stakers", computed on-chain from Staking, with no off-chain allocation.

| | |
| :-- | :-- |
| Program | `revenue` in `scripts/lib/airdrop-programs.ts`; admin `rec_gov` |
| Schedule | every 7 days, certain (odds 100%), no end |
| Weight | LOCK on AKTA and BONES, min of the two, x min(days left, 365) / 365; 7+ days left at the drop; locked before the drop's commit |
| Payouts | 100% (10,000 bps) of the program's free ALGO, USDC and AKTA at each drop |
| Windows | 2 days to register, 21 days to claim; unclaimed shares roll into the next week |

### How money moves from `rec_gov` to the program

A weekly vote to move funds would not work, so the move is a standing, narrow permission, the same shape as `rec_krby`'s:

1. Deploy: `npm run deploy:interval-airdrop -- -n mainnet --program revenue --admin <rec_gov address> --confirm`.
2. Opt the program in to USDC and AKTA (anyone can, paying the minimum balance: `optIn(payment, asset)`).
3. Install PayPlugin on `rec_gov` with a policy that names the program's address as the only receiver (before `initialize()`, these two creator proposals execute at once):

   ```bash
   npm run install:pay-policy-grant -- -n mainnet --escrow rec_gov --recipient <revenue program address> --assets 0,31566704,523683256 --dry-run
   npm run install:pay-policy-grant -- -n mainnet --escrow rec_gov --recipient <revenue program address> --assets 0,31566704,523683256 --confirm
   ```

4. The keeper, each week before the roll: `pay` `rec_gov`'s balance of each asset to the program (keeping `rec_gov`'s ALGO minimum), then `commitRoll`/`revealRoll`, then registers the eligible stakers. The policy means the payment can only ever reach the program.

The program's admin stays `rec_gov`, acting through an IntervalAirdropPlugin grant with execution keys (as for the BONES programs), so after launch only a vote can change who is paid or pull funds back.

`rec_gov`'s existing RewardsPlugin grant can stay as a fallback or be removed by a `remove_plugin` vote once the program has run a few weeks.

## BONES emissions (not revenue, but the same rail)

| Escrow | Program | Total | Rate |
| :-- | :-- | :-- | :-- |
| `bones_akta` | `genesis`, then `akta` | 20M + 80M | once at launch, then 4M a drop, about 20 drops in 10 years, 1 to 3 a year |
| `bones_nft` | `nft` | 100M | 5M a drop, same random schedule |
| `bones_gov` | `gov` | 200M | 1,666,666 a month for 120 months, to pairs that voted in the last 90 days |
| `bones_dau` | existing daily Rewards | 200M | unchanged |
| `bones_public` | none | 150M | parked; governance decides later (sell, drop or reserve) |

These are funded once (L1 of the playbook), so they need no standing payment permission.

## The 15% versus 40% gap

The whitepaper (v3) promises locked stakers 40% of all protocol revenue, daily. The chain sends 15% to `rec_gov`. Options, any time before or after launch:

- **Keep 15%** and update the whitepaper. Labs keeps 80%.
- **Raise `rec_gov`** with one UpdateFields proposal, for example `--split rec_krby=55,rec_mod=5,rec_gov=40`. Before `initialize()` the creator's proposal executes at once (`npm run update:revenue-splits -- -n mainnet --split ... --confirm`); after it, it is a vote at `update_fields_ps` thresholds.
- **Step it up**: start at 15% and let governance raise it as revenue and stake grow.

"Daily" in the whitepaper becomes weekly here because each drop costs every staker a registration (or the keeper a deposit, refunded on claim). The program's interval is one `setSchedule` away if daily is wanted.

## Checks

- `tests/revenue-splits.test.ts` and `tests/revenue-splits.e2e.spec.ts` (existing): the split table and its proposal.
- `smart_contracts/interval-airdrop/interval-airdrop.e2e.spec.ts`: BPS payouts of ALGO and an ASA, pro-rata claims by locked weight, shares an account cannot receive returned to the pot.
