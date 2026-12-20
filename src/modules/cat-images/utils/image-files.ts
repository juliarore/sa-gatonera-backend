import { randomInt } from 'node:crypto';
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { Logger } from '@nestjs/common';
import {
  CAT_UPLOADS_DIR,
  CAT_UPLOADS_URL_PREFIX,
  IMAGE_NAME_CHARS,
} from '../constants/image-storage.constants';
import { IMAGE_VARIANT_FORMATS } from '../constants/image-processing.constants';
import { CatImage } from '../entities/cat-image.entity';
import {
  ImageVariant,
  ImageVariantFormat,
  ProcessedImage,
} from '../types/processed-image.type';

type StoredImage = Pick<CatImage, 'imageUrl' | 'imageBase'>;

const logger = new Logger('CatImageFiles');

const variantFileName = (
  base: string,
  width: number,
  format: ImageVariantFormat,
) => `${base}-${width}.${format}`;

const escapeRegExp = (value: string) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function listImageFiles(
  { imageUrl, imageBase }: StoredImage,
  existingNames: string[],
): string[] {
  if (!imageBase) {
    return [basename(imageUrl)];
  }

  const variant = new RegExp(
    `^${escapeRegExp(basename(imageBase))}-\\d+\\.(${IMAGE_VARIANT_FORMATS.join('|')})$`,
  );

  return existingNames.filter((name) => variant.test(name));
}

async function listUploadedNames(): Promise<string[]> {
  try {
    return await readdir(CAT_UPLOADS_DIR);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
      logger.error('Could not list the uploads', (error as Error).stack);
    }
    return [];
  }
}

export async function removeFiles(names: string[]): Promise<void> {
  await Promise.all(
    names.map(async (name) => {
      try {
        await rm(join(CAT_UPLOADS_DIR, name), { force: true });
      } catch (error) {
        logger.error(`Could not delete ${name}`, (error as Error).stack);
      }
    }),
  );
}

export async function removeImageFiles(images: StoredImage[]): Promise<void> {
  const existing = await listUploadedNames();

  await removeFiles(images.flatMap((image) => listImageFiles(image, existing)));
}

async function writeVariants(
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
        const name = variantFileName(base, width, format);

        await writeFile(join(CAT_UPLOADS_DIR, name), buffer, { flag: 'wx' });
        written.push(name);
      }
      return base;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') {
        throw error;
      }

      await removeFiles(written.splice(mark));
    }
  }
}

export async function storeImageVariants(
  slug: string,
  { width, height, variants }: ProcessedImage,
  written: string[],
): Promise<Pick<CatImage, 'imageUrl' | 'imageBase' | 'width' | 'height'>> {
  const base = await writeVariants(slug, variants, written);
  const cover = variants
    .filter(({ format }) => format === 'jpg')
    .reduce((largest, variant) =>
      variant.width > largest.width ? variant : largest,
    );

  return {
    imageUrl: `${CAT_UPLOADS_URL_PREFIX}${variantFileName(base, cover.width, cover.format)}`,
    imageBase: `${CAT_UPLOADS_URL_PREFIX}${base}`,
    width,
    height,
  };
}

export async function findOrphanImageFiles(
  images: StoredImage[],
): Promise<string[]> {
  const entries = await readdir(CAT_UPLOADS_DIR, { withFileTypes: true });
  const names = entries
    .filter((entry) => entry.isFile())
    .map(({ name }) => name);
  const referenced = new Set(
    images.flatMap((image) => listImageFiles(image, names)),
  );

  return names.filter((name) => !referenced.has(name));
}
