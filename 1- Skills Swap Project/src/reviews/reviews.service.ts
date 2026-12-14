import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { CreateReviewDto } from './dto/create-review.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull } from 'typeorm';
import { UserStatus, LessonStatus } from '../tools/enums/enums';
import { User } from '../users/entity/users.entity';
import { Lesson } from '../lessons/entity/lessons.entity';
import { Review } from './entity/reviews.entity';

@Injectable()

export class ReviewsService {
    @InjectRepository(User)
    private readonly users: Repository<User>;
    @InjectRepository(Lesson)
    private readonly lessonRepository: Repository<Lesson>;
    @InjectRepository(Review)
    private readonly reviewRepository: Repository<Review>;

    async createReview(
        lessonId: number,
        userId: number,
        dto: CreateReviewDto,
    ) {
        const user = await this.users.findOne({
            where: {
                id: userId,
                userStatus: UserStatus.Active,
                deletedAt: IsNull(),
            },
        });

        if (!user) {
            throw new ForbiddenException('User is not active');
        }

        const lesson = await this.lessonRepository.findOne({
            where: { id: lessonId },
            relations: {
                connectRequest: {
                    learner: true,
                    teacher: true,
                },
            },
        });

        if (!lesson) {
            throw new NotFoundException('Lesson not found');
        }

        if (lesson.status !== LessonStatus.Completed) {
            throw new BadRequestException(
                'You can only review a completed lesson',
            );
        }

        const learnerId = lesson.connectRequest.learner.id;
        const teacherId = lesson.connectRequest.teacher.id;

        let reviewedUserId: number;

        if (userId === learnerId) {
            reviewedUserId = teacherId;
        } else if (userId === teacherId) {
            reviewedUserId = learnerId;
        } else {
            throw new ForbiddenException(
                'You are not a participant in this lesson',
            );
        }

        const existingReview = await this.reviewRepository.findOne({
            where: {
                lesson: { id: lessonId },
                reviewer: { id: userId },
            },
        });

        if (existingReview) {
            throw new ConflictException(
                'You have already reviewed this lesson',
            );
        }

        const review = this.reviewRepository.create({
            lesson: { id: lessonId },
            reviewer: { id: userId },
            reviewed: { id: reviewedUserId },
            rating: dto.rating,
            comment: dto.comment ?? null,
        });

        const savedReview = await this.reviewRepository.save(review);

        return {
            id: savedReview.id,
            lessonId: lessonId,
            reviewerUserId: userId,
            reviewedUserId,
            rating: savedReview.rating,
            comment: savedReview.comment,
            createdAt: savedReview.createdAt,
        };
    }
}
