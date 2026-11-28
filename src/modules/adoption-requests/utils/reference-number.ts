import {
  REFERENCE_NUMBER_MIN_DIGITS,
  REFERENCE_NUMBER_PREFIX,
} from '../constants/reference-number.constants';

export function formatReferenceNumber(sequence: number): string {
  const number = String(sequence).padStart(REFERENCE_NUMBER_MIN_DIGITS, '0');
  return `${REFERENCE_NUMBER_PREFIX}-${number}`;
}
