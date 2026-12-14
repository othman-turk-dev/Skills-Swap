
import {
  Column,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../../users/entity/users.entity';

@Entity({ name: 'Governorates' })
export class Governorate {
  @PrimaryGeneratedColumn({ name: 'Id', type: 'int' })
  id: number;

  @Column({
    name: 'Name',
    type: 'varchar',
    length: 100,
    unique: true,
  })
  name: string;

  @OneToMany(() => User, (user) => user.governorate)
  users: User[];
}
