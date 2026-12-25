import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import {
  type CustomerTier,
  type PriceSource,
  nonNullNumericTransformer,
} from '../common/numeric.util.js';
import { ProductMaxOption } from '../product/product-max-option.entity.js';
import { Product } from '../product/product.entity.js';
import { Order } from './order.entity.js';

export interface OrderItemBatchAllocation {
  batch_id: number;
  cost_layer_id?: number;
  qty: number;
  unit_cost?: number;
  total_cost?: number;
}

@Entity({ name: 'order_item' })
export class OrderItem {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'int' })
  order_id!: number;

  @ManyToOne(() => Order, (order) => order.items, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'order_id' })
  order?: Relation<Order>;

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

  @Column({ type: 'varchar', length: 180 })
  product_name!: string;

  @Column({ type: 'text', nullable: true })
  product_image!: string | null;

  @Column({ type: 'varchar', length: 255 })
  option_label!: string;

  @Column({ type: 'varchar', length: 120, nullable: true })
  sku!: string | null;

  @Column({
    type: 'numeric',
    precision: 12,
    scale: 4,
    default: 0,
    transformer: nonNullNumericTransformer,
  })
  unit_price!: number;

  @Column({
    type: 'numeric',
    precision: 12,
    scale: 4,
    default: 0,
    transformer: nonNullNumericTransformer,
  })
  box_price?: number;

  @Column({
    type: 'numeric',
    precision: 12,
    scale: 4,
    default: 0,
    transformer: nonNullNumericTransformer,
  })
  item_price?: number;

  @Column({ type: 'varchar', length: 30, default: 'walk_in' })
  price_tier?: CustomerTier;

  @Column({ type: 'int', nullable: true })
  price_list_id?: number | null;

  @Column({ type: 'int', nullable: true })
  unit_id?: number | null;

  @Column({ type: 'varchar', length: 30, default: 'product_default' })
  price_source?: PriceSource;

  @Column({
    type: 'numeric',
    precision: 12,
    scale: 4,
    default: 0,
    transformer: nonNullNumericTransformer,
  })
  list_unit_price?: number;

  @Column({ type: 'varchar', length: 255, nullable: true })
  override_reason?: string | null;

  @Column({ type: 'int', nullable: true })
  price_authorized_by_id?: number | null;

  @Column({ type: 'boolean', default: false })
  is_negative_stock_authorized?: boolean;

  @Column({ type: 'varchar', length: 120, nullable: true })
  unit_name!: string | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  item_unit_name!: string | null;

  @Column({ type: 'int', default: 1 })
  items_per_unit!: number;

  @Column({ type: 'int', default: 0 })
  unit_qty!: number;

  @Column({ type: 'int', default: 0 })
  item_qty!: number;

  @Column({ type: 'int' })
  qty!: number;

  @Column({
    type: 'numeric',
    precision: 12,
    scale: 4,
    default: 0,
    transformer: nonNullNumericTransformer,
  })
  line_total!: number;

  @Column({
    type: 'numeric',
    precision: 12,
    scale: 4,
    default: 0,
    transformer: nonNullNumericTransformer,
  })
  allocated_discount?: number;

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
  cost_total?: number;

  @Column({
    type: 'numeric',
    precision: 12,
    scale: 4,
    default: 0,
    transformer: nonNullNumericTransformer,
  })
  profit?: number;

  @Column({ type: 'boolean', default: false })
  is_below_cost?: boolean;

  @Column({ type: 'jsonb', nullable: true })
  batch_allocations?: OrderItemBatchAllocation[] | null;
}
