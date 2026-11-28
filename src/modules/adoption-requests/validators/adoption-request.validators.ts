import { applyDecorators } from '@nestjs/common';
import { IsString, Matches, MaxLength, ValidateIf } from 'class-validator';
import {
  IsRequiredText,
  Trim,
} from '../../../common/validators/text.validators';
import {
  DETAILS_MAX_LENGTH,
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

export function IsRequiredDetailsWhen(
  flag: 'hasOtherAnimals' | 'hasChildren',
): PropertyDecorator {
  return applyDecorators(
    ValidateIf(
      (dto: Partial<Record<typeof flag, unknown>>) => dto[flag] === true,
    ),
    IsRequiredText(),
    MaxLength(DETAILS_MAX_LENGTH),
  );
}
