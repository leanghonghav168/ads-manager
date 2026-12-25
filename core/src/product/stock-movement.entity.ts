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
  type StockMovementType,
  nonNullNumericTransformer,
} from '../common/numeric.util.js';
import { InventoryCostLayer } from './inventory-cost-layer.entity.js';
import { ProductMaxOption } from './product-max-option.entity.js';
import { Product } from './product.entity.js';

@Entity({ name: 'stock_movements' })
@Index(['product_max_option_id', 'created_at'])
@Index(['movement_type', 'created_at'])
export class StockMovement {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'int', nullable: true })
  product_id!: number | null;

  @ManyToOne(() => Product, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'product_id' })
  product?: Relation<Product> | null;

  @Column({ type: 'int', nullable: true })
  product_max_option_id!: number | null;

  @ManyToOne(() => ProductMaxOption, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'product_max_option_id' })
  product_max_option?: Relation<ProductMaxOption> | null;

  @Column({ type: 'int', nullable: true })
  cost_layer_id!: number | null;

  @ManyToOne(() => InventoryCostLayer, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'cost_layer_id' })
  cost_layer?: Relation<InventoryCostLayer> | null;

  @Column({ type: 'varchar', length: 40 })
  movement_type!: StockMovementType;

  @Column({ type: 'int' })
  qty_change_base!: number;

  @Column({ type: 'int' })
  balance_after_base!: number;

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
  total_cost!: number;

  @Column({ type: 'varchar', length: 40, nullable: true })
  reference_type!: string | null;

  @Column({ type: 'int', nullable: true })
  reference_id!: number | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  reason!: string | null;

  @Column({ type: 'int', nullable: true })
  created_by_id!: number | null;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at!: Date;
}
