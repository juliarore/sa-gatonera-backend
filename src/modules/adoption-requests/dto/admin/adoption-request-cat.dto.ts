import { ApiProperty } from '@nestjs/swagger';

export class AdoptionRequestCatDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  slug: string;
}
