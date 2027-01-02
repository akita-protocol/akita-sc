import {
  Account,
  Application,
  Asset,
  Box,
  BoxMap,
  bytes,
  Bytes,
  clone,
  emit,
  ensureBudget,
  Global,
  GlobalState,
  gtxn,
  itxn,
  loggedAssert,
  op,
  OpUpFeeSource,
  Txn,
  uint64,
} from '@algorandfoundation/algorand-typescript'
import { abiCall, abimethod, Uint8 } from '@algorandfoundation/algorand-typescript/arc4'
import { errNotAkitaDao } from '../errors'
import { assertBoundAssetTransfer, assertPlainPayment, canReceiveAlgo, getAkitaAssets, getOtherAppList } from '../utils/functions'
import { AkitaBaseFeeGeneratorContract, EscrowConfig } from '../utils/base-contracts/base'
import { errInvalidPaymentReceiver } from '../utils/errors'
import {
  BACKGROUND_DIAMOND,
  BACKGROUND_EMERALD,
  BACKGROUND_RUBY,
  BACKGROUND_SAPPHIRE,
  BACKGROUND_TOPAZ,
  BEACON_LAG_ROUNDS,
  BEACON_MAX_WAIT_ROUNDS,
  BEACON_ROUND_INTERVAL,
  BODIES_NO_GOGGLES_OR_TECH,
  BoxKeySerials,
  BoxPrefixCards,
  BoxPrefixCombos,
  BoxPrefixDiamonds,
  BoxPrefixDogs,
  BoxPrefixOwners,
  BoxPrefixPools,
  BoxPrefixRequests,
  COMBO_MBR,
  DRAW_ATTEMPTS,
  DRAW_DELAY_ROUNDS,
  EYES_BEANIE,
  EYES_BUSHY,
  EYES_GOGGLES,
  EYES_SNORKEL,
  EYES_TECH,
  FUR_DIAMOND,
  FUR_EMERALD,
  FUR_RUBY,
  FUR_SAPPHIRE,
  FUR_TOPAZ,
  GEM_ONLY_BACK,
  GEM_ONLY_BODY,
  GEM_ONLY_FUR,
  GEM_ONLY_HEAD,
  GEM_ONLY_SNOUT,
  HEAD_BEANIE,
  HEAD_BERET,
  HEADS_NO_BUSHY,
  HEADS_NO_GOGGLES,
  HEADS_NO_TECH,
  LAST_DIAMOND_SERIAL,
  LAST_SERIAL,
  POOL_CHOICES,
  POOL_SIZE,
  POOL_SLOT_SIZE,
  REQUEST_MBR,
  SERIALS_SIZE,
  SLOT_BODY,
  SLOT_EYES,
  SLOT_FUR,
  SLOT_HEAD,
  SLOTS,
  TIER_DIAMOND,
  TIER_EMERALD,
  TIER_NORMAL,
  TIER_RUBY,
  TIER_SAPPHIRE,
  TIER_TOPAZ,
  TRAIT_COUNTS,
  UNIT_PREFIX,
} from './constants'
import {
  errAlreadyRegistered,
  errAlreadyUnlocked,
  errBadBoost,
  errBadConfig,
  errBadTraits,
  errBeaconNotReady,
  errBlank,
  errCardAddsNothing,
  errComboTaken,
  errDepositTooSmall,
  errDiamond,
  errGemUsed,
  errLocked,
  errNoDiamonds,
  errNoPictureDue,
  errNotArtPlugin,
  errNotBlank,
  errNotCard,
  errNotDiamondSlot,
  errNotHolder,
  errNothingToCollect,
  errNotOmnigem,
  errNotOperator,
  errNotPending,
  errPaused,
  errPending,
  errPictureDue,
  errPoolFull,
  errReceiverNotOptedIn,
  errSameDog,
  errTierChanged,
  errTooEarly,
  errTraitsMismatch,
  errWrongGem,
} from './errors'
import { Dog, KennelConfig, Shuffled, ShuffleRequest } from './types'

// CONTRACT IMPORTS
import type { RandomnessBeacon } from '../utils/types/randomness-beacon'

/**
 * Omnigem Kennel: Diamond Dogs and trait shuffling.
 *
 * It records which Omnigem has which traits, draws new ones with the randomness beacon, and keeps
 * every combination unique. It never touches an Omnigem's metadata: a DAO wallet plugin publishes the
 * matching picture and reports back (`markPublished`).
 *
 * A combination is nine trait ids, one byte each: Background, Background+, Back, Fur, Fur+, Body,
 * Head, Eyes, Snout. Methods that may see a dog for the first time take its current combination,
 * because until then only the combination box knows the dog; once it has a record the argument is
 * ignored.
 *
 * Methods that store something take a payment for it. Any payment that covers the deposit works: what
 * is left over goes back to the payer, along with the deposit of anything the call deleted.
 */
