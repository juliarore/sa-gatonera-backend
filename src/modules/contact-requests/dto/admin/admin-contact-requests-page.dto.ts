import { ApiProperty } from '@nestjs/swagger';
import { AdminPageDto } from '../../../../common/dto/admin-page.dto';
import { ContactRequestStatus, ContactSubject } from '../../enums';

export class AdminContactRequestListItemDto {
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

  @ApiProperty({ enum: ContactRequestStatus })
  status: ContactRequestStatus;

  @ApiProperty()
  createdAt: Date;
}

export class AdminContactRequestsPageDto extends AdminPageDto {
  @ApiProperty({ type: [AdminContactRequestListItemDto] })
  items: AdminContactRequestListItemDto[];
}
