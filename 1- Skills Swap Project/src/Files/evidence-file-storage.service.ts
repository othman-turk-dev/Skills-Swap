import { BadRequestException, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { mkdir, open, readFile, unlink } from 'node:fs/promises';
import { extname, join } from 'node:path';
import {
  EVIDENCE_FILE_TYPES,
  MAX_EVIDENCE_FILE_SIZE,
} from './evidence-upload-options';
import type { UploadedEvidenceFile } from './uploaded-evidence-file';

export interface StoredEvidenceFile {
  fileName: string;
  fileUrl: string;
}

export interface EvidenceFileContent {
  mimeType: string;
  data: Buffer;
}

@Injectable()
export class EvidenceFileStorageService {
  private readonly filesDirectory: string = join(process.cwd(), 'Files');

  async saveFile(file: UploadedEvidenceFile): Promise<StoredEvidenceFile> {
    const extension = extname(file.originalname).toLowerCase();
    if (
      EVIDENCE_FILE_TYPES[extension] !== file.mimetype ||
      file.buffer.byteLength > MAX_EVIDENCE_FILE_SIZE ||
      !this.hasValidFileSignature(extension, file.buffer)
    ) {
      throw new BadRequestException('Unsupported evidence file');
    }

    await mkdir(this.filesDirectory, { recursive: true });

    const fileName = `${randomUUID()}${extension}`;
    const filePath = join(this.filesDirectory, fileName);
    let handle;

    try {
      handle = await open(filePath, 'wx');
      await handle.writeFile(file.buffer);
      await handle.close();
    } catch (error) {
      const cleanupErrors: unknown[] = [];

      if (handle) {
        try {
          await handle.close();
        } catch (closeError) {
          cleanupErrors.push(closeError);
        }

        try {
          await unlink(filePath);
        } catch (cleanupError) {
          if (!this.isMissingFileError(cleanupError)) {
            cleanupErrors.push(cleanupError);
          }
        }
      }

      if (cleanupErrors.length > 0) {
        throw new AggregateError(
          [error, ...cleanupErrors],
          'Failed to store evidence file and clean up its partial file',
        );
      }

      throw error;
    }

    return {
      fileName,
      fileUrl: `/Files/${fileName}`,
    };
  }

  async deleteFile(fileName: string): Promise<void> {
    if (!/^[\da-f-]+\.(jpe?g|png|webp|pdf)$/i.test(fileName)) {
      throw new Error('Invalid stored evidence filename');
    }

    try {
      await unlink(join(this.filesDirectory, fileName));
    } catch (error) {
      if (this.isMissingFileError(error)) {
        return;
      }
      throw error;
    }
  }

  async readFile(fileName: string): Promise<EvidenceFileContent> {
    if (!/^[\da-f-]+\.(jpe?g|png|webp|pdf)$/i.test(fileName)) {
      throw new Error('Invalid stored evidence filename');
    }

    const extension = extname(fileName).toLowerCase();
    const mimeType = EVIDENCE_FILE_TYPES[extension];
    if (!mimeType) {
      throw new Error('Unsupported stored evidence file type');
    }

    return {
      mimeType,
      data: await readFile(join(this.filesDirectory, fileName)),
    };
  }

  private isMissingFileError(error: unknown): boolean {
    return error instanceof Error && 'code' in error && error.code === 'ENOENT';
  }

  private hasValidFileSignature(extension: string, buffer: Buffer): boolean {
    switch (extension) {
      case '.jpg':
      case '.jpeg':
        return (
          buffer.length >= 3 &&
          buffer.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))
        );
      case '.png':
        return (
          buffer.length >= 8 &&
          buffer.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))
        );
      case '.webp':
        return (
          buffer.length >= 12 &&
          buffer.toString('ascii', 0, 4) === 'RIFF' &&
          buffer.toString('ascii', 8, 12) === 'WEBP'
        );
      case '.pdf':
        return buffer.length >= 5 && buffer.toString('ascii', 0, 5) === '%PDF-';
      default:
        return false;
    }
  }
}
