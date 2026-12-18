import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { UnitName } from './unit-name.entity.js';

@Entity({ name: 'unit_type' })
export class UnitType {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'int', nullable: true })
  unit_name_id!: number | null;

  @ManyToOne(() => UnitName, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'unit_name_id' })
  unit_name_ref?: UnitName | null;

  @Column({ type: 'varchar', length: 80 })
  name!: string;

  @Column({ type: 'int', nullable: true })
  item_unit_id!: number | null;

  @ManyToOne(() => UnitName, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'item_unit_id' })
  item_unit_ref?: UnitName | null;

  @Column({ type: 'varchar', length: 80, nullable: true })
  item_name!: string | null;

  @Column({ type: 'int', default: 1 })
  item!: number;

  @Column({ type: 'boolean', default: true })
  active!: boolean;
}
