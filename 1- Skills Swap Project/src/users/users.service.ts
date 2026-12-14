import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  IsNull,
  Repository,
  DataSource,
} from 'typeorm';

import { User } from './entity/users.entity';
import { BalanceTransaction } from '../balance-transactions/entities/balance-transaction.entity';
import { ConnectRequest } from '../connect-requests/entity/connect-requests.entity';
import { Lesson } from '../lessons/entity/lessons.entity';
import { Payment } from '../payments/entities/payment.entity';
import { SkillRequest } from '../skill-requests/entity/skill-requests.entity';
import { UserWarning } from '../user-warnings/entity/user-warnings.entity';
import { Governorate } from '../governorates/entity/governorates.entity';
import {
  BalanceHoldStatus,
  ConnectRequestStatus,
  LessonStatus,
  SkillRequestStatus,
  UserStatus,
} from '../tools/enums/enums';

import { UpdateUserProfileDto } from './dto/update-user-profile.dto';

import { PhotoStorageService } from '../photos/photo-storage.service';
import type { UploadedPhoto } from '../photos/uploaded-photo';
import { GetAdminUsersQueryDto } from './dto/get-admin-users-query.dto';
import { UpdateAdminUserStatusDto } from './dto/update-admin-user-status.dto';
import { GetUserBusyScheduleQueryDto } from './dto/get-user-busy-schedule-query.dto';
import { UserBusyScheduleResponseDto } from './dto/user-busy-schedule-response.dto';

interface BusySlotQueryResult {
  date: string;
  startTime: string;
  endTime: string;
}


