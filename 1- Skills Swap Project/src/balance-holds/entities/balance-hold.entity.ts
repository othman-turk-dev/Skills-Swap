import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
  ManyToOne,
} from 'typeorm';


import { BalanceTransaction } from '../../balance-transactions/entities/balance-transaction.entity';
import { Lesson } from '../../lessons/entity/lessons.entity';
import { BalanceHoldStatus } from '../../tools/enums/enums';
import { User } from '../../users/entity/users.entity';
@Entity({ name: 'BalanceHolds' })
@Check(
  'CHK_BalanceHolds_Status',
  '`Status` IN (1, 2, 3)',
)
@Check(
  'CHK_BalanceHolds_StatusDates',
  `(
    (\`Status\` = 1 AND \`ReleasedAt\` IS NULL AND \`ConsumedAt\` IS NULL)
    OR (\`Status\` = 2 AND \`ReleasedAt\` IS NOT NULL AND \`ConsumedAt\` IS NULL)
    OR (\`Status\` = 3 AND \`ReleasedAt\` IS NULL AND \`ConsumedAt\` IS NOT NULL)
  )`,
)
@Check(
  'CHK_BalanceHolds_Amount',
  '`Amount` > 0',
)
export class BalanceHold {
  @PrimaryGeneratedColumn({ name: 'Id', type: 'int' })
  id: number;

  @OneToOne(
    () => Lesson,
    (lesson) => lesson.balanceHold,
    {
      nullable: false,
      onDelete: 'NO ACTION',
    },
  )
  @JoinColumn({ name: 'LessonId' })
  lesson: Lesson;

  @ManyToOne(() => User, (user) => user.balanceHolds, {
  nullable: false,
  onDelete: 'NO ACTION',
  })
  @JoinColumn({ name: 'UserId' })
  user: User;

  @Column({
    name: 'Amount',
    type: 'decimal',
    precision: 12,
    scale: 2,
  })
  amount: string;

  @Column({
    name: 'Status',
    type: 'tinyint',
    unsigned: true,
    default: BalanceHoldStatus.Active,
  })
  status: BalanceHoldStatus;

  @CreateDateColumn({
    name: 'CreatedAt',
    type: 'datetime',
    precision: 3,
    default: () => 'CURRENT_TIMESTAMP(3)',
  })
  createdAt: Date;

  @Column({
    name: 'ReleasedAt',
    type: 'datetime',
    precision: 3,
    nullable: true,
  })
  releasedAt: Date | null;

  @Column({
    name: 'ConsumedAt',
    type: 'datetime',
    precision: 3,
    nullable: true,
  })
  consumedAt: Date | null;

  @OneToMany(
    () => BalanceTransaction,
    (transaction) => transaction.balanceHold,
  )
  balanceTransactions: BalanceTransaction[];
}