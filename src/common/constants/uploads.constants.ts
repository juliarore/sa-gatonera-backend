import { join } from 'node:path';

export const UPLOADS_DIR = join(process.cwd(), 'uploads');
export const UPLOADS_URL_PREFIX = '/uploads';
const UPLOADS_CACHE_MAX_AGE = '365d';
export const UPLOADS_STATIC_OPTIONS = {
  prefix: UPLOADS_URL_PREFIX,
  maxAge: UPLOADS_CACHE_MAX_AGE,
  immutable: true,
};
