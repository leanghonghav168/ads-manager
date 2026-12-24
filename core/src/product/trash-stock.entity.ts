import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { nonNullNumericTransformer } from '../common/numeric.util.js';

export type TrashStockSourceType = 'batch' | 'opening';

export const TRASH_STOCK_RETENTION_DAYS = 30;

@Entity({ name: 'trash_stock' })
@Index(['expires_at'])
@Index(['product_max_option_id'])
export class TrashStock {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'int' })
  product_id!: number;

  @Column({ type: 'int' })
  product_max_option_id!: number;

  @Column({ type: 'int', nullable: true })
  stock_batch_id!: number | null;

  @Column({ type: 'varchar', length: 20, default: 'batch' })
  source_type!: TrashStockSourceType;

  @Column({ type: 'varchar', length: 255 })
  product_name!: string;

  @Column({ type: 'varchar', length: 255 })
  option_label!: string;

  @Column({ type: 'varchar', length: 120, nullable: true })
  sku!: string | null;

  @Column({ type: 'int' })
  qty_removed!: number;

  @Column({ type: 'int', default: 1 })
  items_per_unit!: number;

  @Column({ type: 'int', default: 0 })
  unit_qty_removed!: number;

  @Column({ type: 'int', default: 0 })
  item_qty_removed!: number;

  @Column({ type: 'varchar', length: 120, nullable: true })
  unit_name!: string | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  item_unit_name!: string | null;

  @Column({
    type: 'numeric',
    precision: 14,
    scale: 6,
    default: 0,
    transformer: nonNullNumericTransformer,
  })
  cost_per_item!: number;

  @Column({
    type: 'numeric',
    precision: 12,
    scale: 4,
    default: 0,
    transformer: nonNullNumericTransformer,
  })
  cost_per_unit!: number;

  @Column({
    type: 'numeric',
    precision: 12,
    scale: 4,
    default: 0,
    transformer: nonNullNumericTransformer,
  })
  total_cost!: number;

  @Column({ type: 'varchar', length: 180, nullable: true })
  supplier_name!: string | null;

  @Column({ type: 'date', nullable: true })
  stock_in_date!: string | null;

  @Column({ type: 'date', nullable: true })
  expired_date!: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  reason!: string | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  removed_by!: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  deleted_at!: Date;

  @Column({ type: 'timestamptz' })
  expires_at!: Date;
}
