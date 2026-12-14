jest.mock('@nestjs/common', () => ({
  BadRequestException: class BadRequestException extends Error {},
  ConflictException: class ConflictException extends Error {},
  Injectable: () => (target: Function) => target,
  InternalServerErrorException: class InternalServerErrorException extends Error {},
  UnauthorizedException: class UnauthorizedException extends Error {},
}));
jest.mock('@nestjs/config', () => ({ ConfigService: class ConfigService {} }));
jest.mock('@nestjs/jwt', () => ({ JwtService: class JwtService {} }));
jest.mock('@nestjs/typeorm', () => ({
  InjectRepository: () => () => undefined,
}));

import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { DataSource, Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { Governorate } from '../governorates/entity/governorates.entity';
import { Language } from '../languages/entity/languages.entity';
import { Review } from '../reviews/entity/reviews.entity';
import { Skill } from '../skills/entitiy/skills.entity';
import {
  ExperienceLevel,
  TransactionType,
  UserStatus,
} from '../tools/enums/enums';
import { BalanceTransaction } from '../balance-transactions/entities/balance-transaction.entity';
import { UserLanguage } from '../user-languages/entity/user-languages.entity';
import { UserSkill } from '../user-skills/entity/user-skills.entity';
import { UserSocialLink } from '../user-social-links/entity/user-social-links.entity';
import { PhotoStorageService } from '../photos/photo-storage.service';
import type { UploadedPhoto } from '../photos/uploaded-photo';
import { User } from '../users/entity/users.entity';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

describe('AuthService', () => {
  let service: AuthService;
  const userRepository = {
    exists: jest.fn(),
    findOne: jest.fn(),
  };
  const governorateRepository = { findOneBy: jest.fn() };
  const ratingQueryBuilder = {
    innerJoin: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    getRawOne: jest.fn(),
  };
  const reviewRepository = {
    createQueryBuilder: jest.fn(() => ratingQueryBuilder),
  };

  const userWriteRepository = {
    create: jest.fn((value) => value),
    save: jest.fn(async (value) => ({ ...value, id: 21 })),
  };
  const userSkillWriteRepository = {
    create: jest.fn((value) => value),
    save: jest.fn(async (value) => value),
  };
  const userLanguageWriteRepository = {
    create: jest.fn((value) => value),
    save: jest.fn(async (value) => value),
  };
  const userSocialLinkWriteRepository = {
    create: jest.fn((value) => value),
    save: jest.fn(async (value) => value),
  };
  const balanceTransactionWriteRepository = {
    create: jest.fn((value) => value),
    save: jest.fn(async (value) => value),
  };
  const skillRepository = { create: jest.fn((value) => value) };
  const languageRepository = { create: jest.fn((value) => value) };

  const transactionRepositories = new Map<Function, object>([
    [User, userWriteRepository],
    [Skill, skillRepository],
    [Language, languageRepository],
    [UserSkill, userSkillWriteRepository],
    [UserLanguage, userLanguageWriteRepository],
    [UserSocialLink, userSocialLinkWriteRepository],
    [BalanceTransaction, balanceTransactionWriteRepository],
  ]);
  const manager = {
    getRepository: jest.fn((entity: Function) =>
      transactionRepositories.get(entity),
    ),
  };
  const dataSource = {
    transaction: jest.fn(
      async (
        callback: (transactionManager: typeof manager) => Promise<unknown>,
      ) => callback(manager),
    ),
  };
  const jwtService = { signAsync: jest.fn().mockResolvedValue('jwt-token') };
  const photos = {
    savePhoto: jest.fn(),
    deletePhoto: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    userRepository.exists.mockResolvedValue(false);
    userRepository.findOne.mockReset();
    governorateRepository.findOneBy.mockResolvedValue({ id: 8 });
    ratingQueryBuilder.getRawOne.mockResolvedValue({ averageRating: '4.50' });

    service = new AuthService(
      userRepository as unknown as Repository<User>,
      governorateRepository as unknown as Repository<Governorate>,
      reviewRepository as unknown as Repository<Review>,
      dataSource as unknown as DataSource,
      {
        get: jest.fn().mockReturnValue('3'),
        getOrThrow: jest.fn().mockReturnValue('18000'),
      } as unknown as ConfigService,
      jwtService as unknown as JwtService,
      photos as unknown as PhotoStorageService,
    );
  });

  it('creates the account, relations, signup bonus, and JWT atomically', async () => {
    const input: RegisterDto = {
      FullName: 'Test User',
      PhoneNumber: '123456789',
      Password: 'secure-password',
      GovernorateId: 8,
      SeekSkills: [
        { SkillId: 1, ExperienceLevel: ExperienceLevel.Intermediate },
      ],
      OfferSkills: [
        {
          SkillId: 2,
          ExperienceLevel: ExperienceLevel.Expert,
          HourlyRate: 25,
        },
      ],
      LanguageIds: [4],
      SocialLinks: [{ Platform: 'Website', Url: 'https://example.com' }],
    };

    const result = await service.register(input);

    expect(dataSource.transaction).toHaveBeenCalledTimes(1);
    expect(userWriteRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({
        isAdmin: false,
        userStatus: UserStatus.Active,
        passwordHash: expect.not.stringMatching(/^secure-password$/),
      }),
    );
    expect(userSkillWriteRepository.save).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({
          skillType: 1,
          experienceLevel: ExperienceLevel.Intermediate,
        }),
        expect.objectContaining({
          skillType: 2,
          hourlyRate: '25.00',
          experienceLevel: ExperienceLevel.Expert,
        }),
      ]),
    );
    expect(userLanguageWriteRepository.save).toHaveBeenCalledTimes(1);
    expect(userSocialLinkWriteRepository.save).toHaveBeenCalledTimes(1);
    expect(balanceTransactionWriteRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({
        amount: '3.00',
        type: TransactionType.SignupBonus,
      }),
    );
    expect(result).toEqual({
      accessToken: 'jwt-token',
      user: expect.objectContaining({
        id: 21,
        FullName: 'Test User',
        PhoneNumber: '123456789',
      }),
    });
  });

  it('stores a registration profile photo and returns its filename', async () => {
    const input: RegisterDto = {
      FullName: 'Test User',
      PhoneNumber: '123456789',
      Password: 'secure-password',
      GovernorateId: 8,
      SeekSkills: [
        { SkillId: 1, ExperienceLevel: ExperienceLevel.Intermediate },
      ],
    };
    const file = {
      originalname: 'profile.png',
      mimetype: 'image/png',
      buffer: Buffer.from('image'),
    } satisfies UploadedPhoto;
    photos.savePhoto.mockResolvedValue('1700000000000.png');

    const result = await service.register(input, file);

    expect(photos.savePhoto).toHaveBeenCalledWith(file);
    expect(userWriteRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({ profileImage: '1700000000000.png' }),
    );
    expect(result.user.ProfileImage).toBe('1700000000000.png');
    expect(photos.deletePhoto).not.toHaveBeenCalled();
  });

  it('removes a registration photo when account creation fails', async () => {
    const input: RegisterDto = {
      FullName: 'Test User',
      PhoneNumber: '123456789',
      Password: 'secure-password',
      GovernorateId: 8,
      SeekSkills: [
        { SkillId: 1, ExperienceLevel: ExperienceLevel.Intermediate },
      ],
    };
    photos.savePhoto.mockResolvedValue('1700000000000.png');
    dataSource.transaction.mockRejectedValueOnce(
      new Error('database unavailable'),
    );

    await expect(
      service.register(input, {
        originalname: 'profile.png',
        mimetype: 'image/png',
        buffer: Buffer.from('image'),
      }),
    ).rejects.toThrow('database unavailable');

    expect(photos.deletePhoto).toHaveBeenCalledWith('1700000000000.png');
  });

  it('authenticates active users and signs the JWT with configured claims and expiry', async () => {
    const passwordHash = await bcrypt.hash('correct-password', 4);
    userRepository.findOne.mockResolvedValue({
      id: 21,
      fullName: 'Test User',
      phoneNumber: '123456789',
      passwordHash,
      profileImage: null,
      bio: null,
      address: null,
      governorate: { id: 8 },
      isAdmin: true,
      userStatus: UserStatus.Active,
      deletedAt: null,
    });

    const result = await service.login({
      PhoneNumber: '123456789',
      Password: 'correct-password',
    });

    expect(userRepository.findOne).toHaveBeenCalledWith({
      where: { phoneNumber: '123456789' },
      relations: { governorate: true },
    });
    expect(jwtService.signAsync).toHaveBeenCalledWith(
      { sub: 21, UserId: 21, IsAdmin: true },
      { expiresIn: 18000 },
    );
    expect(result).toEqual({
      accessToken: 'jwt-token',
      user: expect.objectContaining({
        id: 21,
        FullName: 'Test User',
        IsAdmin: true,
      }),
    });
    expect(result.user).not.toHaveProperty('Password');
    expect(result.user).not.toHaveProperty('passwordHash');
  });

  it('uses the same authentication error for unknown and invalid credentials', async () => {
    const input: LoginDto = {
      PhoneNumber: '123456789',
      Password: 'wrong-password',
    };

    userRepository.findOne.mockResolvedValue(null);
    await expect(service.login(input)).rejects.toThrow(
      'Invalid phone number or password',
    );

    userRepository.findOne.mockResolvedValue({
      passwordHash: await bcrypt.hash('correct-password', 4),
      deletedAt: null,
      userStatus: UserStatus.Active,
    });
    await expect(service.login(input)).rejects.toThrow(
      'Invalid phone number or password',
    );
  });

  it.each([UserStatus.Suspended, UserStatus.Banned])(
    'rejects inactive accounts with the same generic authentication error',
    async (userStatus) => {
      userRepository.findOne.mockResolvedValue({
        passwordHash: await bcrypt.hash('correct-password', 4),
        deletedAt: null,
        userStatus,
      });

      await expect(
        service.login({
          PhoneNumber: '123456789',
          Password: 'correct-password',
        }),
      ).rejects.toThrow('Invalid phone number or password');
    },
  );

  it('rejects deleted accounts with the generic authentication error', async () => {
    userRepository.findOne.mockResolvedValue({
      passwordHash: await bcrypt.hash('correct-password', 4),
      deletedAt: new Date(),
      userStatus: UserStatus.Active,
    });

    await expect(
      service.login({
        PhoneNumber: '123456789',
        Password: 'correct-password',
      }),
    ).rejects.toThrow('Invalid phone number or password');
  });

  it('returns the authenticated user profile with required relations only', async () => {
    userRepository.findOne.mockResolvedValue({
      id: 21,
      fullName: 'Test User',
      phoneNumber: '123456789',
      passwordHash: 'must-not-be-returned',
      profileImage: null,
      bio: 'A short bio',
      address: 'Test address',
      isAdmin: false,
      userStatus: UserStatus.Active,
      deletedAt: null,
      governorate: { id: 8, name: 'Capital' },
      userSkills: [
        {
          skill: { id: 3, name: 'TypeScript' },
          skillType: 1,
          experienceLevel: 2,
          description: null,
        },
      ],
      userLanguages: [{ language: { id: 4, name: 'Arabic' } }],
      userBadges: [
        {
          revokedAt: null,
          badge: {
            id: 5,
            name: 'Helpful',
            description: 'Helpful community member',
            iconUrl: 'helpful.svg',
            isActive: true,
          },
        },
        {
          revokedAt: new Date(),
          badge: { id: 6, name: 'Revoked', isActive: true },
        },
        {
          revokedAt: null,
          badge: { id: 7, name: 'Inactive', isActive: false },
        },
      ],
      userSocialLinks: [{ platform: 'Website', url: 'https://example.com' }],
    });

    const result = await service.getCurrentUser(21);

    expect(userRepository.findOne).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 21,
          deletedAt: expect.anything(),
        }),
        relations: {
          governorate: true,
          userSkills: { skill: true },
          userLanguages: { language: true },
          userSocialLinks: true,
          userBadges: { badge: true },
        },
      }),
    );
    expect(result).toEqual({
      id: 21,
      FullName: 'Test User',
      PhoneNumber: '123456789',
      ProfileImage: null,
      Bio: 'A short bio',
      Address: 'Test address',
      IsAdmin: false,
      UserStatus: UserStatus.Active,
      Governorate: { Id: 8, Name: 'Capital' },
      Skills: [
        {
          SkillId: 3,
          Name: 'TypeScript',
          SkillType: 1,
          ExperienceLevel: 2,
          Description: null,
        },
      ],
      Languages: [{ Id: 4, Name: 'Arabic' }],
      Badges: [
        {
          Id: 5,
          Name: 'Helpful',
          Description: 'Helpful community member',
          iconUrl: 'helpful.svg',
        },
      ],
      SocialLinks: [{ Platform: 'Website', Url: 'https://example.com' }],
      AverageRating: 4.5,
    });
    expect(reviewRepository.createQueryBuilder).toHaveBeenCalledWith('review');
    expect(ratingQueryBuilder.where).toHaveBeenCalledWith(
      'reviewed.id = :userId',
      { userId: 21 },
    );
    expect(result).not.toHaveProperty('passwordHash');
  });

  it('returns a null average rating when the user has no reviews', async () => {
    userRepository.findOne.mockResolvedValue({
      id: 21,
      governorate: { id: 8, name: 'Capital' },
      userSkills: [],
      userLanguages: [],
      userBadges: [],
      userSocialLinks: [],
    });
    ratingQueryBuilder.getRawOne.mockResolvedValue({ averageRating: null });

    await expect(service.getCurrentUser(21)).resolves.toMatchObject({
      AverageRating: null,
    });
  });

  it('rejects a user deleted after JWT authentication', async () => {
    userRepository.findOne.mockResolvedValue(null);

    await expect(service.getCurrentUser(21)).rejects.toThrow();
  });
});
