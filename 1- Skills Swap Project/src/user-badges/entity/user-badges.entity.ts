
import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';

import { User } from '../../users/entity/users.entity';
import { Badge } from '../../badges/entity/badges.entity';

@Entity({ name: 'UserBadges' })
@Unique('UQ_UserBadges_User_Badge', ['user', 'badge'])
export class UserBadge {
  @PrimaryGeneratedColumn({ name: 'Id', type: 'int' })
  id: number;

  @Column({
    name: 'AwardedAt',
    type: 'datetime',
    precision: 3,
    default: () => 'CURRENT_TIMESTAMP(3)',
  })
  awardedAt: Date;

  @Column({
    name: 'RevokedAt',
    type: 'datetime',
    precision: 3,
    nullable: true,
  })
  revokedAt: Date | null;

  @ManyToOne(() => User, (user) => user.userBadges, {
    nullable: false,
    onDelete: 'NO ACTION',
  })
  @JoinColumn({ name: 'UserId' })
  user: User;

  @ManyToOne(() => Badge, (badge) => badge.userBadges, {
    nullable: false,
    onDelete: 'NO ACTION',
  })
  @JoinColumn({ name: 'BadgeId' })
  badge: Badge;

  @ManyToOne(() => User, (user) => user.awardedBadges, {
    nullable: true,
  })
  @JoinColumn({ name: 'AwardedByUserId' })
  awardedBy: User | null;

  @ManyToOne(() => User, (user) => user.revokedBadges, {
    nullable: true,
  })
  @JoinColumn({ name: 'RevokedByUserId' })
  revokedBy: User | null;
}
