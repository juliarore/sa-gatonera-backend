import { readdirSync, rmSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { BadRequestException, ConflictException } from '@nestjs/common';
import sharp from 'sharp';
import { Cat } from '../cats/entities/cat.entity';
import { CatImagesService } from './cat-images.service';
import { CatImage } from './entities/cat-image.entity';
import { CatImageErrorCode } from './enums/cat-image-error-code.enum';
import { ImageProcessingErrorCode } from './enums/image-processing-error-code.enum';
import { CAT_UPLOADS_DIR } from './constants/image-storage.constants';

jest.mock('node:fs/promises', () => {
  const actual = jest.requireActual('node:fs/promises');

  return { ...actual, writeFile: jest.fn(actual.writeFile) };
});

jest.mock('./constants/image-storage.constants', () => ({
  CAT_UPLOADS_DIR: require('node:fs').mkdtempSync(
    require('node:path').join(require('node:os').tmpdir(), 'cat-images-'),
  ),
  IMAGE_NAME_CHARS: 'abcdefghijklmnopqrstuvwxyz0123456789',
}));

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

const solid = (width: number, height: number) =>
  sharp({
    create: { width, height, channels: 3, background: '#336699' },
  });

const files = () => readdirSync(CAT_UPLOADS_DIR).sort();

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
    jest
      .mocked(writeFile)
      .mockImplementation(
        jest.requireActual<typeof import('node:fs/promises')>(
          'node:fs/promises',
        ).writeFile,
      );
    for (const name of files()) {
      rmSync(`${CAT_UPLOADS_DIR}/${name}`);
    }
  });

  afterAll(() => {
    rmSync(CAT_UPLOADS_DIR, { recursive: true, force: true });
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
    const buffer = await solid(700, 1400)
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
      buffer: await solid(600, 400).jpeg().toBuffer(),
    });
    const [row] = images.rows;
    const name = (row.imageBase as string).split('/').pop();

    expect(files()).toEqual([`${name}-480.jpg`, `${name}-480.webp`]);
    expect(dto.imageUrl).toBe(`${row.imageBase}-480.jpg`);
    expect(row.width).toBe(600);
    expect(row.height).toBe(400);
  });

  it('stores a single variant at the original width for a tiny photo', async () => {
    await service.add(CAT_ID, {
      buffer: await solid(300, 200).jpeg().toBuffer(),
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

    expect(files()).toHaveLength(4);
    expect(images.rows[0].imageUrl).toMatch(/-960\.jpg$/);
  });

  it('rejects an animated WebP with ANIMATED_IMAGE', async () => {
    const frames = await Promise.all(
      ['#ff0000', '#0000ff'].map((color) =>
        sharp({
          create: { width: 60, height: 60, channels: 3, background: color },
        })
          .png()
          .toBuffer(),
      ),
    );
    const buffer = await sharp(frames, { join: { animated: true } })
      .webp({ loop: 0, delay: [100, 100] })
      .toBuffer();

    await expectBadRequest(buffer, ImageProcessingErrorCode.ANIMATED_IMAGE);
  });

  it('rejects a corrupt file with CORRUPT_IMAGE', async () => {
    const buffer = Buffer.concat([
      Buffer.from([0xff, 0xd8, 0xff, 0xe0]),
      Buffer.alloc(200, 7),
    ]);

    await expectBadRequest(buffer, ImageProcessingErrorCode.CORRUPT_IMAGE);
  });

  it('rejects an image with too many pixels with TOO_MANY_PIXELS', async () => {
    const buffer = await solid(7000, 6000).png().toBuffer();

    await expectBadRequest(buffer, ImageProcessingErrorCode.TOO_MANY_PIXELS);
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
    const buffer = await solid(1400, 700).jpeg().toBuffer();
    const actual =
      jest.requireActual<typeof import('node:fs/promises')>('node:fs/promises');
    let calls = 0;

    jest.mocked(writeFile).mockImplementation((...args) => {
      calls += 1;
      return calls === 4
        ? Promise.reject(new Error('disk full'))
        : actual.writeFile(...args);
    });

    await expect(service.add(CAT_ID, { buffer })).rejects.toThrow('disk full');

    expect(calls).toBe(4);
    expect(files()).toEqual([]);
    expect(images.rows).toHaveLength(0);
  });

  it('removes every variant when saving the row fails', async () => {
    images.failOnSave = true;

    await expect(
      service.add(CAT_ID, { buffer: await solid(1400, 700).jpeg().toBuffer() }),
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
      .add(CAT_ID, { buffer: await solid(800, 600).jpeg().toBuffer() })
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
      buffer: await solid(800, 600).jpeg().toBuffer(),
    });
    const custom = await service.add(
      CAT_ID,
      { buffer: await solid(800, 600).jpeg().toBuffer() },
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
});
