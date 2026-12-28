import { parseTrustProxy } from './trust-proxy';

describe('parseTrustProxy', () => {
  it.each([
    [undefined, false],
    ['', false],
    ['   ', false],
    ['false', false],
    ['true', true],
    ['0', 0],
    [' 2 ', 2],
    ['loopback', 'loopback'],
    ['10.0.0.0/8', '10.0.0.0/8'],
  ])('parses %j as %j', (value, expected) => {
    expect(parseTrustProxy(value)).toBe(expected);
  });
});
