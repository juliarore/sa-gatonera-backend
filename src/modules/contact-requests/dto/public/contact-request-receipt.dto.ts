import { ApiProperty } from '@nestjs/swagger';

export class ContactRequestReceiptDto {
  @ApiProperty({ example: true })
  received: true;
}
