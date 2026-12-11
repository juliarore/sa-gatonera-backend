import { IsEnum } from 'class-validator';
import { UserRole } from '../enums/user-role.enum';
import {
  IsAccountEmail,
  IsPassword,
  IsUserName,
} from '../validators/user.validators';

export class CreateUserDto {
  @IsAccountEmail()
  email: string;

  @IsUserName()
  name: string;

  @IsEnum(UserRole)
  role: UserRole;

  @IsPassword()
  password: string;
}
