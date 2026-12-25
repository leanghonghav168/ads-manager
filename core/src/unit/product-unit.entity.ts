import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { Product } from '../product/product.entity.js';
import { UnitName } from './unit-name.entity.js';

@Entity({ name: 'product_units' })
@Index(['product_id', 'unit_id'], { unique: true })
export class ProductUnit {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'int' })
  product_id!: number;

  @ManyToOne(() => Product, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'product_id' })
  product?: Relation<Product>;

  @Column({ type: 'int' })
  unit_id!: number;

  @ManyToOne(() => UnitName, { onDelete: 'RESTRICT', eager: true })
  @JoinColumn({ name: 'unit_id' })
  unit?: Relation<UnitName>;

  @Column({ type: 'int', default: 1 })
  conversion_to_base!: number;

  @Column({ type: 'boolean', default: false })
  is_base_unit!: boolean;

  @Column({ type: 'boolean', default: false })
  is_default_purchase!: boolean;

  @Column({ type: 'boolean', default: false })
  is_default_sell!: boolean;

  @Column({ type: 'varchar', length: 120, nullable: true })
  barcode!: string | null;

  @Column({ type: 'boolean', default: true })
  is_active!: boolean;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at!: Date;
}
