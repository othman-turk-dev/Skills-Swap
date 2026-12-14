import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Dispute } from './disputes.entity';
import { User } from '../../users/entity/users.entity';

@Entity({ name: 'DisputeSubmissions' })
export class DisputeSubmission {
  @PrimaryGeneratedColumn({ name: 'Id', type: 'int' })
  id: number;

  @ManyToOne(() => Dispute, (dispute) => dispute.submissions, {
    nullable: false,
    onDelete: 'NO ACTION',
  })
  @JoinColumn({ name: 'DisputeId' })
  dispute: Dispute;

  @ManyToOne(() => User, (user) => user.disputeSubmissions, {
    nullable: false,
    onDelete: 'NO ACTION',
  })
  @JoinColumn({ name: 'SubmittedByUserId' })
  submittedByUser: User;

  @Column({
    name: 'Description',
    type: 'varchar',
    length: 2000,
  })
  description: string;

  @CreateDateColumn({
    name: 'CreatedAt',
    type: 'datetime',
    precision: 3,
    default: () => 'CURRENT_TIMESTAMP(3)',
  })
  createdAt: Date;
}
