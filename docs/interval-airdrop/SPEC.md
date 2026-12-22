# IntervalAirdrop

An IntervalAirdrop program pays a pot of assets to stakers, holders or gated accounts on a schedule whose timing is random but bounded. One app is one program. The contract is `projects/akita-sc/smart_contracts/interval-airdrop/contract.algo.ts`; the DAO wallet drives it through `smart_contracts/arc58/plugins/interval-airdrop` (IntervalAirdropPlugin). The odds math is `scripts/lib/airdrop-odds.ts`, with a calculator at `npm run airdrop:odds`.

## The schedule

| Field | Meaning |
| :-- | :-- |
| `start` | Unix time rolls may begin. The program acts as if a drop happened `minGap` before `start`, so the first roll is already eligible. |
| `interval` | At most one roll per interval. Epoch = `(now - start) / interval`. |
| `minGap` | No drop sooner than this after the last one. A roll is refused before it. |
| `maxGap` | A roll this long or longer after the last drop fires for certain. 0 means never forced. |
| `oddsPpm` | Odds of a roll just past `minGap`, in parts per million. |
| `rampPpm` | Odds added for each whole interval past `minGap` (capped at 100%). |
| `end`, `maxDrops` | The program stops at `end` (0 = never) or after `maxDrops` drops (0 = no cap). |

The odds of a roll made `gap` seconds after the last drop:

```
odds(gap) = 0                                                  if gap < minGap
          = 100%                                               if maxGap > 0 and gap >= maxGap
          = min(100%, oddsPpm + rampPpm x floor((gap - minGap) / interval))   otherwise
```

A drop is measured from the commit time of the roll that fired it, not the reveal, so a slow reveal cannot shift the schedule.

## Dialing in "about 20 drops in 10 years, 1 to 3 a year"

A keeper rolls once a day (`interval` = 1 day). Two rails make the per-year count a hard guarantee rather than a likelihood:

- `minGap` = 122 days. Four drops need three gaps of at least 122 days, which is 366 days, so no 365-day window holds four.
- `maxGap` = 364 days. A drop is forced no later than 364 days after the last, so no 365-day window is empty (with a daily keeper).

Between the rails a constant daily odds sets the mean. Solving exactly (a dynamic program over days since the last drop and drops so far) for 20.0 expected drops in 3,650 days gives **15,403 ppm (1.540% a day)**.

| `npm run airdrop:odds` | Recommended (rails) | Same mean, no rails (5,479 ppm) |
| :-- | :-- | :-- |
| Expected drops in 10 years | 20.000 | 20.0 |
| Standard deviation | 1.46 | 4.46 |
| 1% / 50% / 99% | 17 / 20 / 23 | 10 / 20 / 31 |
| P(17 to 23 drops) | 98.7% | 56.8% |
| P(15 to 25 drops) | 99.99% | 78.4% |
| Drops in any 365 days | always 1 to 3 | 0 to many; a dry year has 13.5% odds |
| Mean gap | 184 days | 182 days |

The one-year distribution under the recommended schedule: 1 drop 10.8%, 2 drops 59.7%, 3 drops 29.5%.

The calculator solves other targets and shapes, for example a tighter cadence or a ramp:

```bash
npm run airdrop:odds -- --min-gap 122 --max-gap 364 --target 20 --years 10
npm run airdrop:odds -- --min-gap 90 --max-gap 300 --odds 12000 --ramp 50
```

The bounds assume the keeper rolls every day. A missed day is a roll not taken: it can only lower the count and lengthen a gap, by the days missed. Anyone may roll, so a single keeper going down does not stop the program.

## Randomness

Rolls are commit-reveal against the VRF beacon the DAO names (`oal.vrfBeacon`; MainNet app 1615566206), with the Raffle's timing: `commitRoll` picks a beacon round at least 8 rounds ahead (a multiple of 8), and `revealRoll` reads it 4 or more rounds later. The draw is `sha256(seed || salt || epoch)[0:8] mod 1e6`, fired when below the odds. `salt` is the creating transaction's id. If the beacon has no value 1,000 rounds after the round, the reveal re-commits to a later round and counts a `vrf_failure`. Nobody can choose an outcome: the committer does not know the seed, and the seed's round is fixed before it exists.

## Who is paid, and how much

When a roll fires, the program reserves each payout (`FIXED`: that amount, or what is free if less; `BPS`: that share of the free balance, ALGO less its minimum balance and fees), and opens a drop: registration for `windows.registration` seconds, then claims until `windows.claim` later.

Weight rules (`weightRule.mode`):

| Mode | Weight | Snapshot |
| :-- | :-- | :-- |
| `LOCK` (1) | Locked amount of `assetA` (min with `assetB` if set). `timeWeighted`: x min(days left, 365) / 365, as DAO voting power. Needs `minLockRemaining` left at the fire. | The lock's `lastUpdate` must be at or before the roll's commit. A lock made or topped up after the commit does not count. |
| `HEARTBEAT` (2) | The least amount held across the staking heartbeats taken before the commit (held + hard + lock). | Only heartbeat samples at or before the commit count, and the heartbeat stake must predate it. |
| `ONE` (3) | 1 per account. Needs a `gate` or `minVotes`. | The gate is checked at registration. |

Every mode can add a gate (`gate`, an Akita gate app, checked with the registrant's gate args) and a voting filter (`minVotes` distinct proposals voted on, the last within `voteWithin` seconds, read from the DAO's participation records).

Anyone may register an account (a keeper can register everyone); the registration's storage deposit is refunded to whoever paid it when the share is claimed or pruned. Anyone may claim for an account: the share is `amount x weight / total weight`, paid to the account. A share the account cannot receive (not opted in to the asset) is skipped, and returns to the pot when the drop is closed after its claim window.

A lock in the same block as the commit, or a later block with the same timestamp, has `lastUpdate` equal to the commit time and counts. That is harmless: the beacon value the roll uses is published at least 8 rounds later, so nothing about the outcome is known yet.

## Administration

The admin (for a DAO program, the DAO-wallet escrow that funds it, acting through IntervalAirdropPlugin) can change the schedule, windows, weight rule and payouts, pause, hand over admin, and withdraw what is not reserved for an open drop. It cannot touch reserved funds, so a drop that fired always pays out.

## Tests

- `smart_contracts/interval-airdrop/interval-airdrop.e2e.spec.ts` (9 LocalNet tests): admin and payout validation, the odds curve, one roll per epoch and commit-reveal timing, minGap and maxGap, the lock snapshot and time weighting, heartbeat minimums, sponsored registration and refunds, pro-rata claims, unpaid shares returned at close, pause, maxDrops and end.
- `tests/airdrop-odds.test.ts`: the distribution above, the hard bounds, the solved odds, and the launch presets in `scripts/lib/airdrop-programs.ts`.
- `tests/dao-launch-rehearsal.e2e.spec.ts`: a genesis program against the real Staking contract.

Not yet covered: an e2e test of IntervalAirdropPlugin on a DAO wallet (it compiles; its calls are the contract's admin methods with the escrow as sender).
