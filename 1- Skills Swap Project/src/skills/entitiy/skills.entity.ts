import {
  Column,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { UserSkill } from '../../user-skills/entity/user-skills.entity';
import { Lesson } from '../../lessons/entity/lessons.entity';

@Entity({ name: 'Skills' })
export class Skill {
  @PrimaryGeneratedColumn({ name: 'Id', type: 'int' })
  id: number;

  @Column({
    name: 'Name',
    type: 'varchar',
    length: 100,
    unique: true,
  })
  name: string;

  @Column({
    name: 'Description',
    type: 'varchar',
    length: 500,
    nullable: true,
  })
  description: string | null;

  @Column({
    name: 'IsActive',
    type: 'boolean',
    default: true,
  })
  isActive: boolean;

  @OneToMany(() => UserSkill, (userSkill) => userSkill.skill)
  userSkills: UserSkill[];

  @OneToMany(() => Lesson, (lesson) => lesson.skill)
  lessons: Lesson[];
}