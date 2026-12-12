import { ApiProperty } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';
import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  USER_NAME_MAX_LENGTH,
} from '../constants/user-validation.constants';
import { UserRole } from '../enums/user-role.enum';
import {
  IsAccountEmail,
  IsPassword,
  IsUserName,
} from '../validators/user.validators';

export class CreateUserDto {
  @ApiProperty({
    example: 'maria@example.com',
    description: 'Stored in lowercase',
  })
  @IsAccountEmail()
  email: string;

  @ApiProperty({ maxLength: USER_NAME_MAX_LENGTH, example: 'Maria Puig' })
  @IsUserName()
  name: string;

  @ApiProperty({ enum: UserRole })
  @IsEnum(UserRole)
  role: UserRole;

  @ApiProperty({
    minLength: PASSWORD_MIN_LENGTH,
    maxLength: PASSWORD_MAX_LENGTH,
    format: 'password',
  })
  @IsPassword()
  password: string;
}