export class OmnigemKennel extends AkitaBaseFeeGeneratorContract {

  // GLOBAL STATE ---------------------------------------------------------------------------------

  /** the account that created every Omnigem */
  omnigemCreator = GlobalState<Account>({ key: 'creator' })
  config = GlobalState<KennelConfig>({ key: 'config' })
  /** metadata URL written on new trait cards */
  cardUrl = GlobalState<string>({ key: 'card_url' })
  /** AKTA from finished shuffles, not sent to the DAO yet */
  revenue = GlobalState<uint64>({ key: 'revenue', initialValue: 0 })
  /** diamonds [head, tail) are free to claim */
  diamondHead = GlobalState<uint64>({ key: 'diamond_head', initialValue: 0 })
  diamondTail = GlobalState<uint64>({ key: 'diamond_tail', initialValue: 0 })

  // BOXES ----------------------------------------------------------------------------------------

  combos = BoxMap<bytes<9>, uint64>({ keyPrefix: BoxPrefixCombos })
  dogs = BoxMap<Asset, Dog>({ keyPrefix: BoxPrefixDogs })
  pools = BoxMap<Asset, bytes<136>>({ keyPrefix: BoxPrefixPools })
  requests = BoxMap<Asset, ShuffleRequest>({ keyPrefix: BoxPrefixRequests })
  /** trait card -> the traits it holds */
  cards = BoxMap<Asset, bytes<9>>({ keyPrefix: BoxPrefixCards })
  /** a card or diamond this contract is holding for someone */
  owners = BoxMap<Asset, Account>({ keyPrefix: BoxPrefixOwners })
  diamonds = BoxMap<uint64, Asset>({ keyPrefix: BoxPrefixDiamonds })
  /** one bit per Omnigem number that has traits here or is a stocked diamond */
  serials = Box<bytes>({ key: BoxKeySerials })

  // PRIVATE METHODS: ACCESS AND DEPOSITS ---------------------------------------------------------

  private requireOperator(): void {
    loggedAssert(Txn.sender === this.config.value.operator, errNotOperator)
  }

  private requireLive(): void {
    loggedAssert(!this.config.value.paused, errPaused)
  }

  private requireHolder(asset: Asset): void {
    const [balance] = op.AssetHolding.assetBalance(Txn.sender, asset)
    loggedAssert(balance === 1, errNotHolder)
  }

  private minBalance(): uint64 {
    return Global.currentApplicationAddress.minBalance
  }

  /**
   * Check that `deposit` covers what this call stored since `before` plus `reserve`, and return the rest.
   */
  private settle(deposit: gtxn.PaymentTxn, before: uint64, reserve: uint64): void {
    assertPlainPayment(deposit)
    loggedAssert(deposit.receiver === Global.currentApplicationAddress, errInvalidPaymentReceiver)
    const have: uint64 = before + deposit.amount
    const need: uint64 = this.minBalance() + reserve
    loggedAssert(have >= need, errDepositTooSmall)
    if (have > need) {
      itxn.payment({ receiver: deposit.sender, amount: have - need }).submit()
    }
  }

  // PRIVATE METHODS: DOGS ------------------------------------------------------------------------

  /** An Omnigem's number, read from its unit name. Fails for anything else. */
  private serialOf(asset: Asset): uint64 {
    loggedAssert(asset.creator === this.omnigemCreator.value, errNotOmnigem)
    const unit = asset.unitName
    loggedAssert(unit.length === 7 && unit.slice(0, 3) === Bytes(UNIT_PREFIX), errNotOmnigem)
    let serial: uint64 = 0
    for (let i: uint64 = 3; i < 7; i++) {
      const digit = op.getByte(unit, i)
      loggedAssert(digit >= 48 && digit <= 57, errNotOmnigem)
      serial = serial * 10 + digit - 48
    }
    loggedAssert(serial >= 1 && serial <= LAST_SERIAL, errNotOmnigem)
    return serial
  }

  private claimSerial(serial: uint64): void {
    const at: uint64 = serial / 8
    const byte = this.serials.extract(at, 1)
    loggedAssert(!op.getBit(byte, serial % 8), errAlreadyRegistered)
    this.serials.replace(at, op.setBit(byte, serial % 8, 1))
  }

  private freeSerial(serial: uint64): void {
    const at: uint64 = serial / 8
    this.serials.replace(at, op.setBit(this.serials.extract(at, 1), serial % 8, 0))
  }

