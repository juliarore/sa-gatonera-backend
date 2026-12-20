import { readFile, stat } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { EntityManager, IsNull } from 'typeorm';
import { CAT_UPLOADS_DIR } from '../constants/image-storage.constants';
import { CatImage } from '../entities/cat-image.entity';
import { removeFiles, storeImageVariants } from './image-files';
import { ImageProcessingError } from './image-processing-error';
import { processImage } from './process-image';

export interface LegacyImageEntry {
  id: string;
  catSlug: string;
  file: string;
  bytes: number | null;
}

export interface ConversionFailure {
  id: string;
  file: string;
  reason: string;
}

export interface ConversionSummary {
  alreadyConverted: number;
  pending: LegacyImageEntry[];
  converted: number;
  failed: ConversionFailure[];
}

const describeFailure = (error: unknown): string => {
  if (error instanceof ImageProcessingError) {
    return `${error.code}: ${error.message}`;
  }

  if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
    return 'Original file not found';
  }

  return (error as Error).message;
};

async function sizeOf(file: string): Promise<number | null> {
  try {
    return (await stat(join(CAT_UPLOADS_DIR, file))).size;
  } catch {
    return null;
  }
}

async function convertRow(
  manager: EntityManager,
  image: CatImage,
  file: string,
  written: string[],
): Promise<void> {
  const processed = await processImage(
    await readFile(join(CAT_UPLOADS_DIR, file)),
  );
  const stored = await storeImageVariants(image.cat.slug, processed, written);
  const result = await manager.transaction((transaction) =>
    transaction
      .getRepository(CatImage)
      .update({ id: image.id, imageBase: IsNull() }, stored),
  );

  if (!result.affected) {
    throw new Error('The photo changed while it was being converted');
  }
}

const originalName = ({ imageUrl }: CatImage) => basename(imageUrl);

async function describePending(
  legacy: CatImage[],
): Promise<LegacyImageEntry[]> {
  const pending: LegacyImageEntry[] = [];

  for (const image of legacy) {
    const file = originalName(image);

    pending.push({
      id: image.id,
      catSlug: image.cat.slug,
      file,
      bytes: await sizeOf(file),
    });
  }

  return pending;
}

async function convertAll(
  manager: EntityManager,
  legacy: CatImage[],
): Promise<Pick<ConversionSummary, 'converted' | 'failed'>> {
  const references = new Map<string, number>();
  const result: Pick<ConversionSummary, 'converted' | 'failed'> = {
    converted: 0,
    failed: [],
  };

  for (const image of legacy) {
    const file = originalName(image);

    references.set(file, (references.get(file) ?? 0) + 1);
  }

  for (const image of legacy) {
    const file = originalName(image);
    const written: string[] = [];

    try {
      await convertRow(manager, image, file, written);
    } catch (error) {
      await removeFiles(written);
      result.failed.push({
        id: image.id,
        file,
        reason: describeFailure(error),
      });
      continue;
    }

    result.converted += 1;

    const remaining = (references.get(file) ?? 1) - 1;

    references.set(file, remaining);

    if (remaining === 0) {
      await removeFiles([file]);
    }
  }

  return result;
}

export async function convertLegacyImages(
  manager: EntityManager,
  confirm: boolean,
): Promise<ConversionSummary> {
  const images = await manager.getRepository(CatImage).find({
    select: { id: true, imageUrl: true, imageBase: true, cat: { slug: true } },
    relations: { cat: true },
    order: { createdAt: 'ASC', id: 'ASC' },
  });
  const legacy = images.filter(({ imageBase }) => !imageBase);
  const alreadyConverted = images.length - legacy.length;

  if (!confirm) {
    return {
      alreadyConverted,
      pending: await describePending(legacy),
      converted: 0,
      failed: [],
    };
  }

  return {
    alreadyConverted,
    pending: [],
    ...(await convertAll(manager, legacy)),
  };
}
