
import { Column, Entity, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { UserLanguage } from '../../user-languages/entity/user-languages.entity';

@Entity({ name: 'Languages' })
export class Language {
  @PrimaryGeneratedColumn({ name: 'Id', type: 'int' })
  id: number;

  @Column({
    name: 'Name',
    type: 'varchar',
    length: 100,
    unique: true,
  })
  name: string;

  @OneToMany(() => UserLanguage, (userLanguage) => userLanguage.language)
  userLanguages: UserLanguage[];
}
