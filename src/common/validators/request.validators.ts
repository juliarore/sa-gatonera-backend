import { applyDecorators } from '@nestjs/common';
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
  return applyDecorators(Trim(), IsEmail(), MaxLength(EMAIL_MAX_LENGTH));
}

export function IsPrivacyAccepted(): PropertyDecorator {
  return Equals(true, { message: 'privacyAccepted must be true' });
}

export function IsHoneypot(): PropertyDecorator {
  return applyDecorators(IsOptional(), Trim(), IsString());
}
