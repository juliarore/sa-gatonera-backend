import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { IsContactEmail } from './request.validators';
import { NullableText } from './text.validators';

class Form {
  @IsContactEmail()
  email: unknown;

  @NullableText()
  note?: unknown;
}

function read(plain: object) {
  const form = plainToInstance(Form, { email: 'maria@example.com', ...plain });
  const invalid = validateSync(form).map(({ property }) => property);
  return { form, invalid };
}

describe('NullableText', () => {
  it.each([
    ['  hola  ', 'hola'],
    ['   ', null],
    [null, null],
  ])('stores %j as %j', (note, stored) => {
    const { form, invalid } = read({ note });

    expect(form.note).toBe(stored);
    expect(invalid).toEqual([]);
  });

  it('rejects a value that is not a text', () => {
    expect(read({ note: 5 }).invalid).toEqual(['note']);
  });
});

describe('IsContactEmail', () => {
  it('rejects a value that is not a text without changing it', () => {
    const { form, invalid } = read({ email: 5 });

    expect(form.email).toBe(5);
    expect(invalid).toEqual(['email']);
  });
});
