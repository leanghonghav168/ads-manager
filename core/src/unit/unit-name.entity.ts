import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity({ name: 'unit_name' })
export class UnitName {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'varchar', length: 80, unique: true })
  name!: string;

  @Column({ type: 'boolean', default: true })
  active!: boolean;
}
