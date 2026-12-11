import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { UpdateNameDto } from '../../auth/dto/update-name.dto';
import { USER_NAME_MAX_LENGTH } from '../constants/user-validation.constants';
import { CreateUserDto } from './create-user.dto';

const VALID_USER = {
  email: 'user@example.com',
  role: 'admin',
  password: 'a-valid-password',
};

async function nameErrors(
  dto: new () => object,
  name: unknown,
  extra: object = {},
) {
  const errors = await validate(plainToInstance(dto, { ...extra, name }));
  return errors.filter((error) => error.property === 'name');
}

describe.each([
  ['CreateUserDto', CreateUserDto, VALID_USER],
  ['UpdateNameDto', UpdateNameDto, {}],
])('%s name', (_label, dto, extra) => {
  it.each([
    ['empty', ''],
    ['blank', '   '],
    ['too long', 'a'.repeat(USER_NAME_MAX_LENGTH + 1)],
    ['not a string', 5],
    ['missing', undefined],
  ])('rejects a name that is %s', async (_case, name) => {
    expect(await nameErrors(dto, name, extra)).not.toHaveLength(0);
  });

  it('accepts a valid name and the maximum length', async () => {
    expect(await nameErrors(dto, 'Anna Puig', extra)).toHaveLength(0);
    expect(
      await nameErrors(dto, 'a'.repeat(USER_NAME_MAX_LENGTH), extra),
    ).toHaveLength(0);
  });

  it('trims the name before validating', async () => {
    const instance = plainToInstance(dto, { ...extra, name: '  Anna  ' });
    expect((instance as { name: string }).name).toBe('Anna');
  });
});