  private tierOf(background: uint64): uint64 {
    if (background === BACKGROUND_EMERALD) return TIER_EMERALD
    if (background === BACKGROUND_RUBY) return TIER_RUBY
    if (background === BACKGROUND_SAPPHIRE) return TIER_SAPPHIRE
    if (background === BACKGROUND_TOPAZ) return TIER_TOPAZ
    if (background === BACKGROUND_DIAMOND) return TIER_DIAMOND
    return TIER_NORMAL
  }

  private createDog(asset: Asset, traits: bytes<9>, artDue: boolean): void {
    this.dogs(asset).value = {
      tier: new Uint8(this.tierOf(op.getByte(traits, 0))),
      credits: new Uint8(0),
      unlocked: false,
      used: false,
      pending: false,
      artDue,
      blank: false,
      traits,
    }
  }

  /** The dog's record, created from its registered combination on first use. */
  private loadDog(asset: Asset, traits: bytes<9>): Dog {
    if (!this.dogs(asset).exists) {
      loggedAssert(this.combos(traits).exists && this.combos(traits).value === asset.id, errTraitsMismatch)
      this.createDog(asset, traits, false)
    }
    return clone(this.dogs(asset).value)
  }

  // PRIVATE METHODS: POOLS -----------------------------------------------------------------------

  /** Add one trait to a pool. Adding one it already has changes nothing. */
  private addTrait(pool: bytes<136>, slot: uint64, trait: uint64): bytes<136> {
    const at: uint64 = (slot - 1) * POOL_SLOT_SIZE
    const count = op.getByte(pool, at)
    for (let i: uint64 = 1; i <= count; i++) {
      if (op.getByte(pool, at + i) === trait) return pool
    }
    loggedAssert(count < POOL_CHOICES, errPoolFull)
    return op.setByte(op.setByte(pool, at + count + 1, trait), at, count + 1).toFixed({ length: 136 })
  }

  private gemOnly(slot: uint64): uint64 {
    if (slot === 2) return GEM_ONLY_BACK
    if (slot === SLOT_FUR) return GEM_ONLY_FUR
    if (slot === SLOT_BODY) return GEM_ONLY_BODY
    if (slot === SLOT_HEAD) return GEM_ONLY_HEAD
    if (slot === 8) return GEM_ONLY_SNOUT
    return 0
  }

  /** Add a combination's traits to a pool: never the background, and never a gem-only trait to a normal. */
  private addTraits(pool: bytes<136>, tier: uint64, traits: bytes<9>): bytes<136> {
    let result = pool
    for (let slot: uint64 = 1; slot < SLOTS; slot++) {
      const trait = op.getByte(traits, slot)
      if (tier !== TIER_NORMAL || !op.getBit(this.gemOnly(slot), trait)) {
        result = this.addTrait(result, slot, trait)
      }
    }
    return result
  }

  /** Eyes that do not fit this head and body, one bit per eye id. */
  private eyesThatDoNotFit(head: uint64, body: uint64): uint64 {
    let denied: uint64 = 0
    if (op.getBit(BODIES_NO_GOGGLES_OR_TECH, body)) denied = EYES_GOGGLES | EYES_TECH
    if (op.getBit(HEADS_NO_GOGGLES, head)) denied = denied | EYES_GOGGLES
    if (op.getBit(HEADS_NO_TECH, head)) denied = denied | EYES_TECH
    if (op.getBit(HEADS_NO_BUSHY, head)) denied = denied | EYES_BUSHY
    if (head === HEAD_BERET) denied = denied | EYES_SNORKEL
    if (head === HEAD_BEANIE) denied = denied | EYES_BEANIE
    return denied
  }

  /** Pick one trait of a slot. Every choice has weight 1, and the boosted one `1 + boost`. */
  private pick(pool: bytes<136>, slot: uint64, random: uint64, boostTrait: uint64, boost: uint64): uint64 {
    const at: uint64 = (slot - 1) * POOL_SLOT_SIZE
    const count = op.getByte(pool, at)
    const index: uint64 = random % (count + boost)
    return index < count ? op.getByte(pool, at + 1 + index) : boostTrait
  }

  /** `pick` for the eyes, leaving out those in `denied`. Returns 255 when none fit. */
  private pickEyes(pool: bytes<136>, random: uint64, boostTrait: uint64, boost: uint64, denied: uint64): uint64 {
    const at: uint64 = (SLOT_EYES - 1) * POOL_SLOT_SIZE
    const count = op.getByte(pool, at)
    let fitting = Bytes()
    for (let i: uint64 = 1; i <= count; i++) {
      if (!op.getBit(denied, op.getByte(pool, at + i))) fitting = fitting.concat(op.extract(pool, at + i, 1))
    }
    if (fitting.length === 0) return 255
    const extra: uint64 = boost > 0 && !op.getBit(denied, boostTrait) ? boost : 0
    const index: uint64 = random % (fitting.length + extra)
    return index < fitting.length ? op.getByte(fitting, index) : boostTrait
  }

