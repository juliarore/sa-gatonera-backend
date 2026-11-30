import { ApiProperty } from '@nestjs/swagger';
import { AdminPageDto } from '../../../../common/dto/admin-page.dto';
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

  @ApiProperty({ example: '2026-11-29T10:15:00.000Z' })
  createdAt: Date;
}

export class AdminContactRequestsPageDto extends AdminPageDto {
  @ApiProperty({ type: [AdminContactRequestListItemDto] })
  items: AdminContactRequestListItemDto[];
}
