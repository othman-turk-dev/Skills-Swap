import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';

import { BalanceHold } from '../../balance-holds/entities/balance-hold.entity';
import { Payment } from '../../payments/entities/payment.entity';
import { TransactionType } from '../../tools/enums/enums';
import { Lesson } from '../../lessons/entity/lessons.entity';
import { User } from '../../users/entity/users.entity';

@Check('CHK_BalanceTransactions_Type', '`Type` IN (1, 2, 3, 4, 5, 6)')
@Entity({ name: 'BalanceTransactions' })
export class BalanceTransaction {
  @PrimaryGeneratedColumn({ name: 'Id', type: 'int' })
  id: number;

  @ManyToOne(() => User, (user) => user.balanceTransactions, {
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
    name: 'Type',
    type: 'tinyint',
    unsigned: true,
  })
  type: TransactionType;

  @ManyToOne(() => Lesson, (lesson) => lesson.balanceTransactions, {
    nullable: true,
    onDelete: 'NO ACTION',
  })
  @JoinColumn({ name: 'LessonId' })
  lesson: Lesson | null;

  @ManyToOne(() => Payment, (payment) => payment.balanceTransactions, {
    nullable: true,
    onDelete: 'NO ACTION',
  })
  @JoinColumn({ name: 'PaymentId' })
  payment: Payment | null;

  @ManyToOne(
    () => BalanceHold,
    (balanceHold) => balanceHold.balanceTransactions,
    {
      nullable: true,
      onDelete: 'NO ACTION',
    },
  )
  @JoinColumn({ name: 'BalanceHoldId' })
  balanceHold: BalanceHold | null;

  @Column({
    name: 'Description',
    type: 'varchar',
    length: 500,
    nullable: true,
  })
  description: string | null;

  @CreateDateColumn({
    name: 'CreatedAt',
    type: 'datetime',
    precision: 3,
    default: () => 'CURRENT_TIMESTAMP(3)',
  })
  createdAt: Date;
}
