import { randomInt } from 'node:crypto';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { CatImage } from './entities/cat-image.entity';
import { Cat } from '../cats/entities/cat.entity';
import { CatImageDto } from './dto/cat-image.dto';
import { CatImageErrorCode } from './enums/cat-image-error-code.enum';
import { toCatImageDto } from './mappers/cat-image.mapper';
import { coded } from '../../common/errors/coded-exception';
import { UploadedImage } from './types/uploaded-image.type';
import { ImageProcessingError } from './utils/image-processing-error';
import { processImage } from './utils/process-image';
import { ImageVariant } from './types/processed-image.type';
import {
  CAT_UPLOADS_DIR,
  IMAGE_NAME_CHARS,
} from './constants/image-storage.constants';
import { MAX_IMAGES_PER_CAT } from './constants/image-limits.constants';
import { POSITION_OFFSET } from './constants/image-order.constants';

const IMAGE_URL_PREFIX = '/uploads/cats/';

const variantFileName = (base: string, width: number, format: string) =>
  `${base}-${width}.${format}`;

@Injectable()
export class CatImagesService {
  constructor(
    @InjectRepository(Cat)
    private readonly catsRepository: Repository<Cat>,
    @InjectRepository(CatImage)
    private readonly imagesRepository: Repository<CatImage>,
  ) {}

  async add(
    catId: string,
    file: UploadedImage | undefined,
    altText?: string,
  ): Promise<CatImageDto> {
    await this.findCat(this.catsRepository, catId);

    if (!file) {
      throw new BadRequestException('An image file is required');
    }

    const processed = await this.process(file.buffer);
    const written: string[] = [];

    try {
      return await this.imagesRepository.manager.transaction(
        async (manager) => {
          const cat = await this.findCat(
            manager.getRepository(Cat),
            catId,
            true,
          );
          const images = await this.listImages(manager, catId);

          if (images.length >= MAX_IMAGES_PER_CAT) {
            throw coded(
              ConflictException,
              `A cat can have at most ${MAX_IMAGES_PER_CAT} images`,
              CatImageErrorCode.IMAGE_LIMIT_REACHED,
            );
          }

          const base = await this.writeVariants(
            cat.slug,
            processed.variants,
            written,
          );
          const cover = processed.variants
            .filter(({ format }) => format === 'jpg')
            .reduce((largest, variant) =>
              variant.width > largest.width ? variant : largest,
            );

          const displayOrder = (images.at(-1)?.displayOrder ?? 0) + 1;
          const repository = manager.getRepository(CatImage);
          const image = await repository.save(
            repository.create({
              catId,
              imageUrl: `${IMAGE_URL_PREFIX}${variantFileName(base, cover.width, cover.format)}`,
              imageBase: `${IMAGE_URL_PREFIX}${base}`,
              width: processed.width,
              height: processed.height,
              altText:
                altText ??
                (displayOrder === 1
                  ? `Fotografia de ${cat.name}`
                  : `Fotografia de ${cat.name} (${displayOrder})`),
              displayOrder,
            }),
          );

          return toCatImageDto(image);
        },
      );
    } catch (error) {
      await Promise.all(written.map((path) => rm(path, { force: true })));
      throw error;
    }
  }

  async updateAltText(
    catId: string,
    imageId: string,
    altText: string,
  ): Promise<CatImageDto> {
    const image = await this.findImage(catId, imageId);
    image.altText = altText;

    return toCatImageDto(await this.imagesRepository.save(image));
  }

  async move(
    catId: string,
    imageId: string,
    position: number,
  ): Promise<CatImageDto[]> {
    return this.imagesRepository.manager.transaction(async (manager) => {
      await this.findCat(manager.getRepository(Cat), catId, true);
      const images = await this.listImages(manager, catId);
      const index = images.findIndex((image) => image.id === imageId);

      if (index === -1) {
        throw new NotFoundException(`Image ${imageId} not found`);
      }

      if (position > images.length) {
        throw new BadRequestException(
          `position must not be greater than the number of images (${images.length})`,
        );
      }

      if (index === position - 1) {
        return images.map(toCatImageDto);
      }

      const [image] = images.splice(index, 1);
      images.splice(position - 1, 0, image);

      return this.reorder(manager, catId, images);
    });
  }

  async remove(catId: string, imageId: string): Promise<void> {
    const imageUrl = await this.imagesRepository.manager.transaction(
      async (manager) => {
        await this.findCat(manager.getRepository(Cat), catId, true);
        const images = await this.listImages(manager, catId);
        const image = images.find((item) => item.id === imageId);

        if (!image) {
          throw new NotFoundException(`Image ${imageId} not found`);
        }

        await manager.getRepository(CatImage).delete(image.id);
        await this.reorder(
          manager,
          catId,
          images.filter((item) => item.id !== imageId),
        );

        return image.imageUrl;
      },
    );

    await rm(join(CAT_UPLOADS_DIR, basename(imageUrl)), { force: true });
  }

  private async findCat(
    cats: Repository<Cat>,
    id: string,
    lock = false,
  ): Promise<Cat> {
    const cat = await cats.findOne({
      where: { id },
      ...(lock && { lock: { mode: 'pessimistic_write' as const } }),
    });

    if (!cat) {
      throw new NotFoundException(`Cat ${id} not found`);
    }

    return cat;
  }

  private async findImage(catId: string, imageId: string): Promise<CatImage> {
    await this.findCat(this.catsRepository, catId);
    const image = await this.imagesRepository.findOne({
      where: { id: imageId, catId },
    });

    if (!image) {
      throw new NotFoundException(`Image ${imageId} not found`);
    }

    return image;
  }

  private listImages(
    manager: EntityManager,
    catId: string,
  ): Promise<CatImage[]> {
    return manager.getRepository(CatImage).find({
      where: { catId },
      order: { displayOrder: 'ASC' },
    });
  }

  private async reorder(
    manager: EntityManager,
    catId: string,
    images: CatImage[],
  ): Promise<CatImageDto[]> {
    const repository = manager.getRepository(CatImage);

    await repository.update(
      { catId },
      { displayOrder: () => `"display_order" + ${POSITION_OFFSET}` },
    );

    for (const [index, image] of images.entries()) {
      image.displayOrder = index + 1;
      await repository.update(image.id, { displayOrder: image.displayOrder });
    }

    return images.map(toCatImageDto);
  }

  private async process(buffer: Buffer) {
    try {
      return await processImage(buffer);
    } catch (error) {
      if (error instanceof ImageProcessingError) {
        throw coded(BadRequestException, error.message, error.code);
      }
      throw error;
    }
  }

  private async writeVariants(
    slug: string,
    variants: ImageVariant[],
    written: string[],
  ): Promise<string> {
    await mkdir(CAT_UPLOADS_DIR, { recursive: true });

    for (;;) {
      const suffix = Array.from(
        { length: 6 },
        () => IMAGE_NAME_CHARS[randomInt(IMAGE_NAME_CHARS.length)],
      ).join('');
      const base = `${slug}-${suffix}`;
      const mark = written.length;

      try {
        for (const { width, format, buffer } of variants) {
          const path = join(
            CAT_UPLOADS_DIR,
            variantFileName(base, width, format),
          );

          await writeFile(path, buffer, { flag: 'wx' });
          written.push(path);
        }
        return base;
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'EEXIST') {
          throw error;
        }

        await Promise.all(
          written.splice(mark).map((path) => rm(path, { force: true })),
        );
      }
    }
  }
}
