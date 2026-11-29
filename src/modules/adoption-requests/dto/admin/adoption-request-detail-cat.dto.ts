import { ApiProperty } from '@nestjs/swagger';
import { CatStatus } from '../../../cats/enums';
import { AdoptionRequestCatDto } from './adoption-request-cat.dto';

export class AdoptionRequestDetailCatDto extends AdoptionRequestCatDto {
  @ApiProperty({ enum: CatStatus, example: CatStatus.AVAILABLE })
  status: CatStatus;
}
