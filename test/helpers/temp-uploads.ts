import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const createTempUploadsDir = (prefix: string) =>
  mkdtempSync(join(tmpdir(), `${prefix}-`));

export const listFiles = (dir: string) => readdirSync(dir).sort();

export const touchFiles = (dir: string, ...names: string[]) =>
  names.forEach((name) => writeFileSync(join(dir, name), 'x'));

export const emptyDir = (dir: string) =>
  listFiles(dir).forEach((name) => rmSync(join(dir, name)));

export const removeDir = (dir: string) =>
  rmSync(dir, { recursive: true, force: true });

export const tempStorageConstants = (
  prefix: string,
  actual: Record<string, unknown>,
) => ({ ...actual, CAT_UPLOADS_DIR: createTempUploadsDir(prefix) });
