"use strict";Object.defineProperty(exports, "__esModule", {value: true}); function _nullishCoalesce(lhs, rhsFn) { if (lhs != null) { return lhs; } else { return rhsFn(); } }// src/omnigems/traits.ts
var OMNIGEM_TRAITS = {
  "Background": [
    "Beach",
    "Black Marble",
    "Blue",
    "Diamond",
    "Emerald",
    "Goo",
    "Gray",
    "Green",
    "Orange",
    "Purple",
    "Rainbow",
    "Red",
    "Ruby",
    "Sapphire",
    "Snowy Mountains",
    "Space",
    "Topaz",
    "Yellow",
    "Graffiti"
  ],
  "Background+": [
    "None",
    "Confetti",
    "Money"
  ],
  "Back": [
    "None",
    "Anchor",
    "Angel Wings",
    "Arrows",
    "Axe",
    "Balloons",
    "Baseball Bat",
    "Battery",
    "Club",
    "Demon Wings",
    "Emerald Arrows",
    "Fishing Pole",
    "Guitar",
    "Hiking Backpack",
    "Machete",
    "IcePick",
    "Demon Pitchfork",
    "Robot Arm",
    "Sandwich",
    "Skateboard",
    "Skis",
    "Surfboard",
    "Wooden Sword",
    "Radioactive Liquid",
    "Royal Sceptre"
  ],
  "Fur": [
    "Angel",
    "Black",
    "Black and Tan",
    "Blonde",
    "Blue Brindle",
    "Brown Brindle",
    "Demon",
    "Diamond",
    "Emerald",
    "Goo",
    "Gold",
    "Marble",
    "Pink",
    "Platinum",
    "Rainbow",
    "Red",
    "Robot",
    "Ruby",
    "Sapphire",
    "Spotted",
    "Topaz"
  ],
  "Fur+": [
    "None",
    "Bandages",
    "Scars",
    "Stickers",
    "Tattoos"
  ],
  "Body": [
    "None",
    "Butcher Apron",
    "Camo Uniform",
    "Flannel",
    "Caveman",
    "Cloak",
    "CyberTux",
    "Detective Suit",
    "Dino Suit",
    "Diving Suit",
    "Doctor Coat",
    "Emerald Cloak",
    "Adventuring Outfit",
    "Fish Suit",
    "Football Uniform",
    "Gold Medal",
    "Hazmat Suit",
    "Tracksuit",
    "Leather Armor",
    "Mage Cloak",
    "Monk Robes",
    "Pope Robes",
    "Puffy Jacket",
    "Royal Cape",
    "Ruby CyberTux",
    "Sailor Suit",
    "Sapphire Mage Cloak",
    "Scarf",
    "Lab Coat",
    "Soccer Jersey",
    "Sweater",
    "Tie Dye Hoodie",
    "Tie Dye Shirt",
    "Toga",
    "Topaz Detective Suit",
    "White Button Up",
    "Green Scarf"
  ],
  "Head": [
    "None",
    "Angel Halo",
    "Beret",
    "Biker Helmet",
    "Bucket Hat",
    "Crown",
    "Demon Horns",
    "Duck",
    "Ear Tag",
    "Egg",
    "Fisherman Hat",
    "Flower",
    "Demon Halo",
    "Leaf",
    "Mage Hat",
    "Mushroom Head",
    "Party Hat",
    "Pope Hat",
    "Ruby Demon Horns",
    "Saggy Beanie",
    "Sailor Hat",
    "Sapphire Mage Hat",
    "Beanie",
    "Skull",
    "Third Eye",
    "Tiny Dog",
    "Unicorn Horn",
    "Ushanka",
    "Viking Helmet",
    "Watermelon Helmet",
    "Demon Horns, Third Eye",
    "Ruby Demon Horns, Third Eye",
    "Halo, Egg",
    "Halo, Ear Tag",
    "Halo, Third Eye",
    "Black Cap"
  ],
  "Eyes": [
    "Base",
    "Angry",
    "Aviators",
    "BlackHoles",
    "Blindfold",
    "Bushy Brows",
    "Glowing",
    "Googly",
    "Hearts",
    "Jeweler",
    "Eye Patch",
    "Sad",
    "Safety Goggles",
    "Scar",
    "Snorkel",
    "Snow Goggles",
    "Spirals",
    "Square Glasses",
    "Sunglasses",
    "Tech Glasses"
  ],
  "Snout": [
    "None",
    "Bone",
    "Bubblegum",
    "Dagger",
    "Dog Toy",
    "Detective Pipe",
    "Donut",
    "Driftwood",
    "Drool",
    "Fake Beard",
    "Football",
    "Gas Mask",
    "Hot Dog",
    "Kazoo",
    "Lollipop",
    "Mouth Guard",
    "Muzzle",
    "Nose Ring",
    "Old Shoe",
    "Rabbits Foot",
    "Royal Flush",
    "Scar",
    "Side Tongue",
    "Snarl",
    "Speech Bubble",
    "Topaz Detective Pipe",
    "Yoink Ball",
    "Yo-yo"
  ]
};
var OMNIGEM_SLOTS = Object.keys(OMNIGEM_TRAITS);
var OMNIGEM_TIERS = ["Normal", "Emerald", "Ruby", "Sapphire", "Topaz", "Diamond"];
var names = (slot) => OMNIGEM_TRAITS[OMNIGEM_SLOTS[slot]];
function traitId(slot, name) {
  const id = OMNIGEM_TRAITS[slot].indexOf(name);
  if (id < 0) throw new Error(`Unknown Omnigem ${slot}: ${name}`);
  return id;
}
function encodeTraits(traits) {
  return Uint8Array.from(OMNIGEM_SLOTS, (slot) => traitId(slot, traits[slot]));
}
function decodeTraits(combo) {
  if (combo.length !== OMNIGEM_SLOTS.length) throw new Error(`An Omnigem combination is ${OMNIGEM_SLOTS.length} bytes`);
  return Object.fromEntries(
    OMNIGEM_SLOTS.map((slot, i) => {
      const name = names(i)[combo[i]];
      if (name === void 0) throw new Error(`Unknown Omnigem ${slot} id: ${combo[i]}`);
      return [slot, name];
    })
  );
}
function tierOf(background) {
  return _nullishCoalesce(OMNIGEM_TIERS.find((tier) => tier === background), () => ( "Normal"));
}
function decodePool(pool) {
  if (pool.length !== 136) throw new Error("An Omnigem pool is 136 bytes");
  return Object.fromEntries(
    OMNIGEM_SLOTS.slice(1).map((slot, i) => {
      const at = i * 17;
      return [slot, [...pool.subarray(at + 1, at + 1 + pool[at])].map((id) => names(i + 1)[id])];
    })
  );
}
var GOGGLES = ["Safety Goggles", "Snorkel", "Snow Goggles"];
var EYES_THAT_DO_NOT_FIT = {
  // heads
  "Beret": ["Snorkel"],
  "Beanie": ["Safety Goggles", "Snorkel"],
  "Biker Helmet": [...GOGGLES, "Tech Glasses"],
  "Viking Helmet": [...GOGGLES, "Tech Glasses"],
  "Watermelon Helmet": [...GOGGLES, "Tech Glasses"],
  "Mage Hat": [...GOGGLES, "Bushy Brows"],
  "Sapphire Mage Hat": [...GOGGLES, "Bushy Brows"],
  "Mushroom Head": GOGGLES,
  "Third Eye": GOGGLES,
  "Ushanka": GOGGLES,
  "Demon Horns, Third Eye": GOGGLES,
  "Ruby Demon Horns, Third Eye": GOGGLES,
  "Halo, Third Eye": GOGGLES,
  // bodies
  "Dino Suit": [...GOGGLES, "Tech Glasses"],
  "Fish Suit": [...GOGGLES, "Tech Glasses"]
};
function eyesFit(eyes, head, body) {
  var _a, _b;
  return !((_a = EYES_THAT_DO_NOT_FIT[head]) == null ? void 0 : _a.includes(eyes)) && !((_b = EYES_THAT_DO_NOT_FIT[body]) == null ? void 0 : _b.includes(eyes));
}
function shuffleOdds(pool, boost) {
  if (boost && !pool[boost.slot].includes(boost.trait)) throw new Error(`${boost.trait} is not in this Omnigem's ${boost.slot} pool`);
  const share = (slot, choices) => {
    const weight = (trait) => (boost == null ? void 0 : boost.slot) === slot && boost.trait === trait ? 1 + boost.units : 1;
    const total = choices.reduce((sum, trait) => sum + weight(trait), 0);
    return Object.fromEntries(choices.map((trait) => [trait, weight(trait) / total]));
  };
  const odds = Object.fromEntries(
    Object.keys(pool).map((slot) => [slot, share(slot, pool[slot])])
  );
  const head = Object.fromEntries(pool.Head.map((trait) => [trait, 0]));
  const body = Object.fromEntries(pool.Body.map((trait) => [trait, 0]));
  const eyes = Object.fromEntries(pool.Eyes.map((trait) => [trait, 0]));
  let possible = 0;
  for (const h of pool.Head) {
    for (const b of pool.Body) {
      const fitting = pool.Eyes.filter((e) => eyesFit(e, h, b));
      if (fitting.length === 0) continue;
      const chance = odds.Head[h] * odds.Body[b];
      possible += chance;
      head[h] += chance;
      body[b] += chance;
      for (const [e, p] of Object.entries(share("Eyes", fitting))) eyes[e] += chance * p;
    }
  }
  const scale = (values) => Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v / possible]));
  return { ...odds, Head: scale(head), Body: scale(body), Eyes: scale(eyes) };
}












exports.OMNIGEM_TRAITS = OMNIGEM_TRAITS; exports.OMNIGEM_SLOTS = OMNIGEM_SLOTS; exports.OMNIGEM_TIERS = OMNIGEM_TIERS; exports.traitId = traitId; exports.encodeTraits = encodeTraits; exports.decodeTraits = decodeTraits; exports.tierOf = tierOf; exports.decodePool = decodePool; exports.eyesFit = eyesFit; exports.shuffleOdds = shuffleOdds;
//# sourceMappingURL=chunk-5FFWTD7D.js.map