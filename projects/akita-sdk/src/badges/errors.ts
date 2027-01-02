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
  errBgBs: 'Badge asset must be created by the sender and have no clawback address',
  errBgNt: 'The next transaction in the group must send the badge NFT unit to the vault',
  errBgAg: 'The holder already has a badge of this asset',
  errBgTl: 'Issuer profile field too long (name over 64 bytes or URI over 256 bytes)',
};

export const translateBadgesError = makeErrorTranslator(BADGES_ERROR_MESSAGES);
