export const IMAGE_VARIANT_WIDTHS = [480, 960, 1272] as const;
export const MAX_VARIANT_WIDTH =
  IMAGE_VARIANT_WIDTHS[IMAGE_VARIANT_WIDTHS.length - 1];
export const IMAGE_VARIANT_FORMATS = ['webp', 'jpg'] as const;
export const WEBP_QUALITY = 88;
export const WEBP_SMART_SUBSAMPLE = true;
export const JPEG_QUALITY = 85;
export const MAX_INPUT_PIXELS = 40_000_000;
export const PROCESSING_CONCURRENCY = 1;
export const SHARP_THREADS = 2;
export const FLATTEN_BACKGROUND = '#ffffff';