  /** One attempt at a new combination. Returns empty bytes when no eyes fit the head and body. */
  private drawCombo(background: uint64, pool: bytes<136>, hash: bytes<32>, request: ShuffleRequest): bytes {
    const boostSlot = request.boostSlot.asUint64()
    let combo: bytes = op.setByte(op.bzero(SLOTS), 0, background)
    for (let slot: uint64 = 1; slot < SLOTS; slot++) {
      const random = op.extractUint32(hash, (slot - 1) * 4)
      const boost: uint64 = slot === boostSlot ? request.boostUnits : 0
      let trait: uint64
      if (slot === SLOT_EYES) {
        const denied = this.eyesThatDoNotFit(op.getByte(combo, SLOT_HEAD), op.getByte(combo, SLOT_BODY))
        trait = this.pickEyes(pool, random, request.boostTrait.asUint64(), boost, denied)
        if (trait === 255) return Bytes()
      } else {
        trait = this.pick(pool, slot, random, request.boostTrait.asUint64(), boost)
      }
      combo = op.setByte(combo, slot, trait)
    }
    return combo
  }

  // PRIVATE METHODS: REQUESTS --------------------------------------------------------------------

  /** The first beacon round at least DRAW_DELAY_ROUNDS ahead: nobody can know its output yet. */
  private commitRound(): uint64 {
    return (Global.round + DRAW_DELAY_ROUNDS + BEACON_ROUND_INTERVAL - 1) / BEACON_ROUND_INTERVAL * BEACON_ROUND_INTERVAL
  }

  private closeRequest(asset: Asset, requester: Account): void {
    this.requests(asset).delete()
    // A requester whose account has closed cannot block the draw: the deposit then stays here.
    if (canReceiveAlgo(requester, REQUEST_MBR)) {
      itxn.payment({ receiver: requester, amount: REQUEST_MBR }).submit()
    }
  }

  private applyTraits(card: Asset, asset: Asset): void {
    loggedAssert(this.dogs(asset).exists && this.dogs(asset).value.unlocked, errLocked)
    loggedAssert(!this.dogs(asset).value.pending, errPending)
    this.requireHolder(asset)

    const pool = this.pools(asset).value
    const next = this.addTraits(pool, this.dogs(asset).value.tier.asUint64(), this.cards(card).value)
    loggedAssert(next !== pool, errCardAddsNothing)
    this.pools(asset).value = next

    this.cards(card).delete()
    itxn.assetConfig({ configAsset: card }).submit()
  }

  // LIFE CYCLE METHODS ---------------------------------------------------------------------------

  @abimethod({ onCreate: 'require' })
  create(
    version: string,
    akitaDAO: Application,
    akitaDAOEscrow: EscrowConfig,
    omnigemCreator: Account,
    config: KennelConfig,
    cardUrl: string,
  ): void {
    this.version.value = version
    this.akitaDAO.value = akitaDAO
    this.akitaDAOEscrow.value = clone(akitaDAOEscrow)
    this.omnigemCreator.value = omnigemCreator
    this.setConfigValue(config, cardUrl)
  }

  private setConfigValue(config: KennelConfig, cardUrl: string): void {
    loggedAssert(
      config.gemUnlock > 0 && config.gemUnlock < 256 && config.normalUnlock > 0 && config.normalUnlock < 256,
      errBadConfig,
    )
    this.config.value = clone(config)
    this.cardUrl.value = cardUrl
  }

  /** Change prices, roles, the pause or the card metadata. The DAO wallet only. */
  setConfig(config: KennelConfig, cardUrl: string): void {
    loggedAssert(Txn.sender === this.getAkitaDAOWallet().address, errNotAkitaDao)
    this.setConfigValue(config, cardUrl)
  }

  /** Stop new trade-ins, claims and shuffles. Draws and collection go on. Only the DAO can resume. */
  pause(): void {
    this.requireOperator()
    this.config.value.paused = true
  }

  // OPERATOR METHODS -----------------------------------------------------------------------------

  /** Create the box that records which numbers are in use. Once, before the first registration. */
  init(deposit: gtxn.PaymentTxn): void {
    this.requireOperator()
    const before = this.minBalance()
    this.serials.create({ size: SERIALS_SIZE })
    this.settle(deposit, before, 0)
  }

