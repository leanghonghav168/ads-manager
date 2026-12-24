import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, type Relation } from 'typeorm';
import { nonNullNumericTransformer } from '../common/numeric.util.js';
import { ProductOptionItem } from '../option/option-item.entity.js';
import { ProductOption } from '../option/option.entity.js';
import { Product } from './product.entity.js';

@Entity({ name: 'product_variant' })
export class ProductVariant {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'int' })
  product_id!: number;

  @ManyToOne(() => Product, (product) => product.variants, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'product_id' })
  product?: Relation<Product>;

  @Column({ type: 'int', nullable: true })
  option_id!: number | null;

  @ManyToOne(() => ProductOption, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'option_id' })
  option_ref?: Relation<ProductOption> | null;

  @Column({ type: 'varchar', length: 120 })
  option_name!: string;

  @Column({ type: 'int', nullable: true })
  option_item_id!: number | null;

  @ManyToOne(() => ProductOptionItem, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'option_item_id' })
  option_item_ref?: Relation<ProductOptionItem> | null;

  @Column({ type: 'varchar', length: 120 })
  name!: string;

  @Column({ type: 'text', nullable: true })
  image!: string | null;

  @Column({
    type: 'numeric',
    precision: 12,
    scale: 4,
    default: 0,
    transformer: nonNullNumericTransformer,
  })
  price!: number;

  // @Column({ type: 'int', default: 0 })
  // stock!: number;
}
