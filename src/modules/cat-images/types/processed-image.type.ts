export type ImageVariantFormat = 'webp' | 'jpg';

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