  /**
   * Record the traits of revealed Omnigems. An Omnigem can be registered once, so the operator cannot
   * change it later. A blank one that left this contract can be registered again, on its own tier.
   *
   * @param traits nine bytes per asset, in the same order
   * @param artDue whether these still need their picture published
   */
  register(deposit: gtxn.PaymentTxn, assets: uint64[], traits: bytes, artDue: boolean): void {
    this.requireOperator()
    const before = this.minBalance()
    loggedAssert(traits.length === assets.length * SLOTS, errBadTraits)
    ensureBudget(1_000 * assets.length, OpUpFeeSource.GroupCredit)

    for (let i: uint64 = 0; i < assets.length; i++) {
      const asset = Asset(assets[i])
      const serial = this.serialOf(asset)
      loggedAssert(serial > LAST_DIAMOND_SERIAL, errDiamond)
      this.claimSerial(serial)

      const combo = op.extract(traits, i * SLOTS, SLOTS).toFixed({ length: 9 })
      const counts = Bytes.fromHex(TRAIT_COUNTS)
      for (let slot: uint64 = 0; slot < SLOTS; slot++) {
        loggedAssert(op.getByte(combo, slot) < op.getByte(counts, slot), errBadTraits)
      }
      const tier = this.tierOf(op.getByte(combo, 0))
      loggedAssert(tier !== TIER_DIAMOND, errDiamond)
      loggedAssert(!this.combos(combo).exists, errComboTaken)
      this.combos(combo).value = asset.id

      if (this.dogs(asset).exists) {
        // The number was free, so this dog was traded in.
        const [held] = op.AssetHolding.assetBalance(Global.currentApplicationAddress, asset)
        loggedAssert(held === 0, errBlank)
        loggedAssert(this.dogs(asset).value.tier.asUint64() === tier, errTierChanged)
        this.dogs(asset).value.blank = false
        this.dogs(asset).value.artDue = true
        this.dogs(asset).value.traits = combo
      } else if (artDue) {
        this.createDog(asset, combo, true)
      }
    }

    this.settle(deposit, before, 0)
  }

  /** Put an unrevealed Diamond slot (numbers 1 to 249) up for claiming. */
  stockDiamond(deposit: gtxn.PaymentTxn, transfer: gtxn.AssetTransferTxn): void {
    this.requireOperator()
    const before = this.minBalance()
    const asset = transfer.xferAsset
    assertBoundAssetTransfer(transfer, Txn.sender, Global.currentApplicationAddress, asset, 1)
    const serial = this.serialOf(asset)
    loggedAssert(serial <= LAST_DIAMOND_SERIAL, errNotDiamondSlot)
    this.claimSerial(serial)
    this.diamonds(this.diamondTail.value).value = asset
    this.diamondTail.value += 1
    this.settle(deposit, before, 0)
  }

  /** Send a traded-in dog back to the unsold supply once its blank picture is published. */
  releaseBlank(asset: Asset, receiver: Account): void {
    this.requireOperator()
    loggedAssert(this.dogs(asset).exists && this.dogs(asset).value.blank, errNotBlank)
    loggedAssert(!this.dogs(asset).value.artDue, errPictureDue)
    loggedAssert(receiver.isOptedIn(asset), errReceiverNotOptedIn)
    this.sendAndOptOut(asset, receiver)
  }

  /** Send our one unit and close the holding. The opt-in deposit this frees goes to the DAO. */
  private sendAndOptOut(asset: Asset, receiver: Account): void {
    itxn.assetTransfer({ xferAsset: asset, assetReceiver: receiver, assetAmount: 1, assetCloseTo: receiver }).submit()
    itxn.payment({ receiver: this.akitaDAOEscrow.value.app.address, amount: Global.assetOptInMinBalance }).submit()
  }

  // HOLDER METHODS -------------------------------------------------------------------------------

  /**
   * Opt this contract into AKTA or an Omnigem, so the next transaction can transfer it here. For AKTA it
   * also opts in the DAO's revenue escrow, whose `source` must be this contract.
   */
  optIn(deposit: gtxn.PaymentTxn, asset: Asset): void {
    const before = this.minBalance()
    let spent: uint64 = 0
    if (asset.id !== getAkitaAssets(this.akitaDAO.value).akta) {
      this.serialOf(asset)
    } else if (!this.akitaDAOEscrow.value.app.address.isOptedIn(asset)) {
      spent = this.optAkitaEscrowInAndSend(asset, 0)
    }
    if (!Global.currentApplicationAddress.isOptedIn(asset)) {
      itxn.assetTransfer({ assetReceiver: Global.currentApplicationAddress, assetAmount: 0, xferAsset: asset }).submit()
    }
    this.settle(deposit, before, spent)
  }

