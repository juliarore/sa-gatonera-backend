import { applyDecorators } from '@nestjs/common';
import { IsString, Length, MaxLength } from 'class-validator';
import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  USER_NAME_MAX_LENGTH,
} from '../constants/user-validation.constants';
import { IsContactEmail } from '../../../common/validators/request.validators';
import { IsRequiredText } from '../../../common/validators/text.validators';

export const IsAccountEmail = IsContactEmail;

export function IsUserName(): PropertyDecorator {
  return applyDecorators(IsRequiredText(), MaxLength(USER_NAME_MAX_LENGTH));
}

export function IsPassword(): PropertyDecorator {
  return applyDecorators(
    IsString(),
    Length(PASSWORD_MIN_LENGTH, PASSWORD_MAX_LENGTH),
  );
}
