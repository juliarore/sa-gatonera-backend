import { parseDurationToSeconds } from './duration';

describe('parseDurationToSeconds', () => {
  it.each([
    ['45s', 45],
    ['30m', 1800],
    ['8h', 28800],
    ['2d', 172800],
    ['90', 90],
    [' 8 h ', 28800],
  ])('reads "%s" as %i seconds', (value, seconds) => {
    expect(parseDurationToSeconds(value)).toBe(seconds);
  });

  it.each(['', '0', '0h', '-1h', '1.5h', '8w', '8H', 'h', '1h30m'])(
    'rejects "%s"',
    (value) => {
      expect(parseDurationToSeconds(value)).toBeNull();
    },
  );
});
