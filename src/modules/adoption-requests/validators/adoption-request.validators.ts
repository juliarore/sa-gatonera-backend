import { applyDecorators } from '@nestjs/common';
import { IsString, Matches, MaxLength } from 'class-validator';
import { Trim } from '../../../common/validators/text.validators';
import {
  PHONE_MAX_LENGTH,
  PHONE_PATTERN,
  POSTAL_CODE_PATTERN,
} from '../constants/adoption-request-validation.constants';

export function IsPhone(): PropertyDecorator {
  return applyDecorators(
    Trim(),
    IsString(),
    MaxLength(PHONE_MAX_LENGTH),
    Matches(PHONE_PATTERN, {
      message:
        'phone must contain between 9 and 15 digits and can only include a leading +, spaces and hyphens',
    }),
  );
}

export function IsPostalCode(): PropertyDecorator {
  return applyDecorators(
    Trim(),
    IsString(),
    Matches(POSTAL_CODE_PATTERN, {
      message: 'postalCode must be exactly 5 digits',
    }),
  );
}
