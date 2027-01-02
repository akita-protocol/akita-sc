/**
 * Omnigem trait numbering. A trait id is its index here, and a combination is one byte per slot in
 * this order. The lists follow the generator (`go-utils/misc/akcog.go`) and the Kennel stores the ids,
 * so never reorder or remove an entry: add new traits at the end.
 */
export const OMNIGEM_TRAITS = {
  'Background': [
    'Beach', 'Black Marble', 'Blue', 'Diamond', 'Emerald',
    'Goo', 'Gray', 'Green', 'Orange', 'Purple',
    'Rainbow', 'Red', 'Ruby', 'Sapphire', 'Snowy Mountains',
    'Space', 'Topaz', 'Yellow', 'Graffiti',
  ],
  'Background+': [
    'None', 'Confetti', 'Money',
  ],
  'Back': [
    'None', 'Anchor', 'Angel Wings', 'Arrows', 'Axe',
    'Balloons', 'Baseball Bat', 'Battery', 'Club', 'Demon Wings',
    'Emerald Arrows', 'Fishing Pole', 'Guitar', 'Hiking Backpack', 'Machete',
    'IcePick', 'Demon Pitchfork', 'Robot Arm', 'Sandwich', 'Skateboard',
    'Skis', 'Surfboard', 'Wooden Sword', 'Radioactive Liquid', 'Royal Sceptre',
  ],
  'Fur': [
    'Angel', 'Black', 'Black and Tan', 'Blonde', 'Blue Brindle',
    'Brown Brindle', 'Demon', 'Diamond', 'Emerald', 'Goo',
    'Gold', 'Marble', 'Pink', 'Platinum', 'Rainbow',
    'Red', 'Robot', 'Ruby', 'Sapphire', 'Spotted',
    'Topaz',
  ],
  'Fur+': [
    'None', 'Bandages', 'Scars', 'Stickers', 'Tattoos',
  ],
  'Body': [
    'None', 'Butcher Apron', 'Camo Uniform', 'Flannel', 'Caveman',
    'Cloak', 'CyberTux', 'Detective Suit', 'Dino Suit', 'Diving Suit',
    'Doctor Coat', 'Emerald Cloak', 'Adventuring Outfit', 'Fish Suit', 'Football Uniform',
    'Gold Medal', 'Hazmat Suit', 'Tracksuit', 'Leather Armor', 'Mage Cloak',
    'Monk Robes', 'Pope Robes', 'Puffy Jacket', 'Royal Cape', 'Ruby CyberTux',
    'Sailor Suit', 'Sapphire Mage Cloak', 'Scarf', 'Lab Coat', 'Soccer Jersey',
    'Sweater', 'Tie Dye Hoodie', 'Tie Dye Shirt', 'Toga', 'Topaz Detective Suit',
    'White Button Up', 'Green Scarf',
  ],
  'Head': [
    'None', 'Angel Halo', 'Beret', 'Biker Helmet', 'Bucket Hat',
    'Crown', 'Demon Horns', 'Duck', 'Ear Tag', 'Egg',
    'Fisherman Hat', 'Flower', 'Demon Halo', 'Leaf', 'Mage Hat',
    'Mushroom Head', 'Party Hat', 'Pope Hat', 'Ruby Demon Horns', 'Saggy Beanie',
    'Sailor Hat', 'Sapphire Mage Hat', 'Beanie', 'Skull', 'Third Eye',
    'Tiny Dog', 'Unicorn Horn', 'Ushanka', 'Viking Helmet', 'Watermelon Helmet',
    'Demon Horns, Third Eye', 'Ruby Demon Horns, Third Eye', 'Halo, Egg', 'Halo, Ear Tag', 'Halo, Third Eye',
    'Black Cap',
  ],
  'Eyes': [
    'Base', 'Angry', 'Aviators', 'BlackHoles', 'Blindfold',
    'Bushy Brows', 'Glowing', 'Googly', 'Hearts', 'Jeweler',
    'Eye Patch', 'Sad', 'Safety Goggles', 'Scar', 'Snorkel',
    'Snow Goggles', 'Spirals', 'Square Glasses', 'Sunglasses', 'Tech Glasses',
  ],
  'Snout': [
    'None', 'Bone', 'Bubblegum', 'Dagger', 'Dog Toy',
    'Detective Pipe', 'Donut', 'Driftwood', 'Drool', 'Fake Beard',
    'Football', 'Gas Mask', 'Hot Dog', 'Kazoo', 'Lollipop',
    'Mouth Guard', 'Muzzle', 'Nose Ring', 'Old Shoe', 'Rabbits Foot',
    'Royal Flush', 'Scar', 'Side Tongue', 'Snarl', 'Speech Bubble',
    'Topaz Detective Pipe', 'Yoink Ball', 'Yo-yo',
  ],
} as const;

export type OmnigemSlot = keyof typeof OMNIGEM_TRAITS;
export type OmnigemTraits = Record<OmnigemSlot, string>;
export const OMNIGEM_SLOTS = Object.keys(OMNIGEM_TRAITS) as OmnigemSlot[];

export type OmnigemTier = 'Normal' | 'Emerald' | 'Ruby' | 'Sapphire' | 'Topaz' | 'Diamond';
/** Indexed by the Kennel's tier number. A diamond claim takes one gem of tiers 1 to 4, in this order. */
export const OMNIGEM_TIERS: readonly OmnigemTier[] = ['Normal', 'Emerald', 'Ruby', 'Sapphire', 'Topaz', 'Diamond'];

const names = (slot: number): readonly string[] => OMNIGEM_TRAITS[OMNIGEM_SLOTS[slot]];

