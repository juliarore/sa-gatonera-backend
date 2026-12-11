import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { IsEmail, IsString, Length, MaxLength } from 'class-validator';
import { EMAIL_MAX_LENGTH } from '../../../common/constants/request-validation.constants';
import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  USER_NAME_MAX_LENGTH,
} from '../constants/user-validation.constants';
import { normalizeEmail } from '../../../common/utils/normalize-email';
import { IsRequiredText } from '../../../common/validators/text.validators';

export function IsAccountEmail(): PropertyDecorator {
  return applyDecorators(
    Transform(({ value }: { value: unknown }) =>
      typeof value === 'string' ? normalizeEmail(value) : value,
    ),
    IsEmail(),
    MaxLength(EMAIL_MAX_LENGTH),
  );
}

export function IsUserName(): PropertyDecorator {
  return applyDecorators(IsRequiredText(), MaxLength(USER_NAME_MAX_LENGTH));
}

export function IsPassword(): PropertyDecorator {
  return applyDecorators(
    IsString(),
    Length(PASSWORD_MIN_LENGTH, PASSWORD_MAX_LENGTH),
  );
}
