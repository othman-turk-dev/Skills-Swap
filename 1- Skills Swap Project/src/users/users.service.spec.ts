jest.mock('@nestjs/common', () => ({
  Injectable: () => (target: Function) => target,
  NotFoundException: class NotFoundException extends Error {},
}));
jest.mock('@nestjs/typeorm', () => ({
  InjectRepository: () => () => undefined,
}));

import { IsNull, Repository } from 'typeorm';
import { Governorate } from '../governorates/entity/governorates.entity';
import { UploadedPhoto } from '../photos/uploaded-photo';
import { UserSocialLink } from '../user-social-links/entity/user-social-links.entity';
import { User } from './entity/users.entity';
import { UsersService } from './users.service';

describe('UsersService', () => {
  let service: UsersService;
  const usersRepository = {
    findOne: jest.fn(),
    update: jest.fn(),
    save: jest.fn(),
  };
  const userSocialLinksRepository = {
    find: jest.fn(),
  };
  const governoratesRepository = {
    findOneBy: jest.fn(),
  };
  const photos = {
    savePhoto: jest.fn(),
    deletePhoto: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    service = new UsersService(
      usersRepository as unknown as Repository<User>,
      userSocialLinksRepository as unknown as Repository<UserSocialLink>,
      governoratesRepository as unknown as Repository<Governorate>,
      photos as never,
    );
  });

  it('soft-deletes the account and removes its profile photo', async () => {
    usersRepository.findOne.mockResolvedValue({
      id: 21,
      profileImage: '1700000000000.jpg',
    });
    usersRepository.update.mockResolvedValue({ affected: 1 });

    const result = await service.deleteMyAccount(21);

    expect(usersRepository.findOne).toHaveBeenCalledWith({
      where: { id: 21, deletedAt: IsNull() },
      select: { id: true, profileImage: true },
    });
    expect(usersRepository.update).toHaveBeenCalledWith(
      { id: 21, deletedAt: IsNull() },
      { deletedAt: expect.any(Date) },
    );
    expect(photos.deletePhoto).toHaveBeenCalledWith('1700000000000.jpg');
    expect(result).toEqual({ message: 'Account deleted successfully' });
  });

  it('rejects accounts that do not exist or are already deleted', async () => {
    usersRepository.findOne.mockResolvedValue(null);
    usersRepository.update.mockResolvedValue({ affected: 0 });

    await expect(service.deleteMyAccount(21)).rejects.toThrow(
      'User not found or already deleted',
    );
    expect(photos.deletePhoto).not.toHaveBeenCalled();
  });

  it('stores the generated filename and removes the replaced profile photo', async () => {
    const user = {
      id: 21,
      fullName: 'Test User',
      profileImage: '1699999999999.jpg',
      bio: null,
      address: null,
      governorate: { id: 8, name: 'Capital' },
    };
    usersRepository.findOne.mockResolvedValue(user);
    photos.savePhoto.mockResolvedValue('1700000000000.png');
    usersRepository.save.mockImplementation(async (updatedUser) => updatedUser);

    const dto = {};
    const file = {
      originalname: 'new-photo.png',
      mimetype: 'image/png',
      buffer: Buffer.from('image'),
    } satisfies UploadedPhoto;
    const result = await service.updateMyProfile(21, dto, file);

    expect(dto).toEqual({});
    expect(user.profileImage).toBe('1700000000000.png');
    expect(photos.deletePhoto).toHaveBeenCalledWith('1699999999999.jpg');
    expect(result.profileImage).toBe('1700000000000.png');
  });

  it('removes a newly uploaded photo when saving the profile fails', async () => {
    usersRepository.findOne.mockResolvedValue({
      id: 21,
      fullName: 'Test User',
      profileImage: null,
      bio: null,
      address: null,
      governorate: { id: 8, name: 'Capital' },
    });
    photos.savePhoto.mockResolvedValue('1700000000000.png');
    usersRepository.save.mockRejectedValue(new Error('database unavailable'));

    await expect(
      service.updateMyProfile(
        21,
        {},
        {
          originalname: 'new-photo.png',
          mimetype: 'image/png',
          buffer: Buffer.from('image'),
        },
      ),
    ).rejects.toThrow('database unavailable');

    expect(photos.deletePhoto).toHaveBeenCalledWith('1700000000000.png');
  });

  it('returns only the authenticated user social links using entity fields', async () => {
    userSocialLinksRepository.find.mockResolvedValue([
      { platform: 'Website', url: 'https://example.com' },
      { platform: 'GitHub', url: 'https://github.com/example' },
    ]);

    const result = await service.getMySocialLinks(21);

    expect(userSocialLinksRepository.find).toHaveBeenCalledWith({
      where: { user: { id: 21 } },
      select: { platform: true, url: true },
    });
    expect(result).toEqual([
      { platform: 'Website', url: 'https://example.com' },
      { platform: 'GitHub', url: 'https://github.com/example' },
    ]);
  });

  it('returns an empty list when the user has no social links', async () => {
    userSocialLinksRepository.find.mockResolvedValue([]);

    await expect(service.getMySocialLinks(21)).resolves.toEqual([]);
  });
});
