import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsEnum, MaxLength, ValidateIf } from 'class-validator';
import { MESSAGE_MAX_LENGTH } from '../../../../common/constants/request-validation.constants';
import {
  IsRequiredText,
  NullableText,
} from '../../../../common/validators/text.validators';
import {
  IsContactEmail,
  IsHoneypot,
  IsPersonName,
  IsPrivacyAccepted,
} from '../../../../common/validators/request.validators';
import {
  DETAILS_MAX_LENGTH,
  TOWN_MAX_LENGTH,
} from '../../constants/adoption-request-validation.constants';
import { ProtectionsWillingness } from '../../enums';
import {
  IsPhone,
  IsPostalCode,
  IsRequiredDetailsWhen,
} from '../../validators/adoption-request.validators';

export class CreateAdoptionRequestDto {
  @ApiProperty({ maxLength: 150, example: 'nala' })
  @IsRequiredText()
  @MaxLength(150)
  catSlug: string;

  @ApiProperty({ maxLength: 100, example: 'Maria' })
  @IsPersonName()
  firstName: string;

  @ApiProperty({ maxLength: 100, example: 'Garcia' })
  @IsPersonName()
  lastName: string;

  @ApiProperty({ maxLength: 254, example: 'maria@example.com' })
  @IsContactEmail()
  email: string;

  @ApiProperty({
    example: '+34 600 123 456',
    description:
      'Between 9 and 15 digits; a leading +, spaces and hyphens are allowed',
  })
  @IsPhone()
  phone: string;

  @ApiProperty({ example: '07001', description: 'Exactly 5 digits' })
  @IsPostalCode()
  postalCode: string;

  @ApiProperty({ maxLength: TOWN_MAX_LENGTH, example: 'Palma' })
  @IsRequiredText()
  @MaxLength(TOWN_MAX_LENGTH)
  town: string;

  @ApiPropertyOptional({
    maxLength: MESSAGE_MAX_LENGTH,
    nullable: true,
    type: String,
  })
  @NullableText()
  @MaxLength(MESSAGE_MAX_LENGTH)
  message?: string | null;

  @ApiProperty()
  @IsBoolean()
  hasOtherAnimals: boolean;

  @ApiPropertyOptional({
    maxLength: DETAILS_MAX_LENGTH,
    type: String,
    description:
      'Required (not empty) when hasOtherAnimals is true. Ignored and stored as null when hasOtherAnimals is false',
  })
  @IsRequiredDetailsWhen('hasOtherAnimals')
  otherAnimalsDetails?: string;

  @ApiProperty()
  @IsBoolean()
  hasChildren: boolean;

  @ApiPropertyOptional({
    maxLength: DETAILS_MAX_LENGTH,
    type: String,
    description:
      'Required (not empty) when hasChildren is true. Ignored and stored as null when hasChildren is false',
  })
  @IsRequiredDetailsWhen('hasChildren')
  childrenDetails?: string;

  @ApiProperty()
  @IsBoolean()
  hasAllergies: boolean;

  @ApiProperty()
  @IsBoolean()
  familyAgrees: boolean;

  @ApiProperty()
  @IsBoolean()
  hasCatExperience: boolean;

  @ApiProperty()
  @IsBoolean()
  hasWindowProtections: boolean;

  @ApiPropertyOptional({
    enum: ProtectionsWillingness,
    nullable: true,
    description:
      'Required when hasWindowProtections is false. Stored as null when hasWindowProtections is true',
  })
  @ValidateIf(
    (dto: CreateAdoptionRequestDto, value: unknown) =>
      dto.hasWindowProtections === false ||
      (value !== undefined && value !== null),
  )
  @IsEnum(ProtectionsWillingness)
  willingToInstallProtections?: ProtectionsWillingness | null;

  @ApiProperty({ enum: [true], description: 'Must be true' })
  @IsPrivacyAccepted()
  privacyAccepted: boolean;

  @ApiPropertyOptional({ description: 'Honeypot field: must be left empty' })
  @IsHoneypot()
  website?: string;
}
