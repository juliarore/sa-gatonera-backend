import { ApiProperty } from '@nestjs/swagger';
import { EMAIL_MAX_LENGTH } from '../../../common/constants/request-validation.constants';
import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from '../../users/constants/user-validation.constants';
import {
  IsAccountEmail,
  IsPassword,
} from '../../users/validators/user.validators';

export class LoginDto {
  @ApiProperty({ maxLength: EMAIL_MAX_LENGTH, example: 'admin@example.com' })
  @IsAccountEmail()
  email: string;

  @ApiProperty({
    minLength: PASSWORD_MIN_LENGTH,
    maxLength: PASSWORD_MAX_LENGTH,
    format: 'password',
  })
  @IsPassword()
  password: string;
}
