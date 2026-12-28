import {
  DEFAULT_JWT_EXPIRES_IN,
  JWT_SECRET_MIN_LENGTH,
  validateEnv,
} from './env.validation';

const SECRET = 'x'.repeat(JWT_SECRET_MIN_LENGTH);

describe('validateEnv', () => {
  it.each([undefined, 123, 'x'.repeat(JWT_SECRET_MIN_LENGTH - 1)])(
    'rejects the JWT secret %j',
    (secret) => {
      expect(() => validateEnv({ JWT_SECRET: secret })).toThrow('JWT_SECRET');
    },
  );

  it.each([undefined, '', '   '])(
    'uses the default expiration when it is %j',
    (expiresIn) => {
      expect(
        validateEnv({ JWT_SECRET: SECRET, JWT_EXPIRES_IN: expiresIn }),
      ).toMatchObject({ JWT_EXPIRES_IN: DEFAULT_JWT_EXPIRES_IN });
    },
  );

  it('trims the expiration and keeps the other variables', () => {
    expect(
      validateEnv({
        JWT_SECRET: SECRET,
        JWT_EXPIRES_IN: ' 2d ',
        DB_HOST: 'db',
      }),
    ).toEqual({ JWT_SECRET: SECRET, JWT_EXPIRES_IN: '2d', DB_HOST: 'db' });
  });

  it('rejects an invalid expiration', () => {
    expect(() =>
      validateEnv({ JWT_SECRET: SECRET, JWT_EXPIRES_IN: 'soon' }),
    ).toThrow('JWT_EXPIRES_IN');
  });
});
