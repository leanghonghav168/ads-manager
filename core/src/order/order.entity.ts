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
import { User } from '../user/user.entity.js';
import { OrderItem } from './order-item.entity.js';

@Entity({ name: 'order' })
export class Order {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'varchar', length: 40, unique: true })
  order_number!: string;

  @Column({ type: 'varchar', length: 180, default: 'Walk-in Customer' })
  customer_name!: string;

  @Column({ type: 'varchar', length: 40, default: 'Cash' })
  payment_method!: string;

  @Column({ type: 'varchar', length: 30, default: 'completed' })
  status!: string;

  @Column({ type: 'double precision', default: 0 })
  subtotal!: number;

  @Column({ type: 'double precision', default: 0 })
  discount!: number;

  @Column({ type: 'double precision', default: 0 })
  total!: number;

  @Column({ type: 'text', nullable: true })
  note!: string | null;

  @Column({ type: 'int', nullable: true })
  created_by_id!: number | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'created_by_id' })
  created_by?: Relation<User> | null;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at!: Date;

  @OneToMany(() => OrderItem, (item) => item.order, {
    cascade: true,
    eager: true,
  })
  items!: Relation<OrderItem[]>;
}
