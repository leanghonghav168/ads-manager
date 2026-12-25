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
import { Customer } from '../customer/customer.entity.js';
import { ProductMaxOption } from '../product/product-max-option.entity.js';
import { UnitName } from '../unit/unit-name.entity.js';

@Entity({ name: 'customer_product_prices' })
@Index(['customer_id', 'product_max_option_id', 'unit_id', 'effective_from'])
export class CustomerProductPrice {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'int' })
  customer_id!: number;

  @ManyToOne(() => Customer, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'customer_id' })
  customer?: Relation<Customer>;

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

  @Column({
    type: 'numeric',
    precision: 12,
    scale: 4,
    transformer: nonNullNumericTransformer,
  })
  selling_price!: number;

  @Column({ type: 'date' })
  effective_from!: string;

  @Column({ type: 'date', nullable: true })
  effective_to!: string | null;

  @Column({ type: 'boolean', default: true })
  is_active!: boolean;

  @Column({ type: 'varchar', length: 255, nullable: true })
  note!: string | null;

  @Column({ type: 'int', nullable: true })
  created_by_id!: number | null;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at!: Date;
}
