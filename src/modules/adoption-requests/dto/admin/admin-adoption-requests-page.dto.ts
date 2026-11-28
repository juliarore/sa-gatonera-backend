import { ApiProperty } from '@nestjs/swagger';
import { AdminPageDto } from '../../../../common/dto/admin-page.dto';
import { AdoptionRequestStatus } from '../../enums';
import { AdoptionRequestCatDto } from './adoption-request-cat.dto';

export class AdminAdoptionRequestListItemDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'AD-0001' })
  referenceNumber: string;

  @ApiProperty()
  firstName: string;

  @ApiProperty({ nullable: true, type: String })
  lastName: string | null;

  @ApiProperty()
  email: string;

  @ApiProperty()
  phone: string;

  @ApiProperty({ enum: AdoptionRequestStatus })
  status: AdoptionRequestStatus;

  @ApiProperty({ type: AdoptionRequestCatDto })
  cat: AdoptionRequestCatDto;

  @ApiProperty()
  createdAt: Date;
}

export class AdminAdoptionRequestsPageDto extends AdminPageDto {
  @ApiProperty({ type: [AdminAdoptionRequestListItemDto] })
  items: AdminAdoptionRequestListItemDto[];
}
