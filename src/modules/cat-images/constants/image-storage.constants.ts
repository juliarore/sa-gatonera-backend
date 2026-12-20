import { join } from 'node:path';
import {
  UPLOADS_DIR,
  UPLOADS_URL_PREFIX,
} from '../../../common/constants/uploads.constants';

export const CAT_UPLOADS_DIR = join(UPLOADS_DIR, 'cats');
export const CAT_UPLOADS_URL_PREFIX = `${UPLOADS_URL_PREFIX}/cats/`;
export const IMAGE_NAME_CHARS = 'abcdefghijklmnopqrstuvwxyz0123456789';
