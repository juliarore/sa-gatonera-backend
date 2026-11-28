import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, MaxLength } from 'class-validator';
import { MESSAGE_MAX_LENGTH } from '../../../../common/constants/request-validation.constants';
import { IsRequiredText } from '../../../../common/validators/text.validators';
import {
  IsContactEmail,
  IsHoneypot,
  IsOptionalPersonName,
  IsPersonName,
  IsPrivacyAccepted,
} from '../../../../common/validators/request.validators';
import { ContactSubject } from '../../enums';

export class CreateContactRequestDto {
  @ApiProperty({ maxLength: 100, example: 'Maria' })
  @IsPersonName()
  firstName: string;

  @ApiPropertyOptional({ maxLength: 100, nullable: true, type: String })
  @IsOptionalPersonName()
  lastName?: string | null;

  @ApiProperty({ maxLength: 254, example: 'maria@example.com' })
  @IsContactEmail()
  email: string;

  @ApiProperty({ enum: ContactSubject })
  @IsEnum(ContactSubject)
  subject: ContactSubject;

  @ApiProperty({ maxLength: MESSAGE_MAX_LENGTH })
  @IsRequiredText()
  @MaxLength(MESSAGE_MAX_LENGTH)
  message: string;

  @ApiProperty({ enum: [true], description: 'Must be true' })
  @IsPrivacyAccepted()
  privacyAccepted: boolean;

  @ApiPropertyOptional({ description: 'Honeypot field: must be left empty' })
  @IsHoneypot()
  website?: string;
}