@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly users: Repository<User>,

    @InjectRepository(Governorate)
    private readonly governorates: Repository<Governorate>,

    private readonly photos: PhotoStorageService,

    private readonly dataSource: DataSource,
  ) {}

  async getUserBusySchedule(
    currentUserId: number,
    targetUserId: number,
    query: GetUserBusyScheduleQueryDto,
  ): Promise<UserBusyScheduleResponseDto> {
    const targetUser = await this.users.findOne({
      where: { id: targetUserId, deletedAt: IsNull() },
      select: { id: true },
    });

    if (!targetUser) {
      throw new NotFoundException('User not found');
    }

    const fromDate = new Date(`${query.from}T00:00:00.000Z`);
    const toDate = new Date(`${query.to}T00:00:00.000Z`);
    if (
      Number.isNaN(fromDate.getTime()) ||
      Number.isNaN(toDate.getTime()) ||
      fromDate > toDate
    ) {
      throw new BadRequestException('from must not be after to');
    }

    if (currentUserId !== targetUserId) {
      const eligibleConnection = await this.dataSource
        .getRepository(ConnectRequest)
        .createQueryBuilder('connectRequest')
        .innerJoin('connectRequest.teacher', 'teacher')
        .innerJoin('connectRequest.learner', 'learner')
        .select('connectRequest.id')
        .where('teacher.id = :currentUserId', { currentUserId })
        .andWhere('learner.id = :targetUserId', { targetUserId })
        .andWhere('connectRequest.status IN (:...statuses)', {
          statuses: [
            ConnectRequestStatus.Accepted,
            ConnectRequestStatus.InProgress,
          ],
        })
        .getOne();

      if (!eligibleConnection) {
        throw new ForbiddenException(
          'You can only view the schedule of a connected learner',
        );
      }
    }

    const fromDateTime = `${query.from} 00:00:00.000`;
    const toExclusiveDate = new Date(toDate);
    toExclusiveDate.setUTCDate(toExclusiveDate.getUTCDate() + 1);
    const toDateTime = toExclusiveDate
      .toISOString()
      .slice(0, 23)
      .replace('T', ' ');

    const busySlots = await this.dataSource
      .getRepository(Lesson)
      .createQueryBuilder('lesson')
      .innerJoin('lesson.connectRequest', 'connectRequest')
      .innerJoin('connectRequest.learner', 'learner')
      .innerJoin('connectRequest.teacher', 'teacher')
      .leftJoin('lesson.balanceHold', 'balanceHold')
      .select(`DATE_FORMAT(lesson.lessonDate, '%Y-%m-%d')`, 'date')
      .addSelect(`TIME_FORMAT(lesson.lessonDate, '%H:%i')`, 'startTime')
      .addSelect(
        `TIME_FORMAT(TIMESTAMPADD(SECOND, lesson.durationHours * 3600, lesson.lessonDate), '%H:%i')`,
        'endTime',
      )
      .where('(learner.id = :targetUserId OR teacher.id = :targetUserId)', {
        targetUserId,
      })
      .andWhere('lesson.status IN (:...busyStatuses)', {
        busyStatuses: [LessonStatus.Confirmed, LessonStatus.Disputed],
      })
      .andWhere(
        '(lesson.status = :confirmedStatus OR (lesson.status = :disputedStatus AND balanceHold.status = :activeHoldStatus))',
        {
          confirmedStatus: LessonStatus.Confirmed,
          disputedStatus: LessonStatus.Disputed,
          activeHoldStatus: BalanceHoldStatus.Active,
        },
      )
      .andWhere('lesson.lessonDate < :toDateTime', { toDateTime })
      .andWhere(
        'TIMESTAMPADD(SECOND, lesson.durationHours * 3600, lesson.lessonDate) > :fromDateTime',
        { fromDateTime },
      )
      .orderBy('lesson.lessonDate', 'ASC')
      .addOrderBy('lesson.id', 'ASC')
      .getRawMany<BusySlotQueryResult>();

    return {
      userId: targetUserId,
      busySlots,
    };
  }

  async getAdminUsers(adminId: number, query: GetAdminUsersQueryDto) {
    const admin = await this.users.findOne({
      where: { id: adminId, isAdmin: true, deletedAt: IsNull() },
      select: { id: true },
    });

    if (!admin) {
      throw new ForbiddenException('Admin access required');
    }

    const usersQuery = this.users
      .createQueryBuilder('user')
      .select([
        'user.id',
        'user.fullName',
        'user.phoneNumber',
        'user.userStatus',
        'user.createdAt',
      ])
      .where('user.deletedAt IS NULL');

    if (query.search) {
      usersQuery.andWhere(
        '(LOWER(user.fullName) LIKE LOWER(:search) OR user.phoneNumber LIKE :search)',
        { search: `%${query.search}%` },
      );
    }

    if (query.status) {
      usersQuery.andWhere('user.userStatus = :status', {
        status: UserStatus[query.status],
      });
    }

    const [users, total] = await usersQuery
      .orderBy('user.createdAt', 'DESC')
      .addOrderBy('user.id', 'DESC')
      .skip((query.page - 1) * query.pageSize)
      .take(query.pageSize)
      .getManyAndCount();

    const userIds = users.map((user) => user.id);
    type RawCount = { userId: number | string; count: number | string };

    const [
      lessonLearnerCounts,
      lessonTeacherCounts,
      requestLearnerCounts,
      requestTeacherCounts,
      transactionCounts,
      warningCounts,
    ] = userIds.length
      ? await Promise.all([
          this.dataSource
            .getRepository(Lesson)
            .createQueryBuilder('lesson')
            .innerJoin('lesson.connectRequest', 'connectRequest')
            .innerJoin('connectRequest.learner', 'learner')
            .select('learner.id', 'userId')
            .addSelect('COUNT(lesson.id)', 'count')
            .where('learner.id IN (:...userIds)', { userIds })
            .groupBy('learner.id')
            .getRawMany<RawCount>(),
          this.dataSource
            .getRepository(Lesson)
            .createQueryBuilder('lesson')
            .innerJoin('lesson.connectRequest', 'connectRequest')
            .innerJoin('connectRequest.teacher', 'teacher')
            .select('teacher.id', 'userId')
            .addSelect('COUNT(lesson.id)', 'count')
            .where('teacher.id IN (:...userIds)', { userIds })
            .groupBy('teacher.id')
            .getRawMany<RawCount>(),
          this.dataSource
            .getRepository(ConnectRequest)
            .createQueryBuilder('connectRequest')
            .innerJoin('connectRequest.learner', 'learner')
            .select('learner.id', 'userId')
            .addSelect('COUNT(connectRequest.id)', 'count')
            .where('learner.id IN (:...userIds)', { userIds })
            .groupBy('learner.id')
            .getRawMany<RawCount>(),
          this.dataSource
            .getRepository(ConnectRequest)
            .createQueryBuilder('connectRequest')
            .innerJoin('connectRequest.teacher', 'teacher')
            .select('teacher.id', 'userId')
            .addSelect('COUNT(connectRequest.id)', 'count')
            .where('teacher.id IN (:...userIds)', { userIds })
            .groupBy('teacher.id')
            .getRawMany<RawCount>(),
          this.dataSource
            .getRepository(BalanceTransaction)
            .createQueryBuilder('transaction')
            .innerJoin('transaction.user', 'user')
            .select('user.id', 'userId')
            .addSelect('COUNT(transaction.id)', 'count')
            .where('user.id IN (:...userIds)', { userIds })
            .groupBy('user.id')
            .getRawMany<RawCount>(),
          this.dataSource
            .getRepository(UserWarning)
            .createQueryBuilder('warning')
            .innerJoin('warning.user', 'user')
            .select('user.id', 'userId')
            .addSelect('COUNT(warning.id)', 'count')
            .where('user.id IN (:...userIds)', { userIds })
            .groupBy('user.id')
            .getRawMany<RawCount>(),
        ])
      : [[], [], [], [], [], []];

    const toCountMap = (...rows: RawCount[][]) => {
      const counts = new Map<number, number>();
      for (const row of rows.flat()) {
        const userId = Number(row.userId);
        counts.set(userId, (counts.get(userId) ?? 0) + Number(row.count));
      }
      return counts;
    };

    const lessonsByUserId = toCountMap(
      lessonLearnerCounts,
      lessonTeacherCounts,
    );
    const connectRequestsByUserId = toCountMap(
      requestLearnerCounts,
      requestTeacherCounts,
    );
    const transactionsByUserId = toCountMap(transactionCounts);
    const warningsByUserId = toCountMap(warningCounts);

    return {
      data: users.map((user) => ({
        id: user.id,
        fullName: user.fullName,
        phoneNumber: user.phoneNumber,
        status: UserStatus[user.userStatus],
        activity: {
          lessonsCount: lessonsByUserId.get(user.id) ?? 0,
          connectRequestsCount: connectRequestsByUserId.get(user.id) ?? 0,
          balanceTransactionsCount: transactionsByUserId.get(user.id) ?? 0,
        },
        warningsCount: warningsByUserId.get(user.id) ?? 0,
      })),
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.ceil(total / query.pageSize),
    };
  }

  async getAdminSummary(adminId: number) {
    const admin = await this.users.findOne({
      where: { id: adminId, isAdmin: true, deletedAt: IsNull() },
      select: { id: true },
    });

    if (!admin) {
      throw new ForbiddenException('Admin access required');
    }

    const [usersCount, purchaseOperationsCount, pendingSkillRequestsCount, warningsCount] =
      await Promise.all([
        this.users.count({ where: { deletedAt: IsNull() } }),
        this.dataSource.getRepository(Payment).count(),
        this.dataSource.getRepository(SkillRequest).count({
          where: { status: SkillRequestStatus.Pending },
        }),
        this.dataSource.getRepository(UserWarning).count(),
      ]);

    return {
      usersCount,
      purchaseOperationsCount,
      pendingSkillRequestsCount,
      warningsCount,
    };
  }

  async updateAdminUserStatus(
    adminId: number,
    userId: number,
    dto: UpdateAdminUserStatusDto,
  ) {
    const admin = await this.users.findOne({
      where: { id: adminId, isAdmin: true, deletedAt: IsNull() },
      select: { id: true },
    });

    if (!admin) {
      throw new ForbiddenException('Admin access required');
    }

    const user = await this.users.findOne({
      where: { id: userId, deletedAt: IsNull() },
      select: { id: true, fullName: true, userStatus: true },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const newStatus = UserStatus[dto.status];
    if (user.userStatus === newStatus) {
      throw new BadRequestException('User already has this status');
    }

    user.userStatus = newStatus;
    await this.users.save(user);

    return {
      id: user.id,
      fullName: user.fullName,
      status: UserStatus[user.userStatus],
    };
  }

  async updateMyProfile(
    userId: number,
    dto: UpdateUserProfileDto,
    file?: UploadedPhoto,
  ) {
    if (Object.keys(dto).length === 0 && !file) {
      throw new BadRequestException(
        'At least one profile field is required',
      );
    }

    const user = await this.users.findOne({
      where: { id: userId, deletedAt: IsNull() },
      relations: { governorate: true },
      select: {
        id: true,
        fullName: true,
        profileImage: true,
        bio: true,
        address: true,
        governorate: { id: true, name: true },
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const previousProfileImage = user.profileImage;

    if (dto.FullName !== undefined) {
      user.fullName = dto.FullName;
    }

    if (dto.Bio !== undefined) {
      user.bio = dto.Bio;
    }

    if (dto.Address !== undefined) {
      user.address = dto.Address;
    }

    if (dto.GovernorateId !== undefined) {
      const governorate = await this.governorates.findOneBy({
        id: dto.GovernorateId,
      });

      if (!governorate) {
        throw new BadRequestException('GovernorateId does not exist');
      }

      user.governorate = governorate;
    }

    const uploadedProfileImage = file
      ? await this.photos.savePhoto(file)
      : undefined;

    if (uploadedProfileImage) {
      user.profileImage = uploadedProfileImage;
    }

    let updatedUser: User;

    try {
      updatedUser = await this.users.save(user);
    } catch (error) {
      if (uploadedProfileImage) {
        await this.photos.deletePhoto(uploadedProfileImage);
      }

      throw error;
    }

    if (updatedUser.profileImage !== previousProfileImage) {
      await this.photos.deletePhoto(previousProfileImage);
    }

    return {
      id: updatedUser.id,
      fullName: updatedUser.fullName,
      profileImage: updatedUser.profileImage,
      bio: updatedUser.bio,
      governorate: updatedUser.governorate.name,
      address: updatedUser.address,
    };
  }

}