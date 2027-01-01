import { Account, Contract, Global, gtxn, uint64 } from '@algorandfoundation/algorand-typescript'

export type PriceInfo = {
    oneYearPrice: uint64
    carryCost: uint64
    exists: boolean
    isExpired: boolean
    inAuction: boolean
}

export type LinkOnMintExtraMbrCosts = {
    linkingNfdMbrCost: uint64
    linkingRegistryMbrCost: uint64
}

export type Constraints = {
    /** the least a segment can cost, in US cents */
    segmentPlatformCostInUsd: uint64
    /** the same price in microAlgo, now */
    segmentPlatformCostInAlgo: uint64
    maxYearsAllowed: uint64
    treasuryAddress: Account
    expiredAuctionDuration: uint64
    expiredStartingPrice: uint64
    maxMintCarryCost: uint64
}

export class NFDRegistry extends Contract {
    getPrice(nfdName: string, caller: Account): PriceInfo {
        return {
            oneYearPrice: 0,
            carryCost: 0,
            exists: false,
            isExpired: false,
            inAuction: false
        }
    }

    getConstraints(): Constraints {
        return {
            segmentPlatformCostInUsd: 0,
            segmentPlatformCostInAlgo: 0,
            maxYearsAllowed: 0,
            treasuryAddress: Global.zeroAddress,
            expiredAuctionDuration: 0,
            expiredStartingPrice: 0,
            maxMintCarryCost: 0
        }
    }

    /** Converts US cents to microAlgo at NFD's current rate, the way it prices a renewal. */
    usdInMicroAlgo(usdCost: uint64): uint64 {
        return 0
    }

    getNfdLinkOnMintExtraMbrCost(address: Account): LinkOnMintExtraMbrCosts {
        return {
            linkingNfdMbrCost: 0,
            linkingRegistryMbrCost: 0
        }
    }

    mintNfd(purchaseTxn: gtxn.PaymentTxn, nfdName: string, reservedFor: Account, linkOnMint: boolean): uint64 {
        return 0
    }

    linkNfdAddress(nfdName: string, nfdAppId: uint64, addrToVerify: Account): void { }

    unlinkNfdAddress(nfdName: string, nfdAppId: uint64, addrToRemove: Account): void { }

    setAddressPrimaryNfd(nfdName: string, nfdAppId: uint64, addrBeingModified: Account): void { }

    costToAddToAddress(lookupAddress: Account): uint64 {
        return 0
    }

    // {
    //   "name": "isValidNfdAppId",
    //   "args": [
    //     {
    //       "name": "nfdName",
    //       "type": "string"
    //     },
    //     {
    //       "name": "nfdAppId",
    //       "type": "uint64"
    //     }
    //   ],
    //   "returns": {
    //     "type": "bool"
    //   },
    //   "actions": {
    //     "create": [],
    //     "call": [
    //       "NoOp"
    //     ]
    //   }
    // },
    isValidNfdAppId(nfdName: string, nfdAppId: uint64): boolean {
        return false
    }


}
