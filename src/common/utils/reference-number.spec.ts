import { formatReferenceNumber } from './reference-number';

describe('formatReferenceNumber', () => {
  it.each([
    ['AD', 1, 'AD-0001'],
    ['CT', 1, 'CT-0001'],
    ['CT', 42, 'CT-0042'],
    ['AD', 12345, 'AD-12345'],
  ])('formats %s %d as %s', (prefix, sequence, expected) => {
    expect(formatReferenceNumber(prefix, sequence)).toBe(expected);
  });
});
