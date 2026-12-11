import { ApiProperty } from '@nestjs/swagger';
import { USER_NAME_MAX_LENGTH } from '../../users/constants/user-validation.constants';
import { IsUserName } from '../../users/validators/user.validators';

export class UpdateNameDto {
  @ApiProperty({ maxLength: USER_NAME_MAX_LENGTH })
  @IsUserName()
  name: string;
}
