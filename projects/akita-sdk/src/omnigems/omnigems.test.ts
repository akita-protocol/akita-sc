import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';
import { OMNIGEM_ERROR_MESSAGES } from './errors';
import { decodePool, decodeTraits, encodeTraits, eyesFit, OMNIGEM_TRAITS, OmnigemPool, OmnigemTraits, shuffleOdds, tierOf } from './traits';

const source = (file: string) => readFileSync(resolve(__dirname, '../../../akita-sc/smart_contracts/omnigem-kennel', file), 'utf8');

/** `export const NAME: uint64 = 2 ** 3 + 2 ** 14` as the set of ids, and single ids as they are. */
const constants = source('constants.ts').replace(/=\s*\n\s*/g, '= ');
const constant = (name: string) => {
  const match = constants.match(new RegExp(`export const ${name}(?:: uint64)? = '?([^'\\n]+)'?`));
  if (!match) throw new Error(`No constant ${name}`);
  return match[1];
};
const ids = (name: string) => [...constant(name).matchAll(/2 \*\* (\d+)/g)].map((m) => Number(m[1]));
const names = (slot: keyof typeof OMNIGEM_TRAITS, name: string) => ids(name).map((id) => OMNIGEM_TRAITS[slot][id]);

const dog: OmnigemTraits = {
  'Background': 'Ruby', 'Background+': 'Money', 'Back': 'Axe', 'Fur': 'Ruby', 'Fur+': 'None',
  'Body': 'Ruby CyberTux', 'Head': 'Crown', 'Eyes': 'Snorkel', 'Snout': 'Yo-yo',
};

describe('Omnigem traits', () => {
  test('a combination round-trips, and unknown traits are refused', () => {
    expect([...encodeTraits(dog)]).toEqual([12, 2, 4, 17, 0, 24, 5, 14, 27]);
    expect(decodeTraits(encodeTraits(dog))).toEqual(dog);
    expect(() => encodeTraits({ ...dog, Fur: 'Plaid' })).toThrow('Unknown Omnigem Fur: Plaid');
    expect(() => decodeTraits(new Uint8Array([99, 0, 0, 0, 0, 0, 0, 0, 0]))).toThrow('Unknown Omnigem Background id: 99');
    expect([tierOf('Ruby'), tierOf('Diamond'), tierOf('Beach')]).toEqual(['Ruby', 'Diamond', 'Normal']);
  });

  test('the Kennel has the same number of traits in every slot', () => {
    const counts = Object.values(OMNIGEM_TRAITS).map((list) => list.length.toString(16).padStart(2, '0')).join('');
    expect(constant('TRAIT_COUNTS')).toBe(counts);
  });

  test("the Kennel's trait ids name the traits it means", () => {
    for (const gem of ['Diamond', 'Emerald', 'Ruby', 'Sapphire', 'Topaz']) {
      expect(OMNIGEM_TRAITS.Background[Number(constant(`BACKGROUND_${gem.toUpperCase()}`))]).toBe(gem);
      expect(OMNIGEM_TRAITS.Fur[Number(constant(`FUR_${gem.toUpperCase()}`))]).toBe(gem);
    }
    expect(names('Back', 'GEM_ONLY_BACK')).toEqual(['Emerald Arrows']);
    expect(names('Fur', 'GEM_ONLY_FUR')).toEqual(['Emerald', 'Ruby', 'Sapphire', 'Topaz']);
    expect(names('Body', 'GEM_ONLY_BODY')).toEqual(['Emerald Cloak', 'Ruby CyberTux', 'Sapphire Mage Cloak', 'Topaz Detective Suit']);
    expect(names('Head', 'GEM_ONLY_HEAD')).toEqual([
      'Ruby Demon Horns', 'Sapphire Mage Hat', 'Demon Horns, Third Eye', 'Ruby Demon Horns, Third Eye', 'Halo, Egg', 'Halo, Ear Tag', 'Halo, Third Eye',
    ]);
    expect(names('Snout', 'GEM_ONLY_SNOUT')).toEqual(['Topaz Detective Pipe']);
  });

  test('eyes fit the same heads and bodies here as in the Kennel', () => {
    const goggles = names('Eyes', 'EYES_GOGGLES');
    const [snorkel, beanie, bushy, tech] = ['EYES_SNORKEL', 'EYES_BEANIE', 'EYES_BUSHY', 'EYES_TECH'].map((name) => names('Eyes', name));
    OMNIGEM_TRAITS.Head.forEach((head, h) => {
      OMNIGEM_TRAITS.Body.forEach((body, b) => {
        const denied = new Set<string>([
          ...(ids('HEADS_NO_GOGGLES').includes(h) ? goggles : []),
          ...(ids('HEADS_NO_TECH').includes(h) ? tech : []),
          ...(ids('HEADS_NO_BUSHY').includes(h) ? bushy : []),
          ...(Number(constant('HEAD_BERET')) === h ? snorkel : []),
          ...(Number(constant('HEAD_BEANIE')) === h ? beanie : []),
          ...(ids('BODIES_NO_GOGGLES_OR_TECH').includes(b) ? [...goggles, ...tech] : []),
        ]);
        for (const eyes of OMNIGEM_TRAITS.Eyes) expect(eyesFit(eyes, head, body), `${eyes}, ${head}, ${body}`).toBe(!denied.has(eyes));
      });
    });
  });

  test('odds follow the boost and the eyes that fit', () => {
    const pool: OmnigemPool = {
      'Background+': ['None'], 'Back': ['Axe', 'Club'], 'Fur': ['Ruby'], 'Fur+': ['None'],
      'Body': ['None'], 'Head': ['Crown', 'Third Eye'], 'Eyes': ['Base', 'Snorkel'], 'Snout': ['None'],
    };
    expect(shuffleOdds(pool, { slot: 'Back', trait: 'Axe', units: 2 }).Back).toEqual({ Axe: 0.75, Club: 0.25 });
    // Snorkel fits the crown only: half of the crown half
    expect(shuffleOdds(pool).Eyes).toEqual({ Base: 0.75, Snorkel: 0.25 });
    // With nothing but a snorkel, every draw that counts has the crown
    expect(shuffleOdds({ ...pool, Eyes: ['Snorkel'] }).Head).toEqual({ 'Crown': 1, 'Third Eye': 0 });
    expect(() => shuffleOdds(pool, { slot: 'Back', trait: 'Skis', units: 1 })).toThrow("Skis is not in this Omnigem's Back pool");
  });

  test('a pool box decodes by slot', () => {
    const box = new Uint8Array(136);
    for (let slot = 0; slot < 8; slot++) box[slot * 17] = 1;
    box.set([2, 4, 8], 17);
    expect(decodePool(box)).toMatchObject({ 'Background+': ['None'], 'Back': ['Axe', 'Club'], 'Fur': ['Angel'] });
  });

  test('every Kennel error has a message', () => {
    const codes = [...source('errors.ts').matchAll(/= '(\w+)'/g)].map((m) => m[1]);
    expect(codes.length).toBeGreaterThan(30);
    expect(Object.keys(OMNIGEM_ERROR_MESSAGES).sort()).toEqual(codes.sort());
  });
});
