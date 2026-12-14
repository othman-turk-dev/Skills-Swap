
import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';

import { ConnectRequestStatus } from '../../tools/enums/enums';
import { User } from '../../users/entity/users.entity';
import { Lesson } from '../../lessons/entity/lessons.entity';

@Entity({ name: 'ConnectRequests' })
@Check(
  'CHK_ConnectRequests_Status',
  '`Status` IN (1, 2, 3, 4, 5, 6, 7)',
)
@Check(
  'CHK_ConnectRequests_DifferentUsers',
  '`LearnerUserId` <> `TeacherUserId`',
)
export class ConnectRequest {
  @PrimaryGeneratedColumn({ name: 'Id', type: 'int' })
  id: number;

  @ManyToOne(() => User, (user) => user.learnerConnectRequests, {
    nullable: false,
    onDelete: 'NO ACTION',
  })
  @JoinColumn({ name: 'LearnerUserId' })
  learner: User;

  @ManyToOne(() => User, (user) => user.teacherConnectRequests, {
    nullable: false,
    onDelete: 'NO ACTION',
  })
  @JoinColumn({ name: 'TeacherUserId' })
  teacher: User;

  @Column({
    name: 'Message',
    type: 'varchar',
    length: 1000,
    nullable: true,
  })
  message: string | null;

  @Column({
    name: 'Status',
    type: 'tinyint',
    unsigned: true,
    default: ConnectRequestStatus.Pending,
  })
  status: ConnectRequestStatus;

  @CreateDateColumn({
    name: 'CreatedAt',
    type: 'datetime',
    precision: 3,
    default: () => 'CURRENT_TIMESTAMP(3)',
  })
  createdAt: Date;

  @OneToMany(() => Lesson, (lesson) => lesson.connectRequest)
  lessons: Lesson[];
}
