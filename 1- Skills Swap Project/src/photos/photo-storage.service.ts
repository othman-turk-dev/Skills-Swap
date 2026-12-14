import { BadRequestException, Injectable } from '@nestjs/common';
import { mkdir, open, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import type { UploadedPhoto } from './uploaded-photo';

const IMAGE_TYPES: Record<string, string> = {
  '.gif': 'image/gif',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

@Injectable()
export class PhotoStorageService {
  private readonly photoDirectory = join(process.cwd(), 'photo');

  async savePhoto(file: UploadedPhoto): Promise<string> {
    const extension = file.originalname
      .slice(file.originalname.lastIndexOf('.'))
      .toLowerCase();
    if (!IMAGE_TYPES[extension] || IMAGE_TYPES[extension] !== file.mimetype) {
      throw new BadRequestException('ProfileImage must be a supported image');
    }

    await mkdir(this.photoDirectory, { recursive: true });

    let timestamp = Date.now();
    while (true) {
      const filename = `${timestamp}${extension}`;
      try {
        const handle = await open(join(this.photoDirectory, filename), 'wx');
        try {
          await handle.writeFile(file.buffer);
        } catch (error) {
          await handle.close();
          await unlink(join(this.photoDirectory, filename));
          throw error;
        }
        await handle.close();
        return filename;
      } catch (error) {
        if (
          error instanceof Error &&
          'code' in error &&
          error.code === 'EEXIST'
        ) {
          timestamp += 1;
          continue;
        }
        throw error;
      }
    }
  }

  async deletePhoto(filename: string | null | undefined): Promise<void> {
    if (!filename || !/^\d+\.(gif|jpe?g|png|webp)$/i.test(filename)) {
      return;
    }

    try {
      await unlink(join(this.photoDirectory, filename));
    } catch (error) {
      if (
        error instanceof Error &&
        'code' in error &&
        error.code === 'ENOENT'
      ) {
        return;
      }
      throw error;
    }
  }
}
