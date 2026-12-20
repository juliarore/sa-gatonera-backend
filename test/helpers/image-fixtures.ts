import sharp from 'sharp';

export const solidImage = (
  width: number,
  height: number,
  background: sharp.Color = '#336699',
) => sharp({ create: { width, height, channels: 3, background } });

export const noisyImage = (width: number, height: number) =>
  sharp({
    create: {
      width,
      height,
      channels: 3,
      background: '#808080',
      noise: { type: 'gaussian', mean: 128, sigma: 60 },
    },
  });

export const jpegBuffer = (width: number, height: number) =>
  solidImage(width, height).jpeg().toBuffer();

export async function animatedWebpBuffer(): Promise<Buffer> {
  const frames = await Promise.all(
    ['#ff0000', '#0000ff'].map((color) =>
      solidImage(60, 60, color).png().toBuffer(),
    ),
  );

  return sharp(frames, { join: { animated: true } })
    .webp({ loop: 0, delay: [100, 100] })
    .toBuffer();
}

export const variantNames = (
  base: string,
  widths: number[] = [480, 960, 1272],
) =>
  widths
    .flatMap((width) => [`${base}-${width}.jpg`, `${base}-${width}.webp`])
    .sort();

export const convertedImage = (base: string) => ({
  imageBase: `/uploads/cats/${base}`,
  imageUrl: `/uploads/cats/${base}-1272.jpg`,
});

export const legacyImage = (name: string) => ({
  imageBase: null,
  imageUrl: `/uploads/cats/${name}`,
});

export const corruptJpegBuffer = () =>
  Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(200, 7)]);

export const hugePngBuffer = () => solidImage(7000, 6000).png().toBuffer();
