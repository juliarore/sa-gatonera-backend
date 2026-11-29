import { ApiProperty } from '@nestjs/swagger';
import { AdminPageDto } from '../../../../common/dto/admin-page.dto';
import { MESSAGE_EXCERPT_LENGTH } from '../../constants/contact-request.constants';
import { ContactRequestStatus, ContactSubject } from '../../enums';

export class AdminContactRequestListItemDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'CT-0001' })
  referenceNumber: string;

  @ApiProperty({ example: 'Maria Puig' })
  senderName: string;

  @ApiProperty({ example: 'maria@example.com' })
  email: string;

  @ApiProperty({ enum: ContactSubject, example: ContactSubject.VOLUNTEERING })
  subject: ContactSubject;

  @ApiProperty({
    enum: ContactRequestStatus,
    example: ContactRequestStatus.PENDING,
  })
  status: ContactRequestStatus;

  @ApiProperty({
    example:
      "Hola, m'agradaria col·laborar com a voluntària els caps de setmana.",
    description: `First ${MESSAGE_EXCERPT_LENGTH} characters of the message`,
  })
  messageExcerpt: string;

  @ApiProperty({ example: '2026-11-29T10:15:00.000Z' })
  createdAt: Date;
}

export class AdminContactRequestsPageDto extends AdminPageDto {
  @ApiProperty({ type: [AdminContactRequestListItemDto] })
  items: AdminContactRequestListItemDto[];
}
