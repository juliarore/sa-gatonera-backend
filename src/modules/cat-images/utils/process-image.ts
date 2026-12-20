import sharp, { Sharp } from 'sharp';
import {
  FLATTEN_BACKGROUND,
  IMAGE_VARIANT_WIDTHS,
  MAX_VARIANT_WIDTH,
  JPEG_QUALITY,
  MAX_INPUT_PIXELS,
  PROCESSING_CONCURRENCY,
  SHARP_THREADS,
  WEBP_QUALITY,
  WEBP_SMART_SUBSAMPLE,
} from '../constants/image-processing.constants';
import { ImageProcessingErrorCode } from '../enums/image-processing-error-code.enum';
import {
  ImageVariant,
  ProcessedImage,
  ProcessImageOptions,
} from '../types/processed-image.type';
import { createConcurrencyLimiter } from './concurrency-limiter';
import { ImageProcessingError } from './image-processing-error';
import { detectImageExtension } from './image-type';

sharp.cache(false);
sharp.concurrency(SHARP_THREADS);

const limit = createConcurrencyLimiter(PROCESSING_CONCURRENCY);

const TRANSPOSED_ORIENTATIONS = new Set([5, 6, 7, 8]);

const variantWidths = (originalWidth: number): number[] => {
  const largest = Math.min(originalWidth, MAX_VARIANT_WIDTH);

  return [...IMAGE_VARIANT_WIDTHS.filter((item) => item < largest), largest];
};

export function processImage(
  buffer: Buffer,
  options: ProcessImageOptions = {},
): Promise<ProcessedImage> {
  return limit(() => convert(buffer, options.maxPixels ?? MAX_INPUT_PIXELS));
}

async function convert(
  buffer: Buffer,
  maxPixels: number,
): Promise<ProcessedImage> {
  if (!detectImageExtension(buffer)) {
    throw new ImageProcessingError(
      ImageProcessingErrorCode.UNSUPPORTED_TYPE,
      'Only JPEG, PNG and WebP images are allowed',
    );
  }

  try {
    const open = (): Sharp =>
      sharp(buffer, { limitInputPixels: maxPixels }).rotate();

    const metadata = await sharp(buffer, {
      limitInputPixels: false,
    }).metadata();
    const { width: rawWidth, height: rawHeight } = metadata;

    if (!rawWidth || !rawHeight) {
      throw new Error('Image has no dimensions');
    }

    if ((metadata.pages ?? 1) > 1) {
      throw new ImageProcessingError(
        ImageProcessingErrorCode.ANIMATED_IMAGE,
        'Animated images are not allowed',
      );
    }

    if (rawWidth * rawHeight > maxPixels) {
      throw new ImageProcessingError(
        ImageProcessingErrorCode.TOO_MANY_PIXELS,
        `The image must not exceed ${Math.round(maxPixels / 1_000_000)} megapixels`,
      );
    }

    const transposed = TRANSPOSED_ORIENTATIONS.has(metadata.orientation ?? 1);
    const width = transposed ? rawHeight : rawWidth;
    const height = transposed ? rawWidth : rawHeight;
    const widths = variantWidths(width);
    const variants: ImageVariant[] = [];

    for (const variantWidth of widths) {
      const resize = { width: variantWidth, withoutEnlargement: true };

      variants.push({
        width: variantWidth,
        format: 'webp',
        buffer: await open()
          .resize(resize)
          .webp({ quality: WEBP_QUALITY, smartSubsample: WEBP_SMART_SUBSAMPLE })
          .toBuffer(),
      });
      variants.push({
        width: variantWidth,
        format: 'jpg',
        buffer: await open()
          .resize(resize)
          .flatten({ background: FLATTEN_BACKGROUND })
          .jpeg({ quality: JPEG_QUALITY, mozjpeg: true, progressive: true })
          .toBuffer(),
      });
    }

    return { width, height, variants };
  } catch (error) {
    if (error instanceof ImageProcessingError) {
      throw error;
    }

    throw new ImageProcessingError(
      ImageProcessingErrorCode.CORRUPT_IMAGE,
      'The image is corrupt or cannot be processed',
    );
  }
}
