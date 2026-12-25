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
import { UnitName } from '../unit/unit-name.entity.js';
import { ProductMaxOption } from './product-max-option.entity.js';
import { Product } from './product.entity.js';

@Entity({ name: 'purchase_items' })
@Index(['product_max_option_id', 'purchase_date'])
export class PurchaseItem {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'int' })
  product_id!: number;

  @ManyToOne(() => Product, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'product_id' })
  product?: Relation<Product>;

  @Column({ type: 'int' })
  product_max_option_id!: number;

  @ManyToOne(() => ProductMaxOption, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'product_max_option_id' })
  product_max_option?: Relation<ProductMaxOption>;

  @Column({ type: 'int', nullable: true })
  unit_id!: number | null;

  @ManyToOne(() => UnitName, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'unit_id' })
  unit?: Relation<UnitName> | null;

  @Column({ type: 'varchar', length: 80, nullable: true })
  unit_name!: string | null;

  @Column({ type: 'int', default: 1 })
  items_per_unit!: number;

  @Column({ type: 'int', default: 0 })
  qty_input!: number;

  @Column({ type: 'int' })
  qty_base!: number;

  @Column({ type: 'int', default: 0 })
  free_qty_base!: number;

  @Column({ type: 'varchar', length: 20, default: 'total' })
  cost_input_mode!: CostInputMode;

  @Column({
    type: 'numeric',
    precision: 12,
    scale: 4,
    default: 0,
    transformer: nonNullNumericTransformer,
  })
  unit_purchase_price!: number;

  @Column({
    type: 'numeric',
    precision: 12,
    scale: 4,
    default: 0,
    transformer: nonNullNumericTransformer,
  })
  gross_cost!: number;

  @Column({
    type: 'numeric',
    precision: 12,
    scale: 4,
    default: 0,
    transformer: nonNullNumericTransformer,
  })
  extra_fee!: number;

  @Column({
    type: 'numeric',
    precision: 12,
    scale: 4,
    default: 0,
    transformer: nonNullNumericTransformer,
  })
  supplier_discount!: number;

  @Column({
    type: 'numeric',
    precision: 12,
    scale: 4,
    default: 0,
    transformer: nonNullNumericTransformer,
  })
  total_cost!: number;

  @Column({
    type: 'numeric',
    precision: 14,
    scale: 6,
    default: 0,
    transformer: nonNullNumericTransformer,
  })
  cost_per_base_unit!: number;

  @Column({ type: 'varchar', length: 180, nullable: true })
  supplier_name!: string | null;

  @Column({ type: 'date' })
  purchase_date!: string;

  @Column({ type: 'date', nullable: true })
  expired_date!: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  note!: string | null;

  @Column({ type: 'int', nullable: true })
  created_by_id!: number | null;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at!: Date;
}
