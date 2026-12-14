import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Repository, SelectQueryBuilder } from 'typeorm';
import { Review } from '../reviews/entity/reviews.entity';
import { SkillType, UserStatus } from '../tools/enums/enums';
import { UserSkill } from '../user-skills/entity/user-skills.entity';
import { UserBadge } from '../user-badges/entity/user-badges.entity';
import { User } from '../users/entity/users.entity';
import { TeacherReviewsQueryDto } from './dto/teacher-reviews-query.dto';
import { SearchTeachersQueryDto } from './dto/search-teachers-query.dto';

@Injectable()
export class TeachersService {
  constructor(
    @InjectRepository(User)
    private readonly users: Repository<User>,
    @InjectRepository(UserSkill)
    private readonly userSkills: Repository<UserSkill>,
    @InjectRepository(Review)
    private readonly reviews: Repository<Review>,
  ) {}

  async searchTeachers(userId: number, query: SearchTeachersQueryDto) {
    this.validateRateRange(query.minHourlyRate, query.maxHourlyRate);

    const currentUser = await this.getActiveUser(userId);
    const { effectiveQuery, effectiveSkillIds } = this.buildEffectiveFilters(
      currentUser,
      query,
    );

    const [teachers, total] = await this.findMatchingTeachers(
      effectiveQuery,
      effectiveSkillIds,
    );

    if (!teachers.length) {
      return this.buildPaginatedResult([], total, query.page, query.pageSize);
    }

    const teacherIds = teachers.map((teacher) => teacher.id);
    const [detailsByTeacherId, ratingsByTeacherId] = await Promise.all([
      this.getTeachersDetailsMap(teacherIds),
      this.getAverageRatingsByTeacherIds(teacherIds),
    ]);

    const formattedTeachers = teachers.map((teacher) =>
      this.formatTeacher(
        teacher,
        detailsByTeacherId.get(teacher.id),
        ratingsByTeacherId.get(teacher.id) ?? null,
        effectiveQuery,
        effectiveSkillIds,
      ),
    );

    return this.buildPaginatedResult(
      formattedTeachers,
      total,
      query.page,
      query.pageSize,
    );
  }

  async getTeacher(teacherId: number) {
    const teacher = await this.findActiveTeacher(teacherId);
    const userSkills = await this.userSkills.find({
      where: { user: { id: teacherId }, skillType: SkillType.OFFER },
      relations: { skill: true },
      select: {
        id: true,
        hourlyRate: true,
        experienceLevel: true,
        skill: { id: true, name: true },
      },
      order: { skill: { name: 'ASC' } },
    });

    if (userSkills.length === 0) {
      throw new NotFoundException('Teacher not found');
    }

    return {
      id: teacher.id,
      fullName: teacher.fullName,
      profileImage: teacher.profileImage,
      bio: teacher.bio,
      governorate: teacher.governorate?.name ?? null,
      skills: userSkills.map((userSkill) => ({
        skillId: userSkill.skill.id,
        skillName: userSkill.skill.name,
        experienceLevel: userSkill.experienceLevel,
        hourlyRate: userSkill.hourlyRate,
      })),
    };
  }

