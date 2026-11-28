import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, MaxLength } from 'class-validator';
import { INTERNAL_NOTES_MAX_LENGTH } from '../../../../common/constants/request-validation.constants';
import { WhenPresent } from '../../../../common/validators/presence.validators';
import { NullableText } from '../../../../common/validators/text.validators';
import { AdoptionRequestStatus } from '../../enums';

export class UpdateAdoptionRequestDto {
  @ApiPropertyOptional({ enum: AdoptionRequestStatus })
  @WhenPresent()
  @IsEnum(AdoptionRequestStatus)
  status?: AdoptionRequestStatus;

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
