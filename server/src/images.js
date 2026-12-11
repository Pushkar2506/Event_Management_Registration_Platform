import sharp from 'sharp';

export const maxImageSize = 2 * 1024 * 1024;
const supportedFormats = new Set(['jpeg', 'png', 'webp']);

export async function normalizeImage(file, dimensions) {
  if (!file) return null;

  const image = sharp(file.buffer, { limitInputPixels: 16_000_000, failOn: 'warning' });
  const { format } = await image.metadata();
  if (!supportedFormats.has(format)) throw new Error('Unsupported image format.');

  return image
    .rotate()
    .resize({ ...dimensions, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 85 })
    .toBuffer();
}
