import sharp from 'sharp';
import { ImageProcessingErrorCode } from '../enums/image-processing-error-code.enum';
import { ImageProcessingError } from './image-processing-error';
import { processImage } from './process-image';

const solid = (
  width: number,
  height: number,
  background: sharp.Color = '#336699',
) => sharp({ create: { width, height, channels: 3, background } });

const noisy = (width: number, height: number) =>
  sharp({
    create: {
      width,
      height,
      channels: 3,
      background: '#808080',
      noise: { type: 'gaussian', mean: 128, sigma: 60 },
    },
  });

const jpeg = (width: number, height: number) =>
  solid(width, height).jpeg().toBuffer();

async function expectProcessingError(
  promise: Promise<unknown>,
  code: ImageProcessingErrorCode,
) {
  const error = await promise.then(
    () => undefined,
    (reason: unknown) => reason,
  );

  expect(error).toBeInstanceOf(ImageProcessingError);
  expect((error as ImageProcessingError).code).toBe(code);
}

describe('processImage', () => {
  it('creates WebP and JPG variants for every width that fits', async () => {
    const result = await processImage(await jpeg(1400, 700));

    expect(result.width).toBe(1400);
    expect(result.height).toBe(700);
    expect(
      result.variants.map(({ width, format }) => `${width}.${format}`),
    ).toEqual([
      '480.webp',
      '480.jpg',
      '960.webp',
      '960.jpg',
      '1272.webp',
      '1272.jpg',
    ]);

    for (const variant of result.variants) {
      const metadata = await sharp(variant.buffer).metadata();

      expect(metadata.width).toBe(variant.width);
      expect(metadata.format).toBe(variant.format === 'jpg' ? 'jpeg' : 'webp');
      expect(metadata.height).toBe(Math.round(variant.width / 2));
    }
  });

  it('never enlarges: it drops the widths greater than the original', async () => {
    const result = await processImage(await jpeg(700, 500));

    expect(result.variants.map(({ width }) => width)).toEqual([480, 480]);
  });

  it('keeps the original width when it is narrower than every variant', async () => {
    const result = await processImage(await jpeg(300, 200));

    expect(result.variants.map(({ width }) => width)).toEqual([300, 300]);
    expect(result.width).toBe(300);
  });

  it('applies the EXIF orientation and reports the oriented size', async () => {
    const source = await solid(600, 300)
      .jpeg()
      .withExif({ IFD0: { Orientation: '6' } })
      .withMetadata({ orientation: 6 })
      .toBuffer();

    expect((await sharp(source).metadata()).orientation).toBe(6);

    const result = await processImage(source);

    expect(result.width).toBe(300);
    expect(result.height).toBe(600);
    expect(result.variants.map(({ width }) => width)).toEqual([300, 300]);

    const metadata = await sharp(result.variants[0].buffer).metadata();

    expect(metadata.width).toBe(300);
    expect(metadata.height).toBe(600);
    expect(metadata.orientation ?? 1).toBe(1);
  });

  it('removes every metadata block, GPS included', async () => {
    const source = await solid(1000, 800)
      .jpeg()
      .withExif({
        IFD0: { Orientation: '3' },
        IFD3: {
          GPSLatitudeRef: 'N',
          GPSLatitude: '41/1 23/1 0/1',
          GPSLongitudeRef: 'E',
          GPSLongitude: '2/1 10/1 0/1',
        },
      })
      .withMetadata({ orientation: 3 })
      .toBuffer();

    expect((await sharp(source).metadata()).exif).toBeDefined();

    const result = await processImage(source);

    for (const variant of result.variants) {
      const metadata = await sharp(variant.buffer).metadata();

      expect(metadata.exif).toBeUndefined();
      expect(metadata.icc).toBeUndefined();
      expect(metadata.xmp).toBeUndefined();
      expect(metadata.iptc).toBeUndefined();
    }
  });

  it('keeps the alpha channel in WebP and flattens the JPG on white', async () => {
    const source = await sharp({
      create: {
        width: 1000,
        height: 600,
        channels: 4,
        background: { r: 255, g: 0, b: 0, alpha: 0 },
      },
    })
      .png()
      .toBuffer();

    const result = await processImage(source);
    const webp = result.variants.find(({ format }) => format === 'webp')!;
    const jpg = result.variants.find(({ format }) => format === 'jpg')!;

    expect((await sharp(webp.buffer).metadata()).hasAlpha).toBe(true);

    const webpPixel = await sharp(webp.buffer).raw().toBuffer();

    expect(webpPixel[3]).toBe(0);

    const jpgMetadata = await sharp(jpg.buffer).metadata();
    const { data } = await sharp(jpg.buffer)
      .raw()
      .toBuffer({ resolveWithObject: true });

    expect(jpgMetadata.hasAlpha).toBe(false);
    expect(data[0]).toBeGreaterThan(245);
    expect(data[1]).toBeGreaterThan(245);
    expect(data[2]).toBeGreaterThan(245);
  });

  it('rejects an image above the pixel limit', async () => {
    await expectProcessingError(
      processImage(await jpeg(400, 300), { maxPixels: 100_000 }),
      ImageProcessingErrorCode.TOO_MANY_PIXELS,
    );
  });

  it('accepts an image exactly at the pixel limit', async () => {
    const result = await processImage(await jpeg(400, 250), {
      maxPixels: 100_000,
    });

    expect(result.variants.length).toBeGreaterThan(0);
  });

  it('rejects an animated WebP', async () => {
    const frames = await Promise.all(
      ['#ff0000', '#0000ff'].map((color) =>
        solid(100, 100, color).png().toBuffer(),
      ),
    );
    const animated = await sharp(frames, { join: { animated: true } })
      .webp({ loop: 0, delay: [100, 100] })
      .toBuffer();

    expect((await sharp(animated).metadata()).pages).toBe(2);

    await expectProcessingError(
      processImage(animated),
      ImageProcessingErrorCode.ANIMATED_IMAGE,
    );
  });

  it('rejects a truncated file', async () => {
    const source = await noisy(800, 800).jpeg().toBuffer();

    await expectProcessingError(
      processImage(source.subarray(0, Math.floor(source.length / 2))),
      ImageProcessingErrorCode.CORRUPT_IMAGE,
    );
  });

  it('rejects a file with a valid signature and garbage inside', async () => {
    const garbage = Buffer.concat([
      Buffer.from([0xff, 0xd8, 0xff, 0xe0]),
      Buffer.alloc(200, 7),
    ]);

    await expectProcessingError(
      processImage(garbage),
      ImageProcessingErrorCode.CORRUPT_IMAGE,
    );
  });

  it('rejects a file that is not a supported image', async () => {
    await expectProcessingError(
      processImage(Buffer.from('not an image at all')),
      ImageProcessingErrorCode.UNSUPPORTED_TYPE,
    );
    await expectProcessingError(
      processImage(await solid(50, 50).gif().toBuffer()),
      ImageProcessingErrorCode.UNSUPPORTED_TYPE,
    );
  });

  it('processes concurrent calls one after another', async () => {
    const heavy = await noisy(3000, 2000).jpeg().toBuffer();
    const light = await jpeg(60, 60);
    const finished: string[] = [];

    await Promise.all([
      processImage(heavy).then(() => finished.push('heavy')),
      processImage(light).then(() => finished.push('light')),
    ]);

    expect(finished).toEqual(['heavy', 'light']);
  });
});
