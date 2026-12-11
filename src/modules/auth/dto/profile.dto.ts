import { ApiProperty } from '@nestjs/swagger';
import { AuthUserDto } from './auth-user.dto';

export class ProfileDto extends AuthUserDto {
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  lastLoginAt: Date | null;
}
