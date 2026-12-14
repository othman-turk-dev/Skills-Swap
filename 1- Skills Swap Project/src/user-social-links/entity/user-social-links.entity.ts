
import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../../users/entity/users.entity';

@Entity({ name: 'UserSocialLinks' })
export class UserSocialLink {
  @PrimaryGeneratedColumn({ name: 'Id', type: 'int' })
  id: number;

  @Column({
    name: 'Platform',
    type: 'varchar',
    length: 30,
  })
  platform: string;

  @Column({
    name: 'Url',
    type: 'varchar',
    length: 500,
  })
  url: string;

  @Column({
    name: 'CreatedAt',
    type: 'datetime',
    precision: 3,
    default: () => 'CURRENT_TIMESTAMP(3)',
  })
  createdAt: Date;

  @ManyToOne(() => User, (user) => user.userSocialLinks, { nullable: false })
  @JoinColumn({ name: 'UserId' })
  user: User;
}
