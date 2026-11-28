import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, MaxLength } from 'class-validator';
import { INTERNAL_NOTES_MAX_LENGTH } from '../../../../common/constants/request-validation.constants';
import { WhenPresent } from '../../../../common/validators/presence.validators';
import { NullableText } from '../../../../common/validators/text.validators';
import { ContactRequestStatus } from '../../enums';

export class UpdateContactRequestDto {
  @ApiPropertyOptional({ enum: ContactRequestStatus })
  @WhenPresent()
  @IsEnum(ContactRequestStatus)
  status?: ContactRequestStatus;

  @ApiPropertyOptional({
    maxLength: INTERNAL_NOTES_MAX_LENGTH,
    nullable: true,
    type: String,
    description: 'Send null (or an empty text) to clear it',
  })
  @NullableText()
  @MaxLength(INTERNAL_NOTES_MAX_LENGTH)
  internalNotes?: string | null;
}
