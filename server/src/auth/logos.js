import multer from 'multer';
import { maxImageSize, normalizeImage } from '../images.js';

export const uploadLogo = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: maxImageSize,
    files: 1,
    fields: 5,
    parts: 7,
    fieldNameSize: 32,
    fieldSize: 4 * 1024,
  },
}).single('logo');

export function normalizeLogo(file) {
  return normalizeImage(file, { width: 512, height: 512 });
}
