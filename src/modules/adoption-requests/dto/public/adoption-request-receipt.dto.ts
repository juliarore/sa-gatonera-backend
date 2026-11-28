import { ApiProperty } from '@nestjs/swagger';

export class AdoptionRequestReceiptDto {
  @ApiProperty({ example: 'AD-0001' })
  referenceNumber: string;
}
