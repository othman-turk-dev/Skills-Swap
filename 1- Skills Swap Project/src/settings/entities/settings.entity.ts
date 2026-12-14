import {
  Column,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity({ name: 'Settings' })
export class Setting {
  @PrimaryGeneratedColumn({ name: 'Id', type: 'int' })
  id: number;

  @Column({
    name: 'Key',
    type: 'varchar',
    length: 100,
    unique: true,
  })
  key: string;

  @Column({
    name: 'Value',
    type: 'varchar',
    length: 1000,
  })
  value: string;

  @Column({
    name: 'Description',
    type: 'varchar',
    length: 500,
    nullable: true,
  })
  description: string | null;

  @UpdateDateColumn({
    name: 'UpdatedAt',
    type: 'datetime',
    precision: 3,
    default: () => 'CURRENT_TIMESTAMP(3)',
    onUpdate: 'CURRENT_TIMESTAMP(3)',
  })
  updatedAt: Date;
}