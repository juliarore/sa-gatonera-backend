import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';
import { WhenPresent } from '../../../common/validators/presence.validators';
import { USER_NAME_MAX_LENGTH } from '../constants/user-validation.constants';
import { UserRole } from '../enums/user-role.enum';
import { IsAccountEmail, IsUserName } from '../validators/user.validators';

export class UpdateUserDto {
  @ApiPropertyOptional({ maxLength: USER_NAME_MAX_LENGTH })
  @WhenPresent()
  @IsUserName()
  name?: string;

  @ApiPropertyOptional({ description: 'Stored in lowercase' })
  @WhenPresent()
  @IsAccountEmail()
  email?: string;

  @ApiPropertyOptional({ enum: UserRole })
  @WhenPresent()
  @IsEnum(UserRole)
  role?: UserRole;
}
