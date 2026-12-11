import multer from 'multer';
import sharp from 'sharp';

const maxLogoSize = 2 * 1024 * 1024;
const allowedFormats = new Set(['jpeg', 'png', 'webp']);

export const uploadLogo = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: maxLogoSize,
    files: 1,
    fields: 5,
    parts: 7,
    fieldNameSize: 32,
    fieldSize: 4 * 1024,
  },
}).single('logo');

export async function normalizeLogo(file) {
  if (!file) return null;

  const image = sharp(file.buffer, { limitInputPixels: 16_000_000, failOn: 'warning' });
  const { format } = await image.metadata();

  if (!allowedFormats.has(format)) {
    throw new Error('Unsupported organization logo format.');
  }

  return image
    .rotate()
    .resize({ width: 512, height: 512, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 85 })
    .toBuffer();
}
