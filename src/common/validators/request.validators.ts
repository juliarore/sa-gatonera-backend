import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { normalizeEmail } from '../utils/normalize-email';
import {
  Equals,
  IsEmail,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import {
  EMAIL_MAX_LENGTH,
  PERSON_NAME_MAX_LENGTH,
} from '../constants/request-validation.constants';
import {
  IsRequiredText,
  MatchesName,
  NullableText,
  Trim,
} from './text.validators';

export function IsPersonName(): PropertyDecorator {
  return applyDecorators(
    IsRequiredText(),
    MaxLength(PERSON_NAME_MAX_LENGTH),
    MatchesName(),
  );
}

export function IsOptionalPersonName(): PropertyDecorator {
  return applyDecorators(
    NullableText(),
    MaxLength(PERSON_NAME_MAX_LENGTH),
    MatchesName(),
  );
}

export function IsContactEmail(): PropertyDecorator {
  return applyDecorators(
    Transform(({ value }: { value: unknown }) =>
      typeof value === 'string' ? normalizeEmail(value) : value,
    ),
    IsEmail(),
    MaxLength(EMAIL_MAX_LENGTH),
  );
}

export function IsPrivacyAccepted(): PropertyDecorator {
  return Equals(true, { message: 'privacyAccepted must be true' });
}

export function IsHoneypot(): PropertyDecorator {
  return applyDecorators(IsOptional(), Trim(), IsString());
}
