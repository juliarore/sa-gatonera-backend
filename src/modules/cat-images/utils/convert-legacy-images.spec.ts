import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { writeFile } from 'node:fs/promises';
import { Logger } from '@nestjs/common';
import { restoreFsPromises } from '../../../../test/helpers/fs-mocks';
import {
  corruptJpegBuffer,
  hugePngBuffer,
  jpegBuffer,
} from '../../../../test/helpers/image-fixtures';
import {
  emptyDir,
  listFiles,
  removeDir,
  touchFiles,
} from '../../../../test/helpers/temp-uploads';
import { Cat } from '../../cats/entities/cat.entity';
import { CAT_UPLOADS_DIR } from '../constants/image-storage.constants';
import { CatImage } from '../entities/cat-image.entity';
import { ImageProcessingErrorCode } from '../enums/image-processing-error-code.enum';
import { convertLegacyImages } from './convert-legacy-images';

jest.mock('node:fs/promises', () =>
  require('../../../../test/helpers/fs-mocks').spyableFsPromises(),
);

jest.mock('../constants/image-storage.constants', () =>
  require('../../../../test/helpers/temp-uploads').tempStorageConstants(
    'convert-legacy',
    jest.requireActual('../constants/image-storage.constants'),
  ),
);

const legacy = (id: string, file: string, slug = 'nala') =>
  Object.assign(new CatImage(), {
    id,
    imageUrl: `/uploads/cats/${file}`,
    imageBase: null,
    width: null,
    height: null,
    cat: Object.assign(new Cat(), { slug }),
  });

const converted = (id: string) =>
  Object.assign(new CatImage(), {
    id,
    imageUrl: `/uploads/cats/nala-zzzzzz-1272.jpg`,
    imageBase: '/uploads/cats/nala-zzzzzz',
    width: 1400,
    height: 700,
    cat: Object.assign(new Cat(), { slug: 'nala' }),
  });