  /**
   * Trade in an Omnigem toward unlocking another one. The traded-in dog goes blank and its traits move
   * to a new trait card (`collect` sends the card). The last trade-in needed unlocks the target.
   *
   * @returns the trait card
   */
  tradeIn(
    deposit: gtxn.PaymentTxn,
    transfer: gtxn.AssetTransferTxn,
    traits: bytes<9>,
    target: Asset,
    targetTraits: bytes<9>,
  ): uint64 {
    this.requireLive()
    ensureBudget(2_800, OpUpFeeSource.GroupCredit)
    const before = this.minBalance()

    const asset = transfer.xferAsset
    loggedAssert(asset !== target, errSameDog)
    assertBoundAssetTransfer(transfer, Txn.sender, Global.currentApplicationAddress, asset, 1)
    const dog = this.loadDog(asset, traits)
    loggedAssert(dog.tier.asUint64() !== TIER_DIAMOND, errDiamond)
    loggedAssert(!dog.blank, errBlank)
    loggedAssert(!dog.pending, errPending)

    this.requireHolder(target)
    const goal = this.loadDog(target, targetTraits)
    loggedAssert(!goal.unlocked, errAlreadyUnlocked)
    loggedAssert(!goal.blank, errBlank)

    const config = clone(this.config.value)
    const needed = goal.tier.asUint64() === TIER_NORMAL ? config.normalUnlock : config.gemUnlock
    const credits: uint64 = goal.credits.asUint64() + 1
    this.dogs(target).value.credits = new Uint8(credits)
    if (credits >= needed) {
      this.dogs(target).value.unlocked = true
      // Its own traits always belong in its pool, so the gem-only rule is not applied here.
      this.pools(target).value = this.addTraits(op.bzero(POOL_SIZE).toFixed({ length: 136 }), TIER_EMERALD, goal.traits)
    }

    const card = itxn
      .assetConfig({
        assetName: 'Omnigem Trait Card',
        unitName: 'AOGCARD',
        total: 1,
        decimals: 0,
        manager: Global.currentApplicationAddress,
        url: this.cardUrl.value,
      })
      .submit().createdAsset
    this.cards(card).value = dog.traits
    this.owners(card).value = Txn.sender

    this.combos(dog.traits).delete()
    this.freeSerial(this.serialOf(asset))
    if (dog.unlocked) {
      this.pools(asset).delete()
    }
    this.dogs(asset).value = {
      tier: dog.tier,
      credits: new Uint8(0),
      unlocked: false,
      used: dog.used,
      pending: false,
      artDue: true,
      blank: true,
      traits: op.bzero(SLOTS).toFixed({ length: 9 }),
    }

    this.settle(deposit, before, 0)
    return card.id
  }

  /** Use up a trait card: its traits join the pool of an unlocked Omnigem the sender holds. */
  applyCard(transfer: gtxn.AssetTransferTxn, asset: Asset): void {
    this.requireLive()
    ensureBudget(6_000, OpUpFeeSource.GroupCredit)
    const before = this.minBalance()
    const card = transfer.xferAsset
    loggedAssert(this.cards(card).exists, errNotCard)
    assertBoundAssetTransfer(transfer, Txn.sender, Global.currentApplicationAddress, card, 1)
    this.applyTraits(card, asset)
    itxn.payment({ receiver: Txn.sender, amount: before - this.minBalance() }).submit()
  }

  /** `applyCard` for a card this contract still holds for the sender. */
  applyUncollectedCard(card: Asset, asset: Asset): void {
    this.requireLive()
    ensureBudget(6_000, OpUpFeeSource.GroupCredit)
    const before = this.minBalance()
    loggedAssert(this.cards(card).exists, errNotCard)
    loggedAssert(this.owners(card).exists && this.owners(card).value === Txn.sender, errNotHolder)
    this.owners(card).delete()
    this.applyTraits(card, asset)
    itxn.payment({ receiver: Txn.sender, amount: before - this.minBalance() }).submit()
  }

