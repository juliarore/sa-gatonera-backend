import { hashPassword, verifyPassword } from './password-hash';

describe('verifyPassword', () => {
  let parts: string[];

  beforeAll(async () => {
    parts = (await hashPassword('secret-password')).split('$');
  });

  const withPart = (index: number, value: string) =>
    parts.map((part, i) => (i === index ? value : part)).join('$');

  it('accepts only the password that was hashed', async () => {
    const hash = parts.join('$');

    await expect(verifyPassword('secret-password', hash)).resolves.toBe(true);
    await expect(verifyPassword('Secret-password', hash)).resolves.toBe(false);
  });

  it.each([
    ['an unknown algorithm', 0, 'bcrypt'],
    ['a non numeric cost', 1, 'abc'],
    ['a zero block size', 2, '0'],
    ['a decimal parallelization', 3, '1.5'],
    ['an empty salt', 4, ''],
    ['an empty key', 5, ''],
  ])('returns false for %s', async (_case, index, value) => {
    await expect(
      verifyPassword('secret-password', withPart(index, value)),
    ).resolves.toBe(false);
  });

  it.each(['', 'plain-text', 'scrypt$16384$8$1$salt'])(
    'returns false for the malformed hash "%s"',
    async (hash) => {
      await expect(verifyPassword('secret-password', hash)).resolves.toBe(
        false,
      );
    },
  );

  it.skip('returns false for a cost that scrypt does not accept', async () => {
    await expect(
      verifyPassword('secret-password', withPart(1, '3')),
    ).resolves.toBe(false);
  });
});
