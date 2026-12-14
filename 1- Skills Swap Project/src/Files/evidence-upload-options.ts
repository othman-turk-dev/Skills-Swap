import { BadRequestException } from '@nestjs/common';
import type { MulterOptions } from '@nestjs/platform-express/multer/interfaces/multer-options.interface';
import { extname } from 'node:path';

export const EVIDENCE_FILE_TYPES: Record<string, string> = {
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.pdf': 'application/pdf',
};

export const MAX_EVIDENCE_FILE_SIZE = 10 * 1024 * 1024;
export const MAX_EVIDENCE_FILES = 10;

export const evidenceUploadOptions: MulterOptions = {
  limits: {
    fileSize: MAX_EVIDENCE_FILE_SIZE,
    files: MAX_EVIDENCE_FILES,
  },
  fileFilter: (_request, file, callback) => {
    const extension = extname(file.originalname).toLowerCase();
    if (EVIDENCE_FILE_TYPES[extension] !== file.mimetype) {
      callback(
        new BadRequestException(
          'Evidence files must be JPEG, PNG, WebP, or PDF',
        ),
        false,
      );
      return;
    }

    callback(null, true);
  },
};
