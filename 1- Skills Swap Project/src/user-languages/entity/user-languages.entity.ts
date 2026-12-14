
import {
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';

import { User } from '../../users/entity/users.entity';
import { Language } from '../../languages/entity/languages.entity';

@Entity({ name: 'UserLanguages' })
@Unique('UQ_UserLanguages_User_Language', ['user', 'language'])
export class UserLanguage {
  @PrimaryGeneratedColumn({ name: 'Id', type: 'int' })
  id: number;

  @ManyToOne(() => User, (user) => user.userLanguages, {nullable: false})
  @JoinColumn({ name: 'UserId' })
  user: User;

  @ManyToOne(() => Language, (language) => language.userLanguages, {nullable: false})
  @JoinColumn({ name: 'LanguageId' })
  language: Language;
}
