import {
    Injectable,
    NotFoundException,
    BadRequestException,
    ConflictException,
} from '@nestjs/common';

import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository, DataSource } from 'typeorm';
import { User } from '../users/entity/users.entity';
import { Skill } from '../skills/entitiy/skills.entity';
import { SkillRequest } from './entity/skill-requests.entity';
import {
    SkillRequestStatus,
    SkillType,
} from '../tools/enums/enums';
import { CreateSkillRequestDto } from './dto/create-skill-request.dto';
import { GetSkillRequestsQueryDto } from './dto/get-skill-requests-query.dto';
import { ReviewSkillRequestDto } from './dto/review-skill-request.dto';
import { UserSkill } from '../user-skills/entity/user-skills.entity';

@Injectable()
export class SkillRequestsService {
    constructor(
        @InjectRepository(User)
        private readonly userRepository: Repository<User>,

        @InjectRepository(Skill)
        private readonly skillRepository: Repository<Skill>,
        @InjectRepository(UserSkill)
        private readonly userSkillRepository: Repository<UserSkill>,

        @InjectRepository(SkillRequest)
        private readonly skillRequestRepository: Repository<SkillRequest>,
        private readonly dataSource: DataSource,
    ) { }

    async createSkillRequest(
        userId: number,
        dto: CreateSkillRequestDto,
    ) {
        const user = await this.userRepository.findOne({
            where: {
                id: userId,
                deletedAt: IsNull(),
            },
        });

        if (!user) {
            throw new NotFoundException('User not found');
        }

        const name = dto.name.trim();

        if (!name) {
            throw new BadRequestException(
                'Skill name is required',
            );
        }

        const existingSkill = await this.skillRepository.findOne({
            where: {
                name: name,
            },
        });

        if (existingSkill) {
            throw new ConflictException(
                'This skill already exists',
            );
        }

        if (dto.type === 1) {
            if (
                dto.hourlyRate !== undefined &&
                dto.hourlyRate !== null
            ) {
                throw new BadRequestException(
                    'Hourly rate must be null for SEEK',
                );
            }
        }

        if (dto.type === 2) {
            if (
                dto.hourlyRate === undefined ||
                dto.hourlyRate === null ||
                dto.hourlyRate <= 0
            ) {
                throw new BadRequestException(
                    'Hourly rate is required and must be greater than zero for OFFER',
                );
            }
        }

        const existingRequest =
            await this.skillRequestRepository.findOne({
                where: {
                    user: {
                        id: userId,
                    },
                    name: name,
                    status: SkillRequestStatus.Pending,
                },
            });

        if (existingRequest) {
            throw new ConflictException(
                'You already have a pending request for this skill',
            );
        }

        const skillRequest = this.skillRequestRepository.create({
            user: user,
            name: name,
            description: dto.description ?? null,
            type: dto.type as SkillType,
            experienceLevel: dto.experienceLevel ?? null,
            hourlyRate:
                dto.type === 2
                    ? String(dto.hourlyRate)
                    : null,
            status: SkillRequestStatus.Pending,
        });

        const savedRequest =
            await this.skillRequestRepository.save(skillRequest);

        return {
            id: savedRequest.id,
            name: savedRequest.name,
            description: savedRequest.description,
            type: savedRequest.type,
            experienceLevel: savedRequest.experienceLevel,
            hourlyRate: savedRequest.hourlyRate,
            status: savedRequest.status,
            createdAt: savedRequest.createdAt,
        };
    }

