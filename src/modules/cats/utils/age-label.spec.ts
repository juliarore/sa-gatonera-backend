import { getAgeLabel } from './age-label';

const NOW = new Date('2026-06-15T00:00:00Z');

describe('getAgeLabel', () => {
  it.each([
    ['2026-06-15', '1 mes'],
    ['2026-07-01', '1 mes'],
    ['2026-05-15', '1 mes'],
    ['2026-04-16', '1 mes'],
    ['2026-04-15', '2 mesos'],
    ['2025-06-16', '11 mesos'],
    ['2025-06-15', '1 any'],
    ['2024-06-16', '1 any'],
    ['2024-06-15', '2 anys'],
    ['2016-01-01', '10 anys'],
  ])('labels a cat born on %s as "%s"', (birthDate, label) => {
    expect(getAgeLabel(birthDate, false, NOW)).toBe(label);
  });

  it.each([
    ['2026-01-15', 'aprox. 5 mesos'],
    ['2023-06-15', 'aprox. 3 anys'],
  ])('marks an estimated birth date %s as "%s"', (birthDate, label) => {
    expect(getAgeLabel(birthDate, true, NOW)).toBe(label);
  });
});