/** The id of a trait name. Throws for a name the slot does not have. */
export function traitId(slot: OmnigemSlot, name: string): number {
  const id = (OMNIGEM_TRAITS[slot] as readonly string[]).indexOf(name);
  if (id < 0) throw new Error(`Unknown Omnigem ${slot}: ${name}`);
  return id;
}

/** Nine trait names to the nine bytes the Kennel takes. */
export function encodeTraits(traits: OmnigemTraits): Uint8Array {
  return Uint8Array.from(OMNIGEM_SLOTS, (slot) => traitId(slot, traits[slot]));
}

/** The reverse of `encodeTraits`. A blank Omnigem (traded in) has no traits: check its record first. */
export function decodeTraits(combo: Uint8Array): OmnigemTraits {
  if (combo.length !== OMNIGEM_SLOTS.length) throw new Error(`An Omnigem combination is ${OMNIGEM_SLOTS.length} bytes`);
  return Object.fromEntries(
    OMNIGEM_SLOTS.map((slot, i) => {
      const name = names(i)[combo[i]];
      if (name === undefined) throw new Error(`Unknown Omnigem ${slot} id: ${combo[i]}`);
      return [slot, name];
    }),
  ) as OmnigemTraits;
}

/** The tier a background gives. */
export function tierOf(background: string): OmnigemTier {
  return OMNIGEM_TIERS.find((tier) => tier === background) ?? 'Normal';
}

/** What a dog can draw, per slot. The background is not in it, because it never changes. */
export type OmnigemPool = Record<Exclude<OmnigemSlot, 'Background'>, string[]>;

/** Decode a Kennel pool box: eight slots of one count byte and room for 16 ids. */
export function decodePool(pool: Uint8Array): OmnigemPool {
  if (pool.length !== 136) throw new Error('An Omnigem pool is 136 bytes');
  return Object.fromEntries(
    OMNIGEM_SLOTS.slice(1).map((slot, i) => {
      const at = i * 17;
      return [slot, [...pool.subarray(at + 1, at + 1 + pool[at])].map((id) => names(i + 1)[id])];
    }),
  ) as OmnigemPool;
}

const GOGGLES = ['Safety Goggles', 'Snorkel', 'Snow Goggles'];
const EYES_THAT_DO_NOT_FIT: Record<string, string[]> = {
  // heads
  'Beret': ['Snorkel'],
  'Beanie': ['Safety Goggles', 'Snorkel'],
  'Biker Helmet': [...GOGGLES, 'Tech Glasses'],
  'Viking Helmet': [...GOGGLES, 'Tech Glasses'],
  'Watermelon Helmet': [...GOGGLES, 'Tech Glasses'],
  'Mage Hat': [...GOGGLES, 'Bushy Brows'],
  'Sapphire Mage Hat': [...GOGGLES, 'Bushy Brows'],
  'Mushroom Head': GOGGLES,
  'Third Eye': GOGGLES,
  'Ushanka': GOGGLES,
  'Demon Horns, Third Eye': GOGGLES,
  'Ruby Demon Horns, Third Eye': GOGGLES,
  'Halo, Third Eye': GOGGLES,
  // bodies
  'Dino Suit': [...GOGGLES, 'Tech Glasses'],
  'Fish Suit': [...GOGGLES, 'Tech Glasses'],
};

/** Whether the Kennel can draw these eyes with this head and body. */
export function eyesFit(eyes: string, head: string, body: string): boolean {
  return !EYES_THAT_DO_NOT_FIT[head]?.includes(eyes) && !EYES_THAT_DO_NOT_FIT[body]?.includes(eyes);
}

export type OmnigemBoost = { slot: keyof OmnigemPool; trait: string; units: number };

/**
 * The chance of each trait in one draw, by slot. A taken combination is drawn again, which these odds
 * leave out: it depends on what every other Omnigem has at that moment.
 */
export function shuffleOdds(pool: OmnigemPool, boost?: OmnigemBoost): Record<keyof OmnigemPool, Record<string, number>> {
  if (boost && !pool[boost.slot].includes(boost.trait)) throw new Error(`${boost.trait} is not in this Omnigem's ${boost.slot} pool`);
  const share = (slot: keyof OmnigemPool, choices: string[]): Record<string, number> => {
    const weight = (trait: string) => (boost?.slot === slot && boost.trait === trait ? 1 + boost.units : 1);
    const total = choices.reduce((sum, trait) => sum + weight(trait), 0);
    return Object.fromEntries(choices.map((trait) => [trait, weight(trait) / total]));
  };
  const odds = Object.fromEntries(
    (Object.keys(pool) as (keyof OmnigemPool)[]).map((slot) => [slot, share(slot, pool[slot])]),
  ) as Record<keyof OmnigemPool, Record<string, number>>;

  // Eyes are drawn from those that fit the head and body, and a pair no eyes fit is drawn again.
  const head: Record<string, number> = Object.fromEntries(pool.Head.map((trait) => [trait, 0]));
  const body: Record<string, number> = Object.fromEntries(pool.Body.map((trait) => [trait, 0]));
  const eyes: Record<string, number> = Object.fromEntries(pool.Eyes.map((trait) => [trait, 0]));
  let possible = 0;
  for (const h of pool.Head) {
    for (const b of pool.Body) {
      const fitting = pool.Eyes.filter((e) => eyesFit(e, h, b));
      if (fitting.length === 0) continue;
      const chance = odds.Head[h] * odds.Body[b];
      possible += chance;
      head[h] += chance;
      body[b] += chance;
      for (const [e, p] of Object.entries(share('Eyes', fitting))) eyes[e] += chance * p;
    }
  }
  const scale = (values: Record<string, number>) => Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v / possible]));
  return { ...odds, Head: scale(head), Body: scale(body), Eyes: scale(eyes) };
}
