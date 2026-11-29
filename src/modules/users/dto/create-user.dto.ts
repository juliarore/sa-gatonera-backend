import { IsEnum, MaxLength } from 'class-validator';
import { IsRequiredText } from '../../../common/validators/text.validators';
import { USER_NAME_MAX_LENGTH } from '../constants/user-validation.constants';
import { UserRole } from '../enums/user-role.enum';
import { IsAccountEmail, IsPassword } from '../validators/user.validators';

export class CreateUserDto {
  @IsAccountEmail()
  email: string;

  @IsRequiredText()
  @MaxLength(USER_NAME_MAX_LENGTH)
  name: string;

  @IsEnum(UserRole)
  role: UserRole;

  @IsPassword()
  password: string;
}