  /**
   * Claim the next free Diamond Dog with one unused gem of each color. The holder keeps the gems, which
   * are marked used. The diamond comes unlocked, and its first traits are drawn like any shuffle.
   *
   * @param gems Emerald, Ruby, Sapphire and Topaz, in that order
   * @param traits the gems' current combinations, nine bytes each
   * @returns the diamond, for `collect`
   */
  claimDiamond(deposit: gtxn.PaymentTxn, gems: [uint64, uint64, uint64, uint64], traits: bytes): uint64 {
    this.requireLive()
    ensureBudget(9_000, OpUpFeeSource.GroupCredit)
    const before = this.minBalance()
    loggedAssert(traits.length === 4 * SLOTS, errBadTraits)
    loggedAssert(this.diamondHead.value < this.diamondTail.value, errNoDiamonds)

    let pool = op.bzero(POOL_SIZE).toFixed({ length: 136 })
    const assets = [gems[0], gems[1], gems[2], gems[3]]
    for (let i: uint64 = 0; i < 4; i++) {
      const gem = Asset(assets[i])
      this.requireHolder(gem)
      const dog = this.loadDog(gem, op.extract(traits, i * SLOTS, SLOTS).toFixed({ length: 9 }))
      loggedAssert(dog.tier.asUint64() === i + 1, errWrongGem)
      loggedAssert(!dog.used, errGemUsed)
      loggedAssert(!dog.blank, errBlank)
      loggedAssert(!dog.pending, errPending)
      this.dogs(gem).value.used = true
      pool = this.addTraits(pool, TIER_DIAMOND, dog.traits)
    }
    pool = this.addTrait(pool, SLOT_FUR, FUR_EMERALD)
    pool = this.addTrait(pool, SLOT_FUR, FUR_RUBY)
    pool = this.addTrait(pool, SLOT_FUR, FUR_SAPPHIRE)
    pool = this.addTrait(pool, SLOT_FUR, FUR_TOPAZ)
    pool = this.addTrait(pool, SLOT_FUR, FUR_DIAMOND)

    const head = this.diamondHead.value
    const diamond = this.diamonds(head).value
    this.diamonds(head).delete()
    this.diamondHead.value = head + 1

    this.createDog(diamond, op.setByte(op.bzero(SLOTS), 0, BACKGROUND_DIAMOND).toFixed({ length: 9 }), false)
    this.dogs(diamond).value.unlocked = true
    this.dogs(diamond).value.pending = true
    this.pools(diamond).value = pool
    this.owners(diamond).value = Txn.sender
    this.requests(diamond).value = {
      round: this.commitRound(),
      requester: Txn.sender,
      fee: 0,
      boostSlot: new Uint8(0),
      boostTrait: new Uint8(0),
      boostUnits: 0,
      first: true,
    }

    this.settle(deposit, before, COMBO_MBR)
    return diamond.id
  }

  /** Send a trait card or diamond to the account it is waiting for. Anyone may call. */
  collect(asset: Asset): void {
    loggedAssert(this.owners(asset).exists, errNothingToCollect)
    const before = this.minBalance()
    const owner = this.owners(asset).value
    loggedAssert(owner.isOptedIn(asset), errReceiverNotOptedIn)
    this.owners(asset).delete()
    itxn.payment({ receiver: owner, amount: before - this.minBalance() }).submit()
    if (this.cards(asset).exists) {
      itxn.assetTransfer({ xferAsset: asset, assetReceiver: owner, assetAmount: 1 }).submit()
    } else {
      this.sendAndOptOut(asset, owner)
    }
  }

  /**
   * Pay for a shuffle. It cannot be cancelled. The AKTA transfer must match the price exactly, so a
   * price change in between fails instead of charging a different amount.
   *
   * @param boostSlot slot 1 to 8 to boost, or 0
   * @param boostTrait a trait already in that slot's pool
   * @param boostUnits extra chances for that trait
   */
  requestShuffle(
    deposit: gtxn.PaymentTxn,
    fee: gtxn.AssetTransferTxn,
    asset: Asset,
    boostSlot: uint64,
    boostTrait: uint64,
    boostUnits: uint64,
  ): void {
    this.requireLive()
    ensureBudget(2_100, OpUpFeeSource.GroupCredit)
    const before = this.minBalance()
    loggedAssert(this.dogs(asset).exists && this.dogs(asset).value.unlocked, errLocked)
    loggedAssert(!this.dogs(asset).value.pending, errPending)
    this.requireHolder(asset)

    const config = clone(this.config.value)
    if (boostSlot === 0) {
      loggedAssert(boostUnits === 0 && boostTrait === 0, errBadBoost)
    } else {
      loggedAssert(boostSlot < SLOTS && boostUnits > 0 && boostUnits <= config.maxBoost, errBadBoost)
      loggedAssert(boostTrait < 255 && this.poolHas(asset, boostSlot, boostTrait), errBadBoost)
    }

    const tier = this.dogs(asset).value.tier.asUint64()
    let price: uint64 = boostUnits * config.boostPrice
    if (tier === TIER_DIAMOND) price += config.diamondPrice
    else if (tier === TIER_NORMAL) price += config.normalPrice
    else price += config.gemPrice
    assertBoundAssetTransfer(
      fee,
      Txn.sender,
      Global.currentApplicationAddress,
      Asset(getAkitaAssets(this.akitaDAO.value).akta),
      price,
    )

    this.dogs(asset).value.pending = true
    this.requests(asset).value = {
      round: this.commitRound(),
      requester: Txn.sender,
      fee: price,
      boostSlot: new Uint8(boostSlot),
      boostTrait: new Uint8(boostTrait),
      boostUnits,
      first: false,
    }
    this.settle(deposit, before, 0)
  }

