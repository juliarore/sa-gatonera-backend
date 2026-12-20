import { CatImageDto } from '../dto/cat-image.dto';

export function toCatImageDto({
  id,
  imageUrl,
  imageBase,
  width,
  height,
  altText,
  displayOrder,
}: CatImageDto): CatImageDto {
  return { id, imageUrl, imageBase, width, height, altText, displayOrder };
}
