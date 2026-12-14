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

@Entity({ name: 'DisputeEvidences' })
export class DisputeEvidence {
  @PrimaryGeneratedColumn({ name: 'Id', type: 'int' })
  id: number;

  @ManyToOne(() => Dispute, (dispute) => dispute.evidences, {
    nullable: false,
    onDelete: 'NO ACTION',
  })
  @JoinColumn({ name: 'DisputeId' })
  dispute: Dispute;

  @ManyToOne(() => User, (user) => user.disputeEvidences, {
    nullable: false,
    onDelete: 'NO ACTION',
  })
  @JoinColumn({ name: 'SubmittedByUserId' })
  submittedByUser: User;

  @Column({
    name: 'FileUrl',
    type: 'varchar',
    length: 2048,
  })
  fileUrl: string;

  @Column({
    name: 'FileName',
    type: 'varchar',
    length: 255,
  })
  fileName: string;

  @CreateDateColumn({
    name: 'CreatedAt',
    type: 'datetime',
    precision: 3,
    default: () => 'CURRENT_TIMESTAMP(3)',
  })
  createdAt: Date;
}
