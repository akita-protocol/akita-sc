/**
 * Omnigem trait numbering. A trait id is its index here, and a combination is one byte per slot in
 * this order. The lists follow the generator (`go-utils/misc/akcog.go`) and the Kennel stores the ids,
 * so never reorder or remove an entry: add new traits at the end.
 */
export declare const OMNIGEM_TRAITS: {
    readonly Background: readonly ["Beach", "Black Marble", "Blue", "Diamond", "Emerald", "Goo", "Gray", "Green", "Orange", "Purple", "Rainbow", "Red", "Ruby", "Sapphire", "Snowy Mountains", "Space", "Topaz", "Yellow", "Graffiti"];
    readonly 'Background+': readonly ["None", "Confetti", "Money"];
    readonly Back: readonly ["None", "Anchor", "Angel Wings", "Arrows", "Axe", "Balloons", "Baseball Bat", "Battery", "Club", "Demon Wings", "Emerald Arrows", "Fishing Pole", "Guitar", "Hiking Backpack", "Machete", "IcePick", "Demon Pitchfork", "Robot Arm", "Sandwich", "Skateboard", "Skis", "Surfboard", "Wooden Sword", "Radioactive Liquid", "Royal Sceptre"];
    readonly Fur: readonly ["Angel", "Black", "Black and Tan", "Blonde", "Blue Brindle", "Brown Brindle", "Demon", "Diamond", "Emerald", "Goo", "Gold", "Marble", "Pink", "Platinum", "Rainbow", "Red", "Robot", "Ruby", "Sapphire", "Spotted", "Topaz"];
    readonly 'Fur+': readonly ["None", "Bandages", "Scars", "Stickers", "Tattoos"];
    readonly Body: readonly ["None", "Butcher Apron", "Camo Uniform", "Flannel", "Caveman", "Cloak", "CyberTux", "Detective Suit", "Dino Suit", "Diving Suit", "Doctor Coat", "Emerald Cloak", "Adventuring Outfit", "Fish Suit", "Football Uniform", "Gold Medal", "Hazmat Suit", "Tracksuit", "Leather Armor", "Mage Cloak", "Monk Robes", "Pope Robes", "Puffy Jacket", "Royal Cape", "Ruby CyberTux", "Sailor Suit", "Sapphire Mage Cloak", "Scarf", "Lab Coat", "Soccer Jersey", "Sweater", "Tie Dye Hoodie", "Tie Dye Shirt", "Toga", "Topaz Detective Suit", "White Button Up", "Green Scarf"];
    readonly Head: readonly ["None", "Angel Halo", "Beret", "Biker Helmet", "Bucket Hat", "Crown", "Demon Horns", "Duck", "Ear Tag", "Egg", "Fisherman Hat", "Flower", "Demon Halo", "Leaf", "Mage Hat", "Mushroom Head", "Party Hat", "Pope Hat", "Ruby Demon Horns", "Saggy Beanie", "Sailor Hat", "Sapphire Mage Hat", "Beanie", "Skull", "Third Eye", "Tiny Dog", "Unicorn Horn", "Ushanka", "Viking Helmet", "Watermelon Helmet", "Demon Horns, Third Eye", "Ruby Demon Horns, Third Eye", "Halo, Egg", "Halo, Ear Tag", "Halo, Third Eye", "Black Cap"];
    readonly Eyes: readonly ["Base", "Angry", "Aviators", "BlackHoles", "Blindfold", "Bushy Brows", "Glowing", "Googly", "Hearts", "Jeweler", "Eye Patch", "Sad", "Safety Goggles", "Scar", "Snorkel", "Snow Goggles", "Spirals", "Square Glasses", "Sunglasses", "Tech Glasses"];
    readonly Snout: readonly ["None", "Bone", "Bubblegum", "Dagger", "Dog Toy", "Detective Pipe", "Donut", "Driftwood", "Drool", "Fake Beard", "Football", "Gas Mask", "Hot Dog", "Kazoo", "Lollipop", "Mouth Guard", "Muzzle", "Nose Ring", "Old Shoe", "Rabbits Foot", "Royal Flush", "Scar", "Side Tongue", "Snarl", "Speech Bubble", "Topaz Detective Pipe", "Yoink Ball", "Yo-yo"];
};
export type OmnigemSlot = keyof typeof OMNIGEM_TRAITS;
export type OmnigemTraits = Record<OmnigemSlot, string>;
export declare const OMNIGEM_SLOTS: OmnigemSlot[];
export type OmnigemTier = 'Normal' | 'Emerald' | 'Ruby' | 'Sapphire' | 'Topaz' | 'Diamond';
/** Indexed by the Kennel's tier number. A diamond claim takes one gem of tiers 1 to 4, in this order. */
export declare const OMNIGEM_TIERS: readonly OmnigemTier[];
/** The id of a trait name. Throws for a name the slot does not have. */
export declare function traitId(slot: OmnigemSlot, name: string): number;
/** Nine trait names to the nine bytes the Kennel takes. */
export declare function encodeTraits(traits: OmnigemTraits): Uint8Array;
/** The reverse of `encodeTraits`. A blank Omnigem (traded in) has no traits: check its record first. */
export declare function decodeTraits(combo: Uint8Array): OmnigemTraits;
/** The tier a background gives. */
export declare function tierOf(background: string): OmnigemTier;
/** What a dog can draw, per slot. The background is not in it, because it never changes. */
export type OmnigemPool = Record<Exclude<OmnigemSlot, 'Background'>, string[]>;
/** Decode a Kennel pool box: eight slots of one count byte and room for 16 ids. */
export declare function decodePool(pool: Uint8Array): OmnigemPool;
/** Whether the Kennel can draw these eyes with this head and body. */
export declare function eyesFit(eyes: string, head: string, body: string): boolean;
export type OmnigemBoost = {
    slot: keyof OmnigemPool;
    trait: string;
    units: number;
};
/**
 * The chance of each trait in one draw, by slot. A taken combination is drawn again, which these odds
 * leave out: it depends on what every other Omnigem has at that moment.
 */
export declare function shuffleOdds(pool: OmnigemPool, boost?: OmnigemBoost): Record<keyof OmnigemPool, Record<string, number>>;
