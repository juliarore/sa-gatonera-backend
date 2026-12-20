import { ApiProperty } from '@nestjs/swagger';
import {
  IMAGE_BASE_DESCRIPTION,
  IMAGE_BASE_EXAMPLE,
  IMAGE_HEIGHT_DESCRIPTION,
  IMAGE_WIDTH_DESCRIPTION,
} from '../constants/image-docs.constants';

export class CatImageDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({
    example: '/uploads/cats/nala.jpeg',
    description: 'Relative URL of the image',
  })
  imageUrl: string;

  @ApiProperty({
    type: String,
    nullable: true,
    example: IMAGE_BASE_EXAMPLE,
    description: IMAGE_BASE_DESCRIPTION,
  })
  imageBase: string | null;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: IMAGE_WIDTH_DESCRIPTION,
  })
  width: number | null;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: IMAGE_HEIGHT_DESCRIPTION,
  })
  height: number | null;

  @ApiProperty()
  altText: string;

  @ApiProperty({ minimum: 1, description: 'Display order, 1 is the cover' })
  displayOrder: number;
}
