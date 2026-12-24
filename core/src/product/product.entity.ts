import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { nonNullNumericTransformer } from '../common/numeric.util.js';
import { Category } from '../category/category.entity.js';
import { UnitType } from '../unit/unit-type.entity.js';
import { ProductMaxOption } from './product-max-option.entity.js';
import { ProductVariant } from './product-variant.entity.js';

@Entity({ name: 'product' })
export class Product {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'varchar', length: 180 })
  name!: string;

  @Column({ type: 'varchar', length: 120, nullable: true })
  barcode?: string | null;

  @Column({ type: 'text' })
  image!: string;

  @Column({
    type: 'numeric',
    precision: 12,
    scale: 4,
    default: 0,
    transformer: nonNullNumericTransformer,
  })
  price!: number;

  @Column({ type: 'int', default: 0 })
  discount!: number;

  @Column({ type: 'boolean', default: true })
  on_sell!: boolean;

  @Column({ type: 'int', nullable: true })
  category_id!: number | null;

  @ManyToOne(() => Category, { nullable: true, onDelete: 'SET NULL', eager: true })
  @JoinColumn({ name: 'category_id' })
  category?: Category | null;

  @Column({ type: 'int', nullable: true })
  unittype_id!: number | null;

  @ManyToOne(() => UnitType, { nullable: true, onDelete: 'SET NULL', eager: true })
  @JoinColumn({ name: 'unittype_id' })
  unit_type?: UnitType | null;

  @OneToMany(() => ProductVariant, (variant) => variant.product, {
    cascade: true,
    eager: true,
  })
  variants!: Relation<ProductVariant[]>;

  @OneToMany(() => ProductMaxOption, (maxOption) => maxOption.product, {
    cascade: true,
  })
  max_options?: Relation<ProductMaxOption[]>;
}
