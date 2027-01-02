/**
 * ARC-65 error codes emitted by the Omnigem Kennel. Keep in sync with
 * `akita-sc/smart_contracts/omnigem-kennel/errors.ts`.
 */

import { makeErrorTranslator } from '../errors';

export const OMNIGEM_ERROR_MESSAGES: Record<string, string> = {
  errKpa: 'Diamond claims and shuffling are paused',
  errKop: 'Only the Kennel operator can do this',
  errKap: 'Only the Omnigem art plugin can mark a picture published',
  errKcf: 'Unlock costs must be between 1 and 255',
  errKno: 'This asset is not an Omnigem',
  errKar: 'This Omnigem is already registered',
  errKbt: 'Invalid trait data',
  errKct: 'Another Omnigem already has this combination',
  errKtc: "An Omnigem's tier can't change",
  errKtm: "These are not this Omnigem's current traits",
  errKnh: "You don't hold this Omnigem or trait card",
  errKbl: 'This Omnigem was traded in and has no traits',
  errKnb: 'This Omnigem is not a traded-in one',
  errKpe: 'This Omnigem is waiting for a shuffle to finish',
  errKnp: 'This Omnigem has no shuffle waiting',
  errKdi: 'This does not work with a Diamond Dog',
  errKlk: 'Unlock shuffling for this Omnigem first',
  errKau: 'Shuffling is already unlocked for this Omnigem',
  errKsd: "An Omnigem can't be traded in for itself",
  errKwg: 'A claim needs one Emerald, one Ruby, one Sapphire and one Topaz',
  errKgu: 'This gem has already been used to claim a Diamond Dog',
  errKnd: 'No Diamond Dogs are left to claim',
  errKns: 'This Omnigem is not a Diamond slot',
  errKnc: 'This asset is not a trait card',
  errKcn: 'This card adds nothing new to this Omnigem',
  errKpf: 'This Omnigem already has 16 choices for one of these traits',
  errKbb: 'Invalid boost',
  errKte: "The randomness for this shuffle isn't ready yet",
  errKbn: "The randomness beacon hasn't answered yet; try again shortly",
  errKpd: 'The blank picture has to be published first',
  errKnx: 'This Omnigem has no picture due',
  errKcl: 'Nothing to collect',
  errKro: 'The receiver has to opt in to this asset first',
  errKds: 'The deposit payment is too small',
};

export const translateOmnigemError = makeErrorTranslator(OMNIGEM_ERROR_MESSAGES);
