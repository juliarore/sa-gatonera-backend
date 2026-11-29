import { ApiProperty } from '@nestjs/swagger';
import { ContactRequestStatus, ContactSubject } from '../../enums';

export class AdminContactRequestDetailDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'CT-0001' })
  referenceNumber: string;

  @ApiProperty({ example: 'Maria' })
  firstName: string;

  @ApiProperty({ nullable: true, type: String, example: 'Puig' })
  lastName: string | null;

  @ApiProperty({ example: 'maria@example.com' })
  email: string;

  @ApiProperty({ enum: ContactSubject, example: ContactSubject.VOLUNTEERING })
  subject: ContactSubject;

  @ApiProperty({
    example:
      "Hola, m'agradaria col·laborar com a voluntària els caps de setmana.",
  })
  message: string;

  @ApiProperty({
    enum: ContactRequestStatus,
    example: ContactRequestStatus.PENDING,
  })
  status: ContactRequestStatus;

  @ApiProperty({ nullable: true, type: String, example: null })
  internalNotes: string | null;

  @ApiProperty({ example: '2026-11-29T10:15:00.000Z' })
  privacyAcceptedAt: Date;

  @ApiProperty({ example: '2026-11-29T10:15:00.000Z' })
  createdAt: Date;

  @ApiProperty({ example: '2026-11-29T10:15:00.000Z' })
  updatedAt: Date;
}
