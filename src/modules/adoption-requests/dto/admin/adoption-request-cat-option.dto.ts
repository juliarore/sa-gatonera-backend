import { ApiProperty } from '@nestjs/swagger';

export class AdoptionRequestCatOptionDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'Nala' })
  name: string;
}
