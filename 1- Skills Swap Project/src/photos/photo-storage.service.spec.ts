jest.mock('@nestjs/common', () => ({
  BadRequestException: class BadRequestException extends Error {},
  Injectable: () => (target: Function) => target,
}));

import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { PhotoStorageService } from './photo-storage.service';
import { UploadedPhoto } from './uploaded-photo';

describe('PhotoStorageService', () => {
  const service = new PhotoStorageService();

  it('stores uploaded image bytes using a timestamp and the original extension', async () => {
    const file = {
      originalname: 'avatar.PNG',
      mimetype: 'image/png',
      buffer: Buffer.from('image-bytes'),
    } satisfies UploadedPhoto;

    const filename = await service.savePhoto(file);

    try {
      expect(filename).toMatch(/^\d+\.png$/);
      await expect(
        readFile(join(process.cwd(), 'photo', filename)),
      ).resolves.toEqual(file.buffer);
    } finally {
      await service.deletePhoto(filename);
    }
  });

  it('rejects extensions and MIME types that do not match supported images', async () => {
    const file = {
      originalname: 'avatar.txt',
      mimetype: 'image/png',
      buffer: Buffer.from('not-an-image'),
    } satisfies UploadedPhoto;

    await expect(service.savePhoto(file)).rejects.toThrow(
      'ProfileImage must be a supported image',
    );
  });
});
