import { IMAGE_VARIANT_FORMATS } from '../constants/image-processing.constants';

export type ImageVariantFormat = (typeof IMAGE_VARIANT_FORMATS)[number];

export interface ImageVariant {
  width: number;
  format: ImageVariantFormat;
  buffer: Buffer;
}

export interface ProcessedImage {
  width: number;
  height: number;
  variants: ImageVariant[];
}

export interface ProcessImageOptions {
  maxPixels?: number;
}
