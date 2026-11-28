import { ApiProperty } from '@nestjs/swagger';
import { ContactRequestStatus, ContactSubject } from '../../enums';

export class AdminContactRequestDetailDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty()
  firstName: string;

  @ApiProperty({ nullable: true, type: String })
  lastName: string | null;

  @ApiProperty()
  email: string;

  @ApiProperty({ enum: ContactSubject })
  subject: ContactSubject;

  @ApiProperty()
  message: string;

  @ApiProperty({ enum: ContactRequestStatus })
  status: ContactRequestStatus;

  @ApiProperty({ nullable: true, type: String })
  internalNotes: string | null;

  @ApiProperty()
  privacyAcceptedAt: Date;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}
