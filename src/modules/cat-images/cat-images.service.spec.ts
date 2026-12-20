import { rm, writeFile } from 'node:fs/promises';
import {
  BadRequestException,
  ConflictException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import sharp from 'sharp';
import {
  actualWriteFile,
  restoreFsPromises,
} from '../../../test/helpers/fs-mocks';
import {
  animatedWebpBuffer,
  corruptJpegBuffer,
  hugePngBuffer,
  solidImage,
  variantNames,
} from '../../../test/helpers/image-fixtures';
import {
  emptyDir,
  listFiles,
  removeDir,
  touchFiles,
} from '../../../test/helpers/temp-uploads';
import { Cat } from '../cats/entities/cat.entity';
import { CatImagesService } from './cat-images.service';
import { CatImage } from './entities/cat-image.entity';
import { CatImageErrorCode } from './enums/cat-image-error-code.enum';
import { ImageProcessingErrorCode } from './enums/image-processing-error-code.enum';
import { CAT_UPLOADS_DIR } from './constants/image-storage.constants';

jest.mock('node:fs/promises', () =>
  require('../../../test/helpers/fs-mocks').spyableFsPromises(),
);

jest.mock('./constants/image-storage.constants', () =>
  require('../../../test/helpers/temp-uploads').tempStorageConstants(
    'cat-images',
    jest.requireActual('./constants/image-storage.constants'),
  ),
);

const CAT_ID = '11111111-1111-4111-8111-111111111111';

class FakeImages {
  rows: CatImage[] = [];
  failOnSave = false;

  find({ where }: { where: { catId: string } }) {
    return Promise.resolve(
      this.rows
        .filter((row) => row.catId === where.catId)
        .sort((a, b) => a.displayOrder - b.displayOrder),
    );
  }

  delete(id: string) {
    this.rows = this.rows.filter((row) => row.id !== id);
    return Promise.resolve();
  }

  update(
    criteria: string | { catId: string },
    data: { displayOrder: number | (() => string) },
  ) {
    if (typeof criteria === 'string') {
      const row = this.rows.find(({ id }) => id === criteria);

      if (row && typeof data.displayOrder === 'number') {
        row.displayOrder = data.displayOrder;
      }
    } else {
      this.rows
        .filter(({ catId }) => catId === criteria.catId)
        .forEach((row) => (row.displayOrder += 1000));
    }

    return Promise.resolve();
  }

  create(data: Partial<CatImage>) {
    return Object.assign(new CatImage(), data);
  }

  save(image: CatImage) {
    if (this.failOnSave) {
      return Promise.reject(new Error('save failed'));
    }

    image.id = `image-${this.rows.length + 1}`;
    this.rows.push(image);
    return Promise.resolve(image);
  }
}

const files = () => listFiles(CAT_UPLOADS_DIR);
const touch = (...names: string[]) => touchFiles(CAT_UPLOADS_DIR, ...names);

describe('CatImagesService.add', () => {
  let images: FakeImages;
  let service: CatImagesService;

  beforeEach(() => {
    images = new FakeImages();
    const cat = Object.assign(new Cat(), {
      id: CAT_ID,
      slug: 'nala',
      name: 'Nala',
    });
    const cats = { findOne: () => Promise.resolve(cat) };
    const manager = {
      getRepository: (entity: unknown) => (entity === Cat ? cats : images),
      transaction: <T>(work: (manager: unknown) => Promise<T>) => work(manager),
    };

    service = new CatImagesService(cats as never, { manager } as never);
  });

  afterEach(() => {
    restoreFsPromises();
    emptyDir(CAT_UPLOADS_DIR);
  });

  afterAll(() => {
    removeDir(CAT_UPLOADS_DIR);
  });

  async function expectBadRequest(
    buffer: Buffer,
    code: ImageProcessingErrorCode,
  ) {
    const error = await service.add(CAT_ID, { buffer }).then(
      () => undefined,
      (reason: unknown) => reason,
    );

    expect(error).toBeInstanceOf(BadRequestException);
    expect((error as BadRequestException).getResponse()).toMatchObject({
      statusCode: 400,
      code,
    });
    expect(files()).toEqual([]);
    expect(images.rows).toHaveLength(0);
  }

  it('stores every variant and fills the new columns for a JPG with EXIF', async () => {
    const buffer = await solidImage(700, 1400)
      .jpeg()
      .withExif({ IFD0: { Orientation: '6' } })
      .withMetadata({ orientation: 6 })
      .toBuffer();

    const dto = await service.add(CAT_ID, { buffer });
    const [row] = images.rows;
    const base = row.imageBase as string;

    expect(base).toMatch(/^\/uploads\/cats\/nala-[a-z0-9]{6}$/);
    expect(row.width).toBe(1400);
    expect(row.height).toBe(700);
    expect(row.imageUrl).toBe(`${base}-1272.jpg`);
    expect(dto).toEqual({
      id: row.id,
      imageUrl: `${base}-1272.jpg`,
      imageBase: base,
      width: 1400,
      height: 700,
      altText: 'Fotografia de Nala',
      displayOrder: 1,
    });

    const name = base.split('/').pop();

    expect(files()).toEqual(
      [480, 960, 1272]
        .flatMap((width) => [`${name}-${width}.jpg`, `${name}-${width}.webp`])
        .sort(),
    );
  });

  it('writes fewer variants for a small photo and points image_url to the largest JPG', async () => {
    const dto = await service.add(CAT_ID, {
      buffer: await solidImage(600, 400).jpeg().toBuffer(),
    });
    const [row] = images.rows;
    const name = (row.imageBase as string).split('/').pop();

    expect(files()).toEqual(variantNames(name as string, [480, 600]));
    expect(dto.imageUrl).toBe(`${row.imageBase}-600.jpg`);
    expect(row.width).toBe(600);
    expect(row.height).toBe(400);
  });

  it('stores a single variant at the original width for a tiny photo', async () => {
    await service.add(CAT_ID, {
      buffer: await solidImage(300, 200).jpeg().toBuffer(),
    });
    const [row] = images.rows;

    expect(row.imageUrl).toBe(`${row.imageBase}-300.jpg`);
    expect(files()).toHaveLength(2);
  });

  it('accepts a PNG with transparency', async () => {
    const buffer = await sharp({
      create: {
        width: 1000,
        height: 600,
        channels: 4,
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      },
    })
      .png()
      .toBuffer();

    await service.add(CAT_ID, { buffer });

    expect(files()).toHaveLength(6);
    expect(images.rows[0].imageUrl).toMatch(/-1000\.jpg$/);
  });

  it('rejects an animated WebP with ANIMATED_IMAGE', async () => {
    await expectBadRequest(
      await animatedWebpBuffer(),
      ImageProcessingErrorCode.ANIMATED_IMAGE,
    );
  });

  it('rejects a corrupt file with CORRUPT_IMAGE', async () => {
    await expectBadRequest(
      corruptJpegBuffer(),
      ImageProcessingErrorCode.CORRUPT_IMAGE,
    );
  });

  it('rejects an image with too many pixels with TOO_MANY_PIXELS', async () => {
    await expectBadRequest(
      await hugePngBuffer(),
      ImageProcessingErrorCode.TOO_MANY_PIXELS,
    );
  });

  it('rejects an unsupported type with UNSUPPORTED_TYPE', async () => {
    await expectBadRequest(
      Buffer.from('plain text'),
      ImageProcessingErrorCode.UNSUPPORTED_TYPE,
    );
  });

  it('requires a file', async () => {
    await expect(service.add(CAT_ID, undefined)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('removes the written variants when a write fails halfway', async () => {
    const buffer = await solidImage(1400, 700).jpeg().toBuffer();
    let calls = 0;

    jest.mocked(writeFile).mockImplementation((...args) => {
      calls += 1;
      return calls === 4
        ? Promise.reject(new Error('disk full'))
        : actualWriteFile(...args);
    });

    await expect(service.add(CAT_ID, { buffer })).rejects.toThrow('disk full');

    expect(calls).toBe(4);
    expect(files()).toEqual([]);
    expect(images.rows).toHaveLength(0);
  });

  it('keeps the original error when the cleanup also fails', async () => {
    const error = jest.spyOn(Logger.prototype, 'error').mockImplementation();
    const buffer = await solidImage(1400, 700).jpeg().toBuffer();
    let calls = 0;

    jest.mocked(writeFile).mockImplementation((...args) => {
      calls += 1;
      return calls === 4
        ? Promise.reject(new Error('disk full'))
        : actualWriteFile(...args);
    });
    jest.mocked(rm).mockRejectedValue(new Error('EACCES'));

    await expect(service.add(CAT_ID, { buffer })).rejects.toThrow('disk full');

    expect(error).toHaveBeenCalledTimes(3);
    error.mockRestore();
  });

  it('removes every variant when saving the row fails', async () => {
    images.failOnSave = true;

    await expect(
      service.add(CAT_ID, {
        buffer: await solidImage(1400, 700).jpeg().toBuffer(),
      }),
    ).rejects.toThrow('save failed');

    expect(files()).toEqual([]);
  });

  it('keeps the limit of 8 photos', async () => {
    images.rows = Array.from({ length: 8 }, (_, index) =>
      Object.assign(new CatImage(), {
        id: `old-${index}`,
        catId: CAT_ID,
        displayOrder: index + 1,
        imageUrl: `/uploads/cats/old-${index}.jpeg`,
        imageBase: null,
      }),
    );

    const error = await service
      .add(CAT_ID, { buffer: await solidImage(800, 600).jpeg().toBuffer() })
      .catch((reason: unknown) => reason);

    expect(error).toBeInstanceOf(ConflictException);
    expect((error as ConflictException).getResponse()).toMatchObject({
      code: CatImageErrorCode.IMAGE_LIMIT_REACHED,
    });
    expect(files()).toEqual([]);
    expect(images.rows).toHaveLength(8);
  });

  it('numbers new photos after legacy rows and keeps the alt text rules', async () => {
    images.rows = [1, 2].map((order) =>
      Object.assign(new CatImage(), {
        id: `old-${order}`,
        catId: CAT_ID,
        displayOrder: order,
        imageUrl: `/uploads/cats/old-${order}.jpeg`,
        imageBase: null,
        width: null,
        height: null,
      }),
    );

    const generated = await service.add(CAT_ID, {
      buffer: await solidImage(800, 600).jpeg().toBuffer(),
    });
    const custom = await service.add(
      CAT_ID,
      { buffer: await solidImage(800, 600).jpeg().toBuffer() },
      'Nala dormint al sofà',
    );

    expect(generated).toMatchObject({
      displayOrder: 3,
      altText: 'Fotografia de Nala (3)',
    });
    expect(custom).toMatchObject({
      displayOrder: 4,
      altText: 'Nala dormint al sofà',
    });
    expect(images.rows[0].imageBase).toBeNull();
  });

  describe('remove', () => {
    const row = (id: string, displayOrder: number, base: string | null) =>
      Object.assign(new CatImage(), {
        id,
        catId: CAT_ID,
        displayOrder,
        imageBase: base && `/uploads/cats/${base}`,
        imageUrl: base
          ? `/uploads/cats/${base}-1272.jpg`
          : `/uploads/cats/${id}.jpeg`,
      });

    it('deletes the six variants of a converted photo and reorders the rest', async () => {
      images.rows = [
        row('a', 1, 'nala-aaaaaa'),
        row('b', 2, 'nala-bbbbbb'),
        row('c', 3, 'nala-cccccc'),
      ];
      touch(
        ...variantNames('nala-aaaaaa'),
        ...variantNames('nala-bbbbbb'),
        ...variantNames('nala-cccccc'),
      );

      await service.remove(CAT_ID, 'b');

      expect(files()).toEqual(
        [...variantNames('nala-aaaaaa'), ...variantNames('nala-cccccc')].sort(),
      );
      expect(
        images.rows.map(({ id, displayOrder }) => [id, displayOrder]),
      ).toEqual([
        ['a', 1],
        ['c', 2],
      ]);
    });

    it('deletes only the original of a legacy photo', async () => {
      images.rows = [row('old', 1, null)];
      touch('old.jpeg', 'old-480.jpg');

      await service.remove(CAT_ID, 'old');

      expect(files()).toEqual(['old-480.jpg']);
      expect(images.rows).toHaveLength(0);
    });

    it('succeeds when the files no longer exist', async () => {
      images.rows = [row('a', 1, 'nala-aaaaaa')];

      await expect(service.remove(CAT_ID, 'a')).resolves.toBeUndefined();
      expect(images.rows).toHaveLength(0);
    });

    it('does not fail the request when a file cannot be deleted', async () => {
      const error = jest.spyOn(Logger.prototype, 'error').mockImplementation();
      images.rows = [row('a', 1, 'nala-aaaaaa')];
      touch(...variantNames('nala-aaaaaa'));
      jest.mocked(rm).mockRejectedValue(new Error('EACCES'));

      await expect(service.remove(CAT_ID, 'a')).resolves.toBeUndefined();

      expect(images.rows).toHaveLength(0);
      expect(error).toHaveBeenCalledTimes(6);
      error.mockRestore();
    });

    it('keeps the photo and its files when the image does not exist', async () => {
      images.rows = [row('a', 1, 'nala-aaaaaa')];
      touch(...variantNames('nala-aaaaaa'));

      await expect(service.remove(CAT_ID, 'missing')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(files()).toEqual(variantNames('nala-aaaaaa'));
    });
  });
});
