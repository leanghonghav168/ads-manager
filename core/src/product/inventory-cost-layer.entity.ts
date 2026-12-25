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
import { nonNullNumericTransformer } from '../common/numeric.util.js';
import { ProductMaxOption } from './product-max-option.entity.js';
import { PurchaseItem } from './purchase-item.entity.js';

@Entity({ name: 'inventory_cost_layers' })
@Index(['product_max_option_id', 'stock_in_date', 'id'])
export class InventoryCostLayer {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'int' })
  product_max_option_id!: number;

  @ManyToOne(() => ProductMaxOption, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'product_max_option_id' })
  product_max_option?: Relation<ProductMaxOption>;

  @Column({ type: 'int', nullable: true })
  purchase_item_id!: number | null;

  @ManyToOne(() => PurchaseItem, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'purchase_item_id' })
  purchase_item?: Relation<PurchaseItem> | null;

  @Column({ type: 'int', nullable: true })
  legacy_stock_batch_id!: number | null;

  @Column({ type: 'int' })
  initial_qty_base!: number;

  @Column({ type: 'int' })
  remaining_qty_base!: number;

  @Column({
    type: 'numeric',
    precision: 14,
    scale: 6,
    default: 0,
    transformer: nonNullNumericTransformer,
  })
  unit_cost_base!: number;

  @Column({
    type: 'numeric',
    precision: 12,
    scale: 4,
    default: 0,
    transformer: nonNullNumericTransformer,
  })
  initial_cost!: number;

  @Column({
    type: 'numeric',
    precision: 12,
    scale: 4,
    default: 0,
    transformer: nonNullNumericTransformer,
  })
  remaining_cost!: number;

  @Column({ type: 'date' })
  stock_in_date!: string;

  @Column({ type: 'date', nullable: true })
  expired_date!: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at!: Date;
}
