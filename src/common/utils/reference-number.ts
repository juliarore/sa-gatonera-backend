import { REFERENCE_NUMBER_MIN_DIGITS } from '../constants/reference-number.constants';

export function formatReferenceNumber(
  prefix: string,
  sequence: number,
): string {
  const number = String(sequence).padStart(REFERENCE_NUMBER_MIN_DIGITS, '0');
  return `${prefix}-${number}`;
}