  async getTeacherReviews(teacherId: number, query: TeacherReviewsQueryDto) {
    await this.findActiveTeacher(teacherId);

    const hasOfferSkill = await this.userSkills.exists({
      where: { user: { id: teacherId }, skillType: SkillType.OFFER },
    });
    if (!hasOfferSkill) {
      throw new NotFoundException('Teacher not found');
    }

    const [[reviews, total], ratingsByTeacherId] = await Promise.all([
      this.reviews.findAndCount({
        where: { reviewed: { id: teacherId } },
        relations: { reviewer: true },
        select: {
          id: true,
          rating: true,
          comment: true,
          createdAt: true,
          reviewer: {
            id: true,
            fullName: true,
            profileImage: true,
          },
        },
        order: { createdAt: 'DESC', id: 'DESC' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.getAverageRatingsByTeacherIds([teacherId]),
    ]);

    return {
      reviews: reviews.map((review) => ({
        rating: review.rating,
        comment: review.comment,
        createdAt: review.createdAt,
        reviewer: {
          id: review.reviewer.id,
          fullName: review.reviewer.fullName,
          profileImage: review.reviewer.profileImage,
        },
      })),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
      averageRating: ratingsByTeacherId.get(teacherId) ?? null,
    };
  }

  // ==================== Private Helpers ====================

  private async getActiveUser(userId: number) {
    const user = await this.users.findOne({
      where: {
        id: userId,
        userStatus: UserStatus.Active,
        deletedAt: IsNull(),
      },
      relations: {
        governorate: true,
        userSkills: { skill: true },
      },
      select: {
        id: true,
        governorate: { id: true },
        userSkills: {
          id: true,
          skillType: true,
          skill: { id: true },
        },
      },
    });

    if (!user) {
      throw new UnauthorizedException('User session is no longer valid');
    }

    return user;
  }

  private async findActiveTeacher(teacherId: number) {
    const teacher = await this.users.findOne({
      where: {
        id: teacherId,
        userStatus: UserStatus.Active,
        deletedAt: IsNull(),
      },
      relations: { governorate: true },
      select: {
        id: true,
        fullName: true,
        profileImage: true,
        bio: true,
        governorate: { id: true, name: true },
      },
    });

    if (!teacher) {
      throw new NotFoundException('Teacher not found');
    }

    return teacher;
  }

  private buildEffectiveFilters(
    currentUser: User,
    query: SearchTeachersQueryDto,
  ) {
    const userSeekSkillIds = (currentUser.userSkills ?? [])
      .filter((us) => us.skillType === SkillType.SEEK)
      .map((us) => us.skill.id);

    const effectiveSkillIds =
      query.skillId !== undefined
        ? [query.skillId]
        : query.matchUserSkills
          ? userSeekSkillIds
          : [];

    const effectiveGovernorateId =
      query.governorateId !== undefined
        ? query.governorateId
        : query.matchUserGovernorate
          ? currentUser.governorate?.id
          : undefined;

    return {
      effectiveSkillIds,
      effectiveQuery: {
        ...query,
        governorateId: effectiveGovernorateId,
      } as SearchTeachersQueryDto,
    };
  }

  private findMatchingTeachers(
    query: SearchTeachersQueryDto,
    skillIds: number[],
  ) {
    const teachersQuery = this.users
      .createQueryBuilder('teacher')
      .innerJoin(
        'teacher.userSkills',
        'offer',
        'offer.skillType = :offerType',
        { offerType: SkillType.OFFER },
      )
      .innerJoin('offer.skill', 'skill')
      .leftJoin('teacher.governorate', 'governorate')
      .where('teacher.userStatus = :activeStatus', {
        activeStatus: UserStatus.Active,
      })
      .andWhere('teacher.deletedAt IS NULL')
      .distinct(true)
      .select([
        'teacher.id',
        'teacher.fullName',
        'teacher.profileImage',
        'teacher.bio',
        'teacher.createdAt',
      ])
      .addSelect(['governorate.id', 'governorate.name'])
      .addSelect(
        (subQuery) =>
          subQuery
            .select('CASE WHEN COUNT(userBadge.Id) > 0 THEN 1 ELSE 0 END')
            .from(UserBadge, 'userBadge')
            .innerJoin('userBadge.badge', 'badge')
            .where('userBadge.UserId = teacher.Id')
            .andWhere('userBadge.RevokedAt IS NULL')
            .andWhere('badge.IsActive = :activeBadgeStatus'),
        'hasActiveBadge',
      )
      .addSelect(
        (subQuery) =>
          subQuery
            .select('AVG(review.Rating)')
            .from(Review, 'review')
            .where('review.ReviewedUserId = teacher.Id'),
        'averageRating',
      )
      .orderBy('hasActiveBadge', 'DESC')
      .addOrderBy('averageRating', 'DESC')
      .addOrderBy('teacher.createdAt', 'DESC')
      .addOrderBy('teacher.id', 'DESC')
      .setParameter('activeBadgeStatus', true)
      .skip((query.page - 1) * query.pageSize)
      .take(query.pageSize);

    this.applyTeacherFilters(teachersQuery, query, skillIds);
    return teachersQuery.getManyAndCount();
  }

  private async getTeachersDetailsMap(teacherIds: number[]) {
    const teachersWithRelations = await this.users.find({
      where: { id: In(teacherIds) },
      relations: {
        userSkills: { skill: true },
        userBadges: { badge: true },
      },
      select: {
        id: true,
        userSkills: {
          id: true,
          skillType: true,
          hourlyRate: true,
          experienceLevel: true,
          skill: { id: true, name: true },
        },
        userBadges: {
          id: true,
          revokedAt: true,
          badge: {
            id: true,
            name: true,
            description: true,
            iconUrl: true,
            isActive: true,
          },
        },
      },
    });

    return new Map(teachersWithRelations.map((t) => [t.id, t]));
  }

  private formatTeacher(
    teacher: User,
    details: User | undefined,
    averageRating: number | null,
    query: SearchTeachersQueryDto,
    effectiveSkillIds: number[],
  ) {
    const skills = (details?.userSkills ?? [])
      .filter(
        (us) =>
          us.skillType === SkillType.OFFER &&
          this.matchesSkillFilters(us, query, effectiveSkillIds),
      )
      .sort((a, b) => a.skill.name.localeCompare(b.skill.name))
      .map((us) => ({
        skillId: us.skill.id,
        skillName: us.skill.name,
        experienceLevel: us.experienceLevel,
        hourlyRate: us.hourlyRate,
      }));

    const badges = (details?.userBadges ?? [])
      .filter((ub) => ub.revokedAt === null && ub.badge?.isActive)
      .map((ub) => ({
        id: ub.badge.id,
        name: ub.badge.name,
        description: ub.badge.description,
        iconUrl: ub.badge.iconUrl,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));

    return {
      id: teacher.id,
      fullName: teacher.fullName,
      profileImage: teacher.profileImage,
      bio: teacher.bio,
      governorate: teacher.governorate?.name ?? null,
      averageRating,
      badges,
      skills,
    };
  }

  private validateRateRange(minRate?: number, maxRate?: number) {
    if (minRate !== undefined && maxRate !== undefined && minRate > maxRate) {
      throw new BadRequestException(
        'minHourlyRate must not exceed maxHourlyRate',
      );
    }
  }

  private async getAverageRatingsByTeacherIds(teacherIds: number[]) {
    if (!teacherIds.length) return new Map<number, number>();

    const rows = await this.reviews
      .createQueryBuilder('review')
      .innerJoin('review.reviewed', 'reviewed')
      .select('reviewed.id', 'teacherId')
      .addSelect('AVG(review.rating)', 'averageRating')
      .where('reviewed.id IN (:...teacherIds)', { teacherIds })
      .groupBy('reviewed.id')
      .getRawMany<{ teacherId: number; averageRating: string }>();

    return new Map(
      rows.map(({ teacherId, averageRating }) => [
        Number(teacherId),
        Number(Number(averageRating).toFixed(2)),
      ]),
    );
  }

  private buildPaginatedResult<T>(
    teachers: T[],
    total: number,
    page: number,
    pageSize: number,
  ) {
    return {
      teachers,
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
      },
    };
  }

  private applyTeacherFilters(
    queryBuilder: SelectQueryBuilder<User>,
    query: SearchTeachersQueryDto,
    skillIds: number[],
  ) {
    if (skillIds.length > 0) {
      queryBuilder.andWhere('skill.id IN (:...skillIds)', { skillIds });
    }
    if (query.governorateId !== undefined) {
      queryBuilder.andWhere('governorate.id = :governorateId', {
        governorateId: query.governorateId,
      });
    }
    if (query.experienceLevel !== undefined) {
      queryBuilder.andWhere('offer.experienceLevel = :experienceLevel', {
        experienceLevel: query.experienceLevel,
      });
    }
    if (query.minHourlyRate !== undefined) {
      queryBuilder.andWhere('offer.hourlyRate >= :minHourlyRate', {
        minHourlyRate: query.minHourlyRate,
      });
    }
    if (query.maxHourlyRate !== undefined) {
      queryBuilder.andWhere('offer.hourlyRate <= :maxHourlyRate', {
        maxHourlyRate: query.maxHourlyRate,
      });
    }
    if (query.search?.trim()) {
      queryBuilder.andWhere('teacher.fullName LIKE :search', {
        search: `%${query.search.trim()}%`,
      });
    }
  }

  private matchesSkillFilters(
    userSkill: UserSkill,
    query: SearchTeachersQueryDto,
    skillIds: number[],
  ) {
    const hourlyRate = Number(userSkill.hourlyRate);
    return (
      (skillIds.length === 0 || skillIds.includes(userSkill.skill.id)) &&
      (query.experienceLevel === undefined ||
        userSkill.experienceLevel === query.experienceLevel) &&
      (query.minHourlyRate === undefined ||
        hourlyRate >= query.minHourlyRate) &&
      (query.maxHourlyRate === undefined ||
        hourlyRate <= query.maxHourlyRate)
    );
  }


}