describe('convertLegacyImages', () => {
  let rows: CatImage[];
  let failUpdate: boolean;
  let manager: never;

  const put = async (file: string, buffer: Buffer) =>
    writeFile(join(CAT_UPLOADS_DIR, file), buffer);

  beforeEach(() => {
    rows = [];
    failUpdate = false;

    const repository = {
      find: () => Promise.resolve(rows),
      update: (criteria: { id: string }, data: Partial<CatImage>) => {
        if (failUpdate) {
          return Promise.reject(new Error('update failed'));
        }

        const row = rows.find(({ id }) => id === criteria.id);

        if (row && !row.imageBase) {
          Object.assign(row, data);
          return Promise.resolve({ affected: 1 });
        }

        return Promise.resolve({ affected: 0 });
      },
    };
    const transactionManager = { getRepository: () => repository };

    manager = {
      getRepository: () => repository,
      transaction: <T>(work: (manager: unknown) => Promise<T>) =>
        work(transactionManager),
    } as never;
  });

  afterEach(() => {
    restoreFsPromises();
    emptyDir(CAT_UPLOADS_DIR);
  });

  afterAll(() => {
    removeDir(CAT_UPLOADS_DIR);
  });

  it('converts a legacy row, fills the columns and deletes the original', async () => {
    await put('nala-old111.jpeg', await jpegBuffer(1400, 700));
    rows = [legacy('a', 'nala-old111.jpeg')];

    const summary = await convertLegacyImages(manager, true);
    const [row] = rows;
    const name = (row.imageBase as string).split('/').pop();

    expect(summary).toMatchObject({
      alreadyConverted: 0,
      converted: 1,
      failed: [],
    });
    expect(row.imageBase).toMatch(/^\/uploads\/cats\/nala-[a-z0-9]{6}$/);
    expect(row.imageUrl).toBe(`${row.imageBase}-1272.jpg`);
    expect(row.width).toBe(1400);
    expect(row.height).toBe(700);
    expect(listFiles(CAT_UPLOADS_DIR)).toEqual(
      [480, 960, 1272]
        .flatMap((width) => [`${name}-${width}.jpg`, `${name}-${width}.webp`])
        .sort(),
    );
  });

  it('points image_url to the largest JPG for a small original', async () => {
    await put('nala-old111.jpeg', await jpegBuffer(600, 400));
    rows = [legacy('a', 'nala-old111.jpeg')];

    await convertLegacyImages(manager, true);

    expect(rows[0].imageUrl).toBe(`${rows[0].imageBase}-600.jpg`);
    expect(listFiles(CAT_UPLOADS_DIR)).toHaveLength(4);
  });

  it('skips rows that already have image_base', async () => {
    touchFiles(CAT_UPLOADS_DIR, 'nala-zzzzzz-1272.jpg');
    rows = [converted('a')];

    const summary = await convertLegacyImages(manager, true);

    expect(summary).toMatchObject({
      alreadyConverted: 1,
      converted: 0,
      failed: [],
    });
    expect(rows[0].imageBase).toBe('/uploads/cats/nala-zzzzzz');
    expect(listFiles(CAT_UPLOADS_DIR)).toEqual(['nala-zzzzzz-1272.jpg']);
  });

  it('is idempotent when run twice', async () => {
    await put('nala-old111.jpeg', await jpegBuffer(1400, 700));
    rows = [legacy('a', 'nala-old111.jpeg')];

    await convertLegacyImages(manager, true);
    const files = listFiles(CAT_UPLOADS_DIR);
    const second = await convertLegacyImages(manager, true);

    expect(second).toMatchObject({ alreadyConverted: 1, converted: 0 });
    expect(listFiles(CAT_UPLOADS_DIR)).toEqual(files);
  });

  it('leaves the row intact when the original does not exist and keeps going', async () => {
    await put('tango-old222.jpeg', await jpegBuffer(1400, 700));
    rows = [
      legacy('a', 'gone.jpeg'),
      legacy('b', 'tango-old222.jpeg', 'tango'),
    ];

    const summary = await convertLegacyImages(manager, true);

    expect(summary.converted).toBe(1);
    expect(summary.failed).toEqual([
      { id: 'a', file: 'gone.jpeg', reason: 'Original file not found' },
    ]);
    expect(rows[0].imageBase).toBeNull();
    expect(rows[0].imageUrl).toBe('/uploads/cats/gone.jpeg');
    expect(rows[1].imageBase).not.toBeNull();
  });

  it('leaves the row and the original intact when the image is corrupt', async () => {
    await put('nala-bad111.jpeg', corruptJpegBuffer());
    rows = [legacy('a', 'nala-bad111.jpeg')];

    const summary = await convertLegacyImages(manager, true);

    expect(summary.converted).toBe(0);
    expect(summary.failed).toEqual([
      {
        id: 'a',
        file: 'nala-bad111.jpeg',
        reason: expect.stringContaining(ImageProcessingErrorCode.CORRUPT_IMAGE),
      },
    ]);
    expect(rows[0].imageBase).toBeNull();
    expect(listFiles(CAT_UPLOADS_DIR)).toEqual(['nala-bad111.jpeg']);
  });

  it('reports an image with too many pixels', async () => {
    await put('nala-big111.png', await hugePngBuffer());
    rows = [legacy('a', 'nala-big111.png')];

    const summary = await convertLegacyImages(manager, true);

    expect(summary.failed[0].reason).toContain(
      ImageProcessingErrorCode.TOO_MANY_PIXELS,
    );
    expect(listFiles(CAT_UPLOADS_DIR)).toEqual(['nala-big111.png']);
  });

  it('removes the partial variants and keeps the original when the update fails', async () => {
    await put('nala-old111.jpeg', await jpegBuffer(1400, 700));
    rows = [legacy('a', 'nala-old111.jpeg')];
    failUpdate = true;

    const summary = await convertLegacyImages(manager, true);

    expect(summary.failed).toEqual([
      { id: 'a', file: 'nala-old111.jpeg', reason: 'update failed' },
    ]);
    expect(rows[0].imageBase).toBeNull();
    expect(listFiles(CAT_UPLOADS_DIR)).toEqual(['nala-old111.jpeg']);
  });

  it('keeps a shared original until its last row is converted', async () => {
    await put('shared.jpeg', await jpegBuffer(1400, 700));
    rows = [
      legacy('a', 'shared.jpeg', 'nala'),
      legacy('b', 'shared.jpeg', 'tango'),
    ];

    await convertLegacyImages(manager, true);

    expect(rows.every(({ imageBase }) => imageBase)).toBe(true);
    expect(existsSync(join(CAT_UPLOADS_DIR, 'shared.jpeg'))).toBe(false);
    expect(listFiles(CAT_UPLOADS_DIR)).toHaveLength(12);
  });

  it('does not fail when the original cannot be deleted afterwards', async () => {
    const error = jest.spyOn(Logger.prototype, 'error').mockImplementation();
    const { rm } =
      jest.requireMock<typeof import('node:fs/promises')>('node:fs/promises');
    await put('nala-old111.jpeg', await jpegBuffer(1400, 700));
    rows = [legacy('a', 'nala-old111.jpeg')];
    jest
      .mocked(rm)
      .mockImplementation((path) =>
        String(path).endsWith('.jpeg')
          ? Promise.reject(new Error('EACCES'))
          : Promise.resolve(),
      );

    const summary = await convertLegacyImages(manager, true);

    expect(summary).toMatchObject({ converted: 1, failed: [] });
    expect(error).toHaveBeenCalledTimes(1);
    error.mockRestore();
  });

  it('only lists what it would do without --confirm', async () => {
    const buffer = await jpegBuffer(1400, 700);
    await put('nala-old111.jpeg', buffer);
    rows = [
      legacy('a', 'nala-old111.jpeg'),
      legacy('b', 'gone.jpeg', 'tango'),
      converted('c'),
    ];

    const summary = await convertLegacyImages(manager, false);

    expect(summary).toEqual({
      alreadyConverted: 1,
      converted: 0,
      failed: [],
      pending: [
        {
          id: 'a',
          catSlug: 'nala',
          file: 'nala-old111.jpeg',
          bytes: buffer.length,
        },
        { id: 'b', catSlug: 'tango', file: 'gone.jpeg', bytes: null },
      ],
    });
    expect(rows[0].imageBase).toBeNull();
    expect(listFiles(CAT_UPLOADS_DIR)).toEqual(['nala-old111.jpeg']);
  });
});
