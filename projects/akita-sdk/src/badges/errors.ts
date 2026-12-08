/**
 * ARC-65 error codes emitted by the badge vault and registry. Keep in sync with
 * `akita-sc/smart_contracts/badges/errors.ts`.
 */

import { makeErrorTranslator } from '../errors';

export const BADGES_ERROR_MESSAGES: Record<string, string> = {
  errBgBa: 'Invalid argument',
  errBgBp: 'Deposit payment missing, wrong receiver or wrong amount',
  errBgNb: 'No such badge for this holder',
  errBgNi: 'Sender is not the issuer of this badge',
  errBgPm: 'The badge is permanent and cannot be removed or changed this way',
  errBgNo: 'No issuer profile for this account',
  errBgBs: 'Badge NFT must be one unit with no decimals and no freeze or clawback, minted by the sender, and not already in the vault',
  errBgNt: 'The next transaction in the group must send the badge NFT unit to the vault',
  errBgNd: 'No such badge design',
  errBgDe: 'A design with this metadata hash already exists',
  errBgNa: "The NFT's metadata hash is not an approved design of the sender",
  errBgTl: 'Issuer profile field too long (name over 64 bytes or URI over 256 bytes)',
};

export const translateBadgesError = makeErrorTranslator(BADGES_ERROR_MESSAGES);
