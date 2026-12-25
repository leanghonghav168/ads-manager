import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import {
  type CustomerTier,
  nonNullNumericTransformer,
} from '../common/numeric.util.js';
import { Customer } from '../customer/customer.entity.js';
import { PriceList } from '../pricing/price-list.entity.js';
import { User } from '../user/user.entity.js';
import { OrderItem } from './order-item.entity.js';

@Entity({ name: 'order' })
export class Order {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'varchar', length: 40, unique: true })
  order_number!: string;

  @Column({ type: 'int', nullable: true })
  customer_id?: number | null;

  @ManyToOne(() => Customer, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'customer_id' })
  customer?: Relation<Customer> | null;

  @Column({ type: 'varchar', length: 180, default: 'Walk-in Customer' })
  customer_name!: string;

  @Column({ type: 'varchar', length: 30, default: 'walk_in' })
  customer_tier?: CustomerTier;

  @Column({ type: 'int', nullable: true })
  price_list_id?: number | null;

  @ManyToOne(() => PriceList, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'price_list_id' })
  price_list?: Relation<PriceList> | null;

  @Column({ type: 'varchar', length: 40, default: 'Cash' })
  payment_method!: string;

  @Column({ type: 'varchar', length: 30, default: 'completed' })
  status!: string;

  @Column({
    type: 'numeric',
    precision: 12,
    scale: 4,
    default: 0,
    transformer: nonNullNumericTransformer,
  })
  subtotal!: number;

  @Column({
    type: 'numeric',
    precision: 12,
    scale: 4,
    default: 0,
    transformer: nonNullNumericTransformer,
  })
  discount!: number;

  @Column({
    type: 'numeric',
    precision: 12,
    scale: 4,
    default: 0,
    transformer: nonNullNumericTransformer,
  })
  total!: number;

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
    precision: 12,
    scale: 4,
    default: 0,
    transformer: nonNullNumericTransformer,
  })
  profit?: number;

  @Column({ type: 'boolean', default: false })
  has_below_cost?: boolean;

  @Column({ type: 'text', nullable: true })
  note!: string | null;

  @Column({ type: 'int', nullable: true })
  created_by_id!: number | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'created_by_id' })
  created_by?: Relation<User> | null;

  @Column({ type: 'int', nullable: true })
  authorized_by_id?: number | null;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at!: Date;

  @OneToMany(() => OrderItem, (item) => item.order, {
    cascade: true,
    eager: true,
  })
  items!: Relation<OrderItem[]>;
}
