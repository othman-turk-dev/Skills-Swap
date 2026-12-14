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

import { BalanceTransaction } from '../../balance-transactions/entities/balance-transaction.entity';
import { User } from '../../users/entity/users.entity';
@Entity({ name: 'Payments' })
@Check('CHK_Payments_PurchasedBalance', '`PurchasedBalance` > 0')
@Check('CHK_Payments_Amount', '`Amount` > 0')
export class Payment {
  @PrimaryGeneratedColumn({ name: 'Id', type: 'int' })
  id: number;

  @ManyToOne(() => User, (user) => user.payments, {
    nullable: false,
    onDelete: 'NO ACTION',
  })
  @JoinColumn({ name: 'UserId' })
  user: User;

  @ManyToOne(() => User, (user) => user.paymentsAdded, {
    nullable: false,
    onDelete: 'NO ACTION',
  })
  @JoinColumn({ name: 'AddedByUserId' })
  addedByUser: User;

  @Column({
    name: 'PurchasedBalance',
    type: 'decimal',
    precision: 12,
    scale: 2,
  })
  purchasedBalance: string;

  @Column({
    name: 'Amount',
    type: 'decimal',
    precision: 10,
    scale: 2,
  })
  amount: string;

  @CreateDateColumn({
    name: 'CreatedAt',
    type: 'datetime',
    precision: 3,
    default: () => 'CURRENT_TIMESTAMP(3)',
  })
  createdAt: Date;

  @OneToMany(() => BalanceTransaction, (transaction) => transaction.payment)
  balanceTransactions: BalanceTransaction[];
}
