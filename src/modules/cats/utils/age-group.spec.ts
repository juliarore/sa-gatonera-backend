import { AgeGroup } from '../enums';
import { getAgeGroup, getBirthDateRange } from './age-group';

const NOW = new Date('2026-06-15T00:00:00Z');

describe('getAgeGroup', () => {
  it.each([
    ['2026-07-01', AgeGroup.KITTEN],
    ['2025-06-16', AgeGroup.KITTEN],
    ['2025-06-15', AgeGroup.YOUNG],
    ['2024-06-16', AgeGroup.YOUNG],
    ['2024-06-15', AgeGroup.ADULT],
    ['2019-06-16', AgeGroup.ADULT],
    ['2019-06-15', AgeGroup.SENIOR],
    ['2005-01-01', AgeGroup.SENIOR],
  ])('puts a cat born on %s in the %s group', (birthDate, group) => {
    expect(getAgeGroup(birthDate, NOW)).toBe(group);
  });
});

describe('getBirthDateRange', () => {
  it.each([
    [AgeGroup.KITTEN, { after: '2025-06-15' }],
    [AgeGroup.YOUNG, { after: '2024-06-15', onOrBefore: '2025-06-15' }],
    [AgeGroup.ADULT, { after: '2019-06-15', onOrBefore: '2024-06-15' }],
    [AgeGroup.SENIOR, { onOrBefore: '2019-06-15' }],
  ])('returns the limits of the %s group', (group, range) => {
    expect(getBirthDateRange(group, NOW)).toEqual(range);
  });

  it('counts from today by default', () => {
    jest.useFakeTimers({ now: NOW });

    expect(getBirthDateRange(AgeGroup.KITTEN)).toEqual({ after: '2025-06-15' });

    jest.useRealTimers();
  });

  it('clamps a leap day to the last day of February', () => {
    const leapDay = new Date('2028-02-29T00:00:00Z');

    expect(getBirthDateRange(AgeGroup.KITTEN, leapDay)).toEqual({
      after: '2027-02-28',
    });
  });
});
