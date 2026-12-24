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
import {
  type CostInputMode,
  nonNullNumericTransformer,
} from '../common/numeric.util.js';
import { ProductMaxOption } from './product-max-option.entity.js';

@Entity({ name: 'stock_batch' })
@Index(['product_max_option_id', 'expired_date'])
export class StockBatch {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'int' })
  product_max_option_id!: number;

  @ManyToOne(() => ProductMaxOption, (maxOption) => maxOption.batches, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'product_max_option_id' })
  product_max_option?: Relation<ProductMaxOption>;

  @Column({ type: 'int' })
  qty_in!: number;

  @Column({ type: 'int' })
  qty_remaining!: number;

  @Column({ type: 'int', default: 0 })
  unit_qty_in?: number;

  @Column({ type: 'int', default: 0 })
  item_qty_in?: number;

  @Column({ type: 'int', default: 0 })
  free_qty?: number;

  @Column({ type: 'varchar', length: 20, default: 'total' })
  cost_input_mode?: CostInputMode;

  @Column({
    type: 'numeric',
    precision: 12,
    scale: 4,
    default: 0,
    transformer: nonNullNumericTransformer,
  })
  gross_cost?: number;

  @Column({
    type: 'numeric',
    precision: 12,
    scale: 4,
    default: 0,
    transformer: nonNullNumericTransformer,
  })
  extra_fee?: number;

  @Column({
    type: 'numeric',
    precision: 12,
    scale: 4,
    default: 0,
    transformer: nonNullNumericTransformer,
  })
  supplier_discount?: number;

  @Column({
    type: 'numeric',
    precision: 12,
    scale: 4,
    default: 0,
    transformer: nonNullNumericTransformer,
  })
  total_cost?: number;

  @Column({
    type: 'numeric',
    precision: 14,
    scale: 6,
    default: 0,
    transformer: nonNullNumericTransformer,
  })
  cost_per_item?: number;

  @Column({
    type: 'numeric',
    precision: 12,
    scale: 4,
    default: 0,
    transformer: nonNullNumericTransformer,
  })
  cost_per_unit?: number;

  @Column({ type: 'varchar', length: 180, nullable: true })
  supplier_name?: string | null;

  @Column({ type: 'date' })
  stock_in_date!: string;

  @Column({ type: 'date', nullable: true })
  expired_date!: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  note!: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at!: Date;
}
