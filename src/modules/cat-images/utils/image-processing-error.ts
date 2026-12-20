import { ImageProcessingErrorCode } from '../enums/image-processing-error-code.enum';

export class ImageProcessingError extends Error {
  constructor(
    readonly code: ImageProcessingErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'ImageProcessingError';
  }
}
