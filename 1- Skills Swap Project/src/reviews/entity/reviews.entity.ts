import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';

import { Lesson } from '../../lessons/entity/lessons.entity';
import { User } from '../../users/entity/users.entity';

@Entity({ name: 'Reviews' })
@Unique('UQ_Reviews_Lesson_Reviewer', ['lesson', 'reviewer'])
@Check('CHK_Reviews_Rating', '`Rating` BETWEEN 1 AND 5')
@Check('CHK_Reviews_DifferentUsers', '`ReviewerUserId` <> `ReviewedUserId`')
export class Review {
  @PrimaryGeneratedColumn({ name: 'Id', type: 'int' })
  id: number;

  @ManyToOne(() => Lesson, (lesson) => lesson.reviews, {
    nullable: false,
    onDelete: 'NO ACTION',
  })
  @JoinColumn({ name: 'LessonId' })
  lesson: Lesson;

  @ManyToOne(() => User, (user) => user.reviews, {
    nullable: false,
    onDelete: 'NO ACTION',
  })
  @JoinColumn({ name: 'ReviewerUserId' })
  reviewer: User;

  @ManyToOne(() => User, (user) => user.receivedReviews, {
    nullable: false,
    onDelete: 'NO ACTION',
  })
  @JoinColumn({ name: 'ReviewedUserId' })
  reviewed: User;

  @Column({
    name: 'Rating',
    type: 'tinyint',
    unsigned: true,
  })
  rating: number;

  @Column({
    name: 'Comment',
    type: 'varchar',
    length: 1000,
    nullable: true,
  })
  comment: string | null;

  @CreateDateColumn({
    name: 'CreatedAt',
    type: 'datetime',
    precision: 3,
    default: () => 'CURRENT_TIMESTAMP(3)',
  })
  createdAt: Date;
}
