import { ApiProperty } from '@nestjs/swagger';
import { AdoptionRequestStatus, ProtectionsWillingness } from '../../enums';
import { AdoptionRequestDetailCatDto } from './adoption-request-detail-cat.dto';

export class AdminAdoptionRequestDetailDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'AD-0001' })
  referenceNumber: string;

  @ApiProperty({ type: AdoptionRequestDetailCatDto })
  cat: AdoptionRequestDetailCatDto;

  @ApiProperty({
    nullable: true,
    type: AdoptionRequestDetailCatDto,
    description:
      'Cat currently paired with the requested cat for joint adoption, if any',
  })
  pairedCat: AdoptionRequestDetailCatDto | null;

  @ApiProperty()
  firstName: string;

  @ApiProperty({ nullable: true, type: String })
  lastName: string | null;

  @ApiProperty()
  email: string;

  @ApiProperty()
  phone: string;

  @ApiProperty()
  postalCode: string;

  @ApiProperty()
  town: string;

  @ApiProperty({ nullable: true, type: String })
  message: string | null;

  @ApiProperty()
  hasOtherAnimals: boolean;

  @ApiProperty({ nullable: true, type: String })
  otherAnimalsDetails: string | null;

  @ApiProperty()
  hasChildren: boolean;

  @ApiProperty({ nullable: true, type: String })
  childrenDetails: string | null;

  @ApiProperty()
  hasAllergies: boolean;

  @ApiProperty()
  familyAgrees: boolean;

  @ApiProperty()
  hasCatExperience: boolean;

  @ApiProperty()
  hasWindowProtections: boolean;

  @ApiProperty({ enum: ProtectionsWillingness, nullable: true })
  willingToInstallProtections: ProtectionsWillingness | null;

  @ApiProperty({ enum: AdoptionRequestStatus })
  status: AdoptionRequestStatus;

  @ApiProperty({ nullable: true, type: String })
  internalNotes: string | null;

  @ApiProperty()
  privacyAcceptedAt: Date;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}
