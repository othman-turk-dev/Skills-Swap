import {
  BadRequestException,
  ConflictException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { DataSource, IsNull, Repository } from 'typeorm';
import { Governorate } from '../governorates/entity/governorates.entity';
import { Language } from '../languages/entity/languages.entity';
import { Review } from '../reviews/entity/reviews.entity';
import { Skill } from '../skills/entitiy/skills.entity';
import { SkillType, TransactionType, UserStatus } from '../tools/enums/enums';
import { BalanceTransaction } from '../balance-transactions/entities/balance-transaction.entity';
import { UserLanguage } from '../user-languages/entity/user-languages.entity';
import { UserSkill } from '../user-skills/entity/user-skills.entity';
import { UserSocialLink } from '../user-social-links/entity/user-social-links.entity';
import { User } from '../users/entity/users.entity';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { PhotoStorageService } from '../photos/photo-storage.service';
import type { UploadedPhoto } from '../photos/uploaded-photo';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User)
    private readonly users: Repository<User>,
    @InjectRepository(Governorate)
    private readonly governorates: Repository<Governorate>,
    @InjectRepository(Review)
    private readonly reviews: Repository<Review>,
    private readonly dataSource: DataSource,
    private readonly configService: ConfigService,
    private readonly jwtService: JwtService,
    private readonly photos: PhotoStorageService,
  ) {}

  async register(input: RegisterDto, file?: UploadedPhoto) {
    const tokenExpiresIn = this.getTokenExpiresIn();
    const offerSkills = input.OfferSkills ?? [];
    const languageIds = input.LanguageIds ?? [];

    if (
      await this.users.exists({ where: { phoneNumber: input.PhoneNumber } })
    ) {
      throw new ConflictException('Phone number is already registered');
    }

    const governorate = await this.governorates.findOneBy({
      id: input.GovernorateId,
    });
    if (!governorate) {
      throw new BadRequestException('GovernorateId does not exist');
    }

    const passwordHash = await bcrypt.hash(input.Password, 12);
    const bonusAmount = this.getSignupBonusAmount();

    const uploadedProfileImage = file
      ? await this.photos.savePhoto(file)
      : null;

    const userCreation = this.dataSource.transaction(async (manager) => {
      const savedUser = await manager.getRepository(User).save(
        manager.getRepository(User).create({
          phoneNumber: input.PhoneNumber,
          passwordHash,
          fullName: input.FullName,
          profileImage: uploadedProfileImage,
          bio: input.Bio ?? null,
          address: input.Address ?? null,
          isAdmin: false,
          userStatus: UserStatus.Active,
          governorate,
        }),
      );

      const skillRepository = manager.getRepository(Skill);
      const userSkillRepository = manager.getRepository(UserSkill);
      const userSkills = [
        ...input.SeekSkills.map(({ SkillId, ExperienceLevel }) =>
          userSkillRepository.create({
            user: savedUser,
            skill: skillRepository.create({ id: SkillId }),
            skillType: SkillType.SEEK,
            experienceLevel: ExperienceLevel,
            description: null,
          }),
        ),
        ...offerSkills.map(({ SkillId, ExperienceLevel, HourlyRate }) =>
          userSkillRepository.create({
            user: savedUser,
            skill: skillRepository.create({ id: SkillId }),
            skillType: SkillType.OFFER,
            hourlyRate: HourlyRate.toFixed(2),
            experienceLevel: ExperienceLevel,
            description: null,
          }),
        ),
      ];
      await userSkillRepository.save(userSkills);

      if (languageIds.length) {
        const languageRepository = manager.getRepository(Language);
        const userLanguageRepository = manager.getRepository(UserLanguage);
        await userLanguageRepository.save(
          languageIds.map((id) =>
            userLanguageRepository.create({
              user: savedUser,
              language: languageRepository.create({ id }),
            }),
          ),
        );
      }

      if (input.SocialLinks?.length) {
        const userSocialLinkRepository = manager.getRepository(UserSocialLink);
        await userSocialLinkRepository.save(
          input.SocialLinks.map(({ Platform, Url }) =>
            userSocialLinkRepository.create({
              user: savedUser,
              platform: Platform,
              url: Url,
            }),
          ),
        );
      }

      if (bonusAmount !== null) {
        await manager.getRepository(BalanceTransaction).save(
          manager.getRepository(BalanceTransaction).create({
            user: savedUser,
            amount: bonusAmount,
            type: TransactionType.SignupBonus,
            balanceHold: null,
            payment: null,
            lesson: null,
            description: 'Signup bonus',
          }),
        );
      }

      return savedUser;
    });
    const user = await userCreation.catch(async (error: unknown) => {
      await this.photos.deletePhoto(uploadedProfileImage);
      throw error;
    });

    const accessToken = await this.createAccessToken(
      user.id,
      user.isAdmin,
      tokenExpiresIn,
    );
    return {
      accessToken,
      user: {
        id: user.id,
        FullName: user.fullName,
        PhoneNumber: user.phoneNumber,
        ProfileImage: user.profileImage,
        Bio: user.bio,
        Address: user.address,
        GovernorateId: input.GovernorateId,
      },
    };
  }

  async login(input: LoginDto) {
    const user = await this.users.findOne({
      where: { phoneNumber: input.PhoneNumber },
      relations: { governorate: true },
    });
    if (!user) {
      throw new UnauthorizedException('Invalid phone number or password');
    }

    const passwordMatches = await bcrypt.compare(
      input.Password,
      user.passwordHash,
    );

    if (
      user.deletedAt !== null ||
      !passwordMatches ||
      user.userStatus !== UserStatus.Active
    ) {
      throw new UnauthorizedException('Invalid phone number or password');
    }

    const tokenExpiresIn = this.getTokenExpiresIn();
    const accessToken = await this.createAccessToken(
      user.id,
      user.isAdmin,
      tokenExpiresIn,
    );

    return {
      accessToken,
      user: {
        id: user.id,
        FullName: user.fullName,
        PhoneNumber: user.phoneNumber,
        ProfileImage: user.profileImage,
        Bio: user.bio,
        Address: user.address,
        GovernorateId: user.governorate.id,
        IsAdmin: user.isAdmin,
      },
    };
  }

  async getCurrentUser(userId: number) {
    const user = await this.users.findOne({
      where: { id: userId, deletedAt: IsNull() },
      relations: {
        governorate: true,
        userSkills: { skill: true },
        userLanguages: { language: true },
        userSocialLinks: true,
        userBadges: { badge: true },
      },
    });

    if (!user) {
      throw new UnauthorizedException();
    }

    const ratingResult = await this.reviews
      .createQueryBuilder('review')
      .innerJoin('review.reviewed', 'reviewed')
      .select('AVG(review.rating)', 'averageRating')
      .where('reviewed.id = :userId', { userId })
      .getRawOne<{ averageRating: string | null }>();
    const averageRating =
      ratingResult?.averageRating == null
        ? null
        : Number(Number(ratingResult.averageRating).toFixed(2));

    return {
      id: user.id,
      FullName: user.fullName,
      PhoneNumber: user.phoneNumber,
      ProfileImage: user.profileImage,
      Bio: user.bio,
      Address: user.address,
      IsAdmin: user.isAdmin,

      UserStatus: user.userStatus,
      Governorate: {
        Id: user.governorate.id,
        Name: user.governorate.name,
      },
      Skills: user.userSkills.map((userSkill) => ({
        SkillId: userSkill.skill.id,
        Name: userSkill.skill.name,
        SkillType: userSkill.skillType,
        ExperienceLevel: userSkill.experienceLevel,
        HourlyRate: userSkill.hourlyRate,
        Description: userSkill.description,
      })),
      Languages: user.userLanguages.map((userLanguage) => ({
        Id: userLanguage.language.id,
        Name: userLanguage.language.name,
      })),
      Badges: user.userBadges
        .filter(
          (userBadge) =>
            userBadge.revokedAt === null && userBadge.badge.isActive,
        )
        .map((userBadge) => ({
          Id: userBadge.badge.id,
          Name: userBadge.badge.name,
          Description: userBadge.badge.description,
          iconUrl: userBadge.badge.iconUrl,
        })),
      SocialLinks: user.userSocialLinks.map(({ platform, url }) => ({
        Platform: platform,
        Url: url,
      })),
      AverageRating: averageRating,
    };
  }

  private async createAccessToken(
    userId: number,
    isAdmin: boolean,
    expiresIn: number,
  ): Promise<string> {
    return this.jwtService.signAsync(
      { sub: userId, UserId: userId, IsAdmin: isAdmin },
      { expiresIn },
    );
  }

  private getTokenExpiresIn(): number {
    const configuredValue = this.configService.getOrThrow<string>(
      'JWT_EXPIRATION_SECONDS',
    );
    const expiresIn = Number(configuredValue);

    if (
      !/^[1-9]\d*$/.test(configuredValue) ||
      !Number.isSafeInteger(expiresIn)
    ) {
      throw new InternalServerErrorException(
        'JWT_EXPIRATION_SECONDS must be a positive integer in seconds',
      );
    }

    return expiresIn;
  }

  private getSignupBonusAmount(): string | null {
    const configuredAmount = this.configService.get<string>(
      'Gifting_Money_For_First_Time',
    );
    if (configuredAmount === undefined || configuredAmount.trim() === '') {
      return null;
    }

    const amount = Number(configuredAmount);
    if (!Number.isFinite(amount) || amount < 0 || amount > 999999.99) {
      throw new InternalServerErrorException(
        'Gifting_Money_For_First_Time must be a non-negative amount with up to two decimal places',
      );
    }

    return amount === 0 ? null : amount.toFixed(2);
  }
}
