import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { Product } from './product.entity.js';
import { StockBatch } from './stock-batch.entity.js';

export interface ProductMaxOptionSelection {
  variant_id: number | null;
  option_id: number | null;
  option_name: string;
  variant_name: string;
  price: number;
}

@Entity({ name: 'product_max_option' })
@Index(['product_id', 'combination_key'], { unique: true })
export class ProductMaxOption {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'int' })
  product_id!: number;

  @ManyToOne(() => Product, (product) => product.max_options, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'product_id' })
  product?: Relation<Product>;

  @Column({ type: 'varchar', length: 120, nullable: true })
  sku!: string | null;

  @Column({ type: 'varchar', length: 255 })
  label!: string;

  @Column({ type: 'varchar', length: 500 })
  combination_key!: string;

  @Column({ type: 'jsonb', default: () => "'[]'" })
  selected_options!: ProductMaxOptionSelection[];

  @Column({ type: 'int', default: 0 })
  stock!: number;

  @Column({ type: 'double precision', default: 0 })
  calculated_price!: number;

  @Column({ type: 'double precision', default: 0 })
  total_price!: number;

  @Column({ type: 'boolean', default: false })
  is_custom_price!: boolean;

  @OneToMany(() => StockBatch, (batch) => batch.product_max_option, {
    cascade: true,
  })
  batches?: Relation<StockBatch[]>;
}
