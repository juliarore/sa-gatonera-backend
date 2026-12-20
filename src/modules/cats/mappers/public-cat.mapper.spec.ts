import { CatImage } from '../../cat-images/entities/cat-image.entity';
import { toCatImageDto } from '../../cat-images/mappers/cat-image.mapper';
import { Cat } from '../entities/cat.entity';
import { toPublicCatDetailDto, toPublicCatDto } from './public-cat.mapper';

const image = (displayOrder: number, extra: Partial<CatImage>) =>
  Object.assign(new CatImage(), {
    id: `image-${displayOrder}`,
    catId: 'cat',
    imageUrl: `/uploads/cats/nala-${displayOrder}.jpeg`,
    imageBase: null,
    width: null,
    height: null,
    altText: `Foto ${displayOrder}`,
    displayOrder,
    ...extra,
  });

const cat = (images: CatImage[]) =>
  Object.assign(new Cat(), {
    id: 'cat',
    slug: 'nala',
    name: 'Nala',
    gender: 'female',
    birthDate: '2020-01-01',
    birthDateIsEstimated: false,
    isUrgent: false,
    adoptionGroupId: null,
    characteristics: [],
    images,
    story: 'story',
    specialNeeds: null,
    healthStatus: 'ok',
    vaccinated: true,
    sterilized: true,
  });

const converted = {
  imageUrl: '/uploads/cats/nala-ab12cd-1272.jpg',
  imageBase: '/uploads/cats/nala-ab12cd',
  width: 1400,
  height: 700,
};

describe('image data in DTOs', () => {
  it('exposes the cover variants in the public catalog', () => {
    expect(toPublicCatDto(cat([image(1, converted)]))).toMatchObject({
      coverImageUrl: '/uploads/cats/nala-ab12cd-1272.jpg',
      coverImageAlt: 'Foto 1',
      coverImageBase: '/uploads/cats/nala-ab12cd',
      coverImageWidth: 1400,
      coverImageHeight: 700,
    });
  });

  it('returns null variant data for a legacy cover', () => {
    expect(toPublicCatDto(cat([image(1, {})]))).toMatchObject({
      coverImageUrl: '/uploads/cats/nala-1.jpeg',
      coverImageAlt: 'Foto 1',
      coverImageBase: null,
      coverImageWidth: null,
      coverImageHeight: null,
    });
  });

  it('returns null cover data when the cat has no photos', () => {
    expect(toPublicCatDto(cat([]))).toMatchObject({
      coverImageUrl: null,
      coverImageAlt: null,
      coverImageBase: null,
      coverImageWidth: null,
      coverImageHeight: null,
    });
  });

  it('keeps url and alt and adds the variant data to every public photo', () => {
    const { images } = toPublicCatDetailDto(
      cat([image(1, converted), image(2, {})]),
      null,
    );

    expect(images).toEqual([
      {
        url: '/uploads/cats/nala-ab12cd-1272.jpg',
        alt: 'Foto 1',
        imageBase: '/uploads/cats/nala-ab12cd',
        width: 1400,
        height: 700,
      },
      {
        url: '/uploads/cats/nala-2.jpeg',
        alt: 'Foto 2',
        imageBase: null,
        width: null,
        height: null,
      },
    ]);
  });

  it('adds the variant data to the paired cat without changing its fields', () => {
    const { pairedCat } = toPublicCatDetailDto(
      cat([]),
      cat([image(1, converted)]),
    );

    expect(pairedCat).toEqual({
      slug: 'nala',
      name: 'Nala',
      gender: 'female',
      coverImageUrl: '/uploads/cats/nala-ab12cd-1272.jpg',
      coverImageAlt: 'Foto 1',
      coverImageBase: '/uploads/cats/nala-ab12cd',
      coverImageWidth: 1400,
      coverImageHeight: 700,
    });
  });

  it('returns null variant data for a legacy paired cat', () => {
    const { pairedCat } = toPublicCatDetailDto(cat([]), cat([image(1, {})]));

    expect(pairedCat).toEqual({
      slug: 'nala',
      name: 'Nala',
      gender: 'female',
      coverImageUrl: '/uploads/cats/nala-1.jpeg',
      coverImageAlt: 'Foto 1',
      coverImageBase: null,
      coverImageWidth: null,
      coverImageHeight: null,
    });
  });

  it('exposes the variant data in the admin photo DTO without dropping fields', () => {
    expect(toCatImageDto(image(1, converted))).toEqual({
      id: 'image-1',
      imageUrl: '/uploads/cats/nala-ab12cd-1272.jpg',
      imageBase: '/uploads/cats/nala-ab12cd',
      width: 1400,
      height: 700,
      altText: 'Foto 1',
      displayOrder: 1,
    });
    expect(toCatImageDto(image(2, {}))).toEqual({
      id: 'image-2',
      imageUrl: '/uploads/cats/nala-2.jpeg',
      imageBase: null,
      width: null,
      height: null,
      altText: 'Foto 2',
      displayOrder: 2,
    });
  });
});
