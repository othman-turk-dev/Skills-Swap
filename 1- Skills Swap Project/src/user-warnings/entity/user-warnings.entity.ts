
import {
  Check,
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';

import { User } from '../../users/entity/users.entity';
import { WarningType } from '../../tools/enums/enums';

@Entity({ name: 'UserWarnings' })
@Check('CHK_UserWarnings_WarningType', '`WarningType` IN (1, 2, 3, 4, 5)')
export class UserWarning {
  @PrimaryGeneratedColumn({ name: 'Id', type: 'int' })
  id: number;

  @Column({
    name: 'WarningType',
    type: 'tinyint',
    unsigned: true,
  })
  warningType: WarningType;

  @Column({
    name: 'Reason',
    type: 'varchar',
    length: 500,
  })
  reason: string;

  @Column({
    name: 'Notes',
    type: 'varchar',
    length: 1000,
    nullable: true,
  })
  notes: string | null;

  @Column({
    name: 'CreatedAt',
    type: 'datetime',
    precision: 3,
    default: () => 'CURRENT_TIMESTAMP(3)',
  })
  createdAt: Date;

  @ManyToOne(() => User, (user) => user.receivedWarnings, {nullable:false})
  @JoinColumn({ name: 'UserId' })
  user: User;

  @ManyToOne(() => User, (user) => user.issuedWarnings, {nullable:false})
  @JoinColumn({ name: 'AdminId' })
  admin: User;
}