  private poolHas(asset: Asset, slot: uint64, trait: uint64): boolean {
    const pool = this.pools(asset).value
    const at: uint64 = (slot - 1) * POOL_SLOT_SIZE
    const count = op.getByte(pool, at)
    for (let i: uint64 = 1; i <= count; i++) {
      if (op.getByte(pool, at + i) === trait) return true
    }
    return false
  }

  /**
   * Finish a shuffle. Anyone may call once the committed round's randomness is out. Taken combinations
   * are drawn again. If no attempt finds a free one, the traits stay and the fee goes back; a new
   * diamond waits for another round instead, because it has no traits to keep.
   *
   * An empty beacon read fails, so nobody can move a commitment. Only a round still empty after
   * BEACON_MAX_WAIT_ROUNDS is replaced, by one that is not public yet.
   */
  draw(asset: Asset): void {
    loggedAssert(this.requests(asset).exists, errNotPending)
    const request = clone(this.requests(asset).value)
    loggedAssert(Global.round >= request.round + BEACON_LAG_ROUNDS, errTooEarly)

    const random = abiCall<typeof RandomnessBeacon.prototype.get>({
      appId: getOtherAppList(this.akitaDAO.value).vrfBeacon,
      args: [request.round, op.itob(asset.id)],
    }).returnValue
    if (random.length === 0) {
      loggedAssert(Global.round >= request.round + BEACON_MAX_WAIT_ROUNDS, errBeaconNotReady)
      this.requests(asset).value.round = this.commitRound()
      return
    }

    const seed = op.sha256(random.concat(op.itob(asset.id)).concat(op.itob(request.round)))
    const pool = this.pools(asset).value
    const old = this.dogs(asset).value.traits
    const background = op.getByte(old, 0)
    for (let i: uint64 = 0; i < DRAW_ATTEMPTS; i++) {
      ensureBudget(7_000, OpUpFeeSource.GroupCredit)
      const drawn = this.drawCombo(background, pool, op.sha256(seed.concat(op.itob(i))), request)
      if (drawn.length === 0) continue
      const combo = drawn.toFixed({ length: 9 })
      if (this.combos(combo).exists) continue

      if (!request.first) {
        this.combos(old).delete()
      }
      this.combos(combo).value = asset.id
      this.dogs(asset).value.traits = combo
      this.dogs(asset).value.artDue = true
      this.dogs(asset).value.pending = false
      this.revenue.value += request.fee
      this.closeRequest(asset, request.requester)
      emit<Shuffled>({ asset: asset.id, traits: combo, changed: true })
      return
    }

    if (request.first) {
      this.requests(asset).value.round = this.commitRound()
      return
    }

    this.dogs(asset).value.pending = false
    if (request.fee > 0) {
      const akta = Asset(getAkitaAssets(this.akitaDAO.value).akta)
      // A requester who has opted out of AKTA since cannot take it back or block the draw.
      if (request.requester.isOptedIn(akta)) {
        itxn.assetTransfer({ xferAsset: akta, assetReceiver: request.requester, assetAmount: request.fee }).submit()
      } else {
        this.revenue.value += request.fee
      }
    }
    this.closeRequest(asset, request.requester)
    emit<Shuffled>({ asset: asset.id, traits: old, changed: false })
  }

  // PICTURE AND REVENUE METHODS ------------------------------------------------------------------

  /**
   * Record that the picture for these traits is being published. Only the art plugin, in the same call
   * that sets the metadata, and only for an Omnigem whose picture is due.
   *
   * @param traits what the picture shows, so a picture of older traits cannot land
   */
  markPublished(asset: Asset, traits: bytes<9>): void {
    const plugin = this.config.value.artPlugin
    loggedAssert(plugin !== 0 && Global.callerApplicationId === plugin, errNotArtPlugin)
    loggedAssert(this.dogs(asset).exists && this.dogs(asset).value.artDue, errNoPictureDue)
    loggedAssert(this.dogs(asset).value.traits === traits, errTraitsMismatch)
    this.dogs(asset).value.artDue = false
  }

  /** Send the AKTA from finished shuffles to the DAO's revenue escrow. Anyone may call. */
  sweepRevenue(): void {
    const amount = this.revenue.value
    this.revenue.value = 0
    this.sendToAkitaEscrow(Asset(getAkitaAssets(this.akitaDAO.value).akta), amount)
  }
}
