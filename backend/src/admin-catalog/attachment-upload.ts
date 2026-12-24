import { BadRequestException } from '@nestjs/common';
import { memoryStorage } from 'multer';
import { IMAGE_ALLOWED_MIME } from '../uploads/image-upload';

export const ATTACHMENT_MAX_BYTES = 64 * 1024 * 1024;
export function recordingFormat(file: {
  originalname: string;
  mimetype: string;
}) {
  const { originalname, mimetype } = file;
  const binary = mimetype === 'application/octet-stream';
  if (
    /\.mp3$/i.test(originalname) &&
    (binary || ['audio/mpeg', 'audio/mp3', 'audio/x-mp3'].includes(mimetype))
  ) {
    return 'mp3';
  }
  if (
    /\.(mp4|m4a)$/i.test(originalname) &&
    (binary || ['audio/mp4', 'video/mp4', 'audio/x-m4a'].includes(mimetype))
  ) {
    return 'mp4';
  }
  return null;
}

export const attachmentMulterOptions = {
  storage: memoryStorage(),
  limits: {
    fileSize: ATTACHMENT_MAX_BYTES,
    files: 1,
    fields: 2,
    fieldSize: 2048,
  },
  fileFilter: (
    _req: unknown,
    file: Express.Multer.File,
    cb: (error: Error | null, accept: boolean) => void,
  ) => {
    if (
      recordingFormat(file) ||
      (IMAGE_ALLOWED_MIME.has(file.mimetype) &&
        !/\.(mp3|mp4|m4a)$/i.test(file.originalname))
    ) {
      return cb(null, true);
    }
    cb(
      new BadRequestException('فقط تصویر یا ضبط MP3، MP4 یا M4A مجاز است.'),
      false,
    );
  },
};