    async getAllSkillRequests(query: GetSkillRequestsQueryDto) {
        const page = query.page ?? 1;
        const limit = query.limit ?? 10;

        const [requests, total] =
            await this.skillRequestRepository.findAndCount({
                where:
                    query.status !== undefined
                        ? { status: query.status as SkillRequestStatus }
                        : {},

                relations: {
                    user: true,
                },

                select: {
                    id: true,
                    name: true,
                    description: true,
                    type: true,
                    experienceLevel: true,
                    hourlyRate: true,
                    status: true,
                    createdAt: true,

                    user: {
                        id: true,
                        fullName: true,
                        profileImage: true,
                    },
                },

                order: {
                    createdAt: 'DESC',
                },

                skip: (page - 1) * limit,
                take: limit,
            });

        return {
            data: requests.map((request) => ({
                id: request.id,
                name: request.name,
                description: request.description,
                type: request.type,
                experienceLevel: request.experienceLevel,
                hourlyRate: request.hourlyRate,
                status: request.status,
                createdAt: request.createdAt,

                user: {
                    id: request.user.id,
                    fullName: request.user.fullName,
                    profileImage: request.user.profileImage,
                },
            })),

            pagination: {
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit),
            },
        };
    }

    async reviewSkillRequest(
        requestId: number,
        adminUserId: number,
        dto: ReviewSkillRequestDto,
    ) {
        return this.dataSource.transaction(async (manager) => {
            const skillRequestRepository =
                manager.getRepository(SkillRequest);

            const skillRepository =
                manager.getRepository(Skill);

            const userSkillRepository =
                manager.getRepository(UserSkill);

            const skillRequest = await skillRequestRepository.findOne({
                where: {
                    id: requestId,
                },
                relations: {
                    user: true,
                },
                lock: {
                    mode: 'pessimistic_write',
                },
            });

            if (!skillRequest) {
                throw new NotFoundException('Skill request not found');
            }

            if (skillRequest.status !== SkillRequestStatus.Pending) {
                throw new ConflictException(
                    'This skill request has already been reviewed',
                );
            }

            if (
                dto.status !== SkillRequestStatus.Approved &&
                dto.status !== SkillRequestStatus.Rejected
            ) {
                throw new BadRequestException(
                    'Status must be Approved or Rejected',
                );
            }

            if (dto.status === SkillRequestStatus.Approved) {
                if (
                    !skillRequest.experienceLevel ||
                    ![1, 2, 3, 4].includes(skillRequest.experienceLevel)
                ) {
                    throw new BadRequestException(
                        'Valid experience level is required to approve this request',
                    );
                }

                if (skillRequest.type === SkillType.SEEK) {
                    if (skillRequest.hourlyRate !== null) {
                        throw new BadRequestException(
                            'Hourly rate must be null for SEEK',
                        );
                    }
                } else if (skillRequest.type === SkillType.OFFER) {
                    const hourlyRate = Number(skillRequest.hourlyRate);

                    if (
                        skillRequest.hourlyRate === null ||
                        !Number.isFinite(hourlyRate) ||
                        hourlyRate <= 0
                    ) {
                        throw new BadRequestException(
                            'Hourly rate must be greater than zero for OFFER',
                        );
                    }
                } else {
                    throw new BadRequestException('Invalid skill type');
                }

               const skillName = skillRequest.name.trim();

                let skill = await skillRepository.findOne({
                    where: {
                        name: skillName,
                    },
                });

                if (!skill) {
                    skill = skillRepository.create({
                        name: skillName,
                        description: skillRequest.description,
                        isActive: true,
                    });

                    skill = await skillRepository.save(skill);
                }

                const existingUserSkill =
                    await userSkillRepository.findOne({
                        where: {
                            user: {
                                id: skillRequest.user.id,
                            },
                            skill: {
                                id: skill.id,
                            },
                            skillType: skillRequest.type,
                        },
                    });

                if (!existingUserSkill) {
                    const userSkill = userSkillRepository.create({
                        user: skillRequest.user,
                        skill,
                        skillType: skillRequest.type,
                        experienceLevel: skillRequest.experienceLevel,
                        hourlyRate:
                            skillRequest.type === SkillType.OFFER
                                ? skillRequest.hourlyRate
                                : null,
                        description: skillRequest.description,
                    });

                    await userSkillRepository.save(userSkill);
                }
            }

            skillRequest.status = dto.status as SkillRequestStatus;
            skillRequest.reviewedByAdmin = {
                id: adminUserId,
            } as User;
            skillRequest.reviewedAt = new Date();

            const savedRequest =
                await skillRequestRepository.save(skillRequest);

            return {
                id: savedRequest.id,
                name: savedRequest.name,
                description: savedRequest.description,
                type: savedRequest.type,
                experienceLevel: savedRequest.experienceLevel,
                hourlyRate: savedRequest.hourlyRate,
                status: savedRequest.status,
                reviewedAt: savedRequest.reviewedAt,
                reviewedByAdminId: adminUserId,
                user: {
                    id: skillRequest.user.id,
                    fullName: skillRequest.user.fullName,
                },
            };
        });
    }

}