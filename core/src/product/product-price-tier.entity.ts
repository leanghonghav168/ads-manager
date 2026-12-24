import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { type CustomerTier, numericTransformer } from '../common/numeric.util.js';
import { ProductMaxOption } from './product-max-option.entity.js';

@Entity({ name: 'product_price_tier' })
@Index(['product_max_option_id', 'customer_tier'], { unique: true })
export class ProductPriceTier {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'int' })
  product_max_option_id!: number;

  @ManyToOne(() => ProductMaxOption, (maxOption) => maxOption.price_tiers, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'product_max_option_id' })
  product_max_option?: Relation<ProductMaxOption>;

  @Column({ type: 'varchar', length: 30 })
  customer_tier!: CustomerTier;

  @Column({
    type: 'numeric',
    precision: 12,
    scale: 4,
    nullable: true,
    transformer: numericTransformer,
  })
  box_price!: number | null;

  @Column({
    type: 'numeric',
    precision: 12,
    scale: 4,
    nullable: true,
    transformer: numericTransformer,
  })
  item_price!: number | null;
}
