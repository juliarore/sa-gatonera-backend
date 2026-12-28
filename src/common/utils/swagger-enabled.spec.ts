import { isSwaggerEnabled } from './swagger-enabled';

describe('isSwaggerEnabled', () => {
  it.each([
    [undefined, 'production', false],
    ['  ', 'production', false],
    [undefined, 'development', true],
    ['', undefined, true],
    [' true ', 'production', true],
    ['false', 'development', false],
    ['yes', 'development', false],
  ])('with SWAGGER_ENABLED=%j in %s returns %s', (value, nodeEnv, enabled) => {
    expect(isSwaggerEnabled(value, nodeEnv)).toBe(enabled);
  });
});
