import { Account, BoxMap, Contract, uint64 } from '@algorandfoundation/algorand-typescript'
import { abimethod, StaticArray, Uint64 } from '@algorandfoundation/algorand-typescript/arc4'
import { arc4Heartbeat, HeartbeatKey, Stake, StakeInfo, StakeKey, StakingType } from '../../staking/types'

/**
 * TEST-ONLY. Answers the Staking reads IntervalAirdrop makes (`getInfo`, `getHeartbeat`) from values a test
 * sets, so lock lengths, last-change times and heartbeat samples can be placed anywhere in time.
 */
export class MockAirdropStaking extends Contract {
  stakes = BoxMap<StakeKey, Stake>({ keyPrefix: 's' })
  heartbeats = BoxMap<HeartbeatKey, StaticArray<arc4Heartbeat, 4>>({ keyPrefix: 'h' })

  setStake(address: Account, asset: uint64, type: StakingType, amount: uint64, lastUpdate: uint64, expiration: uint64): void {
    this.stakes({ address, asset, type }).value = { amount, lastUpdate, expiration, weightedAge: 0 }
  }

  /** samples: (held, timestamp) x 4; hard and lock stay 0 */
  setHeartbeats(address: Account, asset: uint64, held: uint64[], timestamps: uint64[]): void {
    const z = new Uint64(0)
    this.heartbeats({ address, asset }).value = new StaticArray<arc4Heartbeat, 4>(
      new arc4Heartbeat({ held: new Uint64(held[0]), hard: z, lock: z, timestamp: new Uint64(timestamps[0]) }),
      new arc4Heartbeat({ held: new Uint64(held[1]), hard: z, lock: z, timestamp: new Uint64(timestamps[1]) }),
      new arc4Heartbeat({ held: new Uint64(held[2]), hard: z, lock: z, timestamp: new Uint64(timestamps[2]) }),
      new arc4Heartbeat({ held: new Uint64(held[3]), hard: z, lock: z, timestamp: new Uint64(timestamps[3]) }),
    )
  }

  @abimethod({ readonly: true })
  getInfo(address: Account, stake: StakeInfo): Stake {
    return this.stakes({ address, asset: stake.asset, type: stake.type }).get({ default: { amount: 0, lastUpdate: 0, expiration: 0, weightedAge: 0 } })
  }

  @abimethod({ readonly: true })
  getHeartbeat(address: Account, asset: uint64): StaticArray<arc4Heartbeat, 4> {
    return this.heartbeats({ address, asset }).value
  }
}
