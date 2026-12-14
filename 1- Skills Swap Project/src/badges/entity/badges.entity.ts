
import {
  Column,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';

import { UserBadge } from '../../user-badges/entity/user-badges.entity';

@Entity({ name: 'Badges' })
export class Badge {
  @PrimaryGeneratedColumn({ name: 'Id', type: 'int' })
  id: number;

  @Column({
    name: 'Name',
    type: 'varchar',
    length: 50,
    unique: true,
  })
  name: string;

  @Column({
    name: 'Description',
    type: 'varchar',
    length: 250,
    nullable: true,
  })
  description: string | null;

  @Column({
    name: 'IconUrl',
    type: 'varchar',
    length: 500,
    nullable: true,
  })
  iconUrl: string | null;

  @Column({
    name: 'IsActive',
    type: 'boolean',
    default: true,
  })
  isActive: boolean;

  @OneToMany(() => UserBadge, (userBadge) => userBadge.badge)
  userBadges: UserBadge[];
}
