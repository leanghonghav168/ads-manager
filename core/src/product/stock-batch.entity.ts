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
import { ProductMaxOption } from './product-max-option.entity.js';

@Entity({ name: 'stock_batch' })
@Index(['product_max_option_id', 'expired_date'])
export class StockBatch {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'int' })
  product_max_option_id!: number;

  @ManyToOne(() => ProductMaxOption, (maxOption) => maxOption.batches, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'product_max_option_id' })
  product_max_option?: Relation<ProductMaxOption>;

  @Column({ type: 'int' })
  qty_in!: number;

  @Column({ type: 'int' })
  qty_remaining!: number;

  @Column({ type: 'date' })
  stock_in_date!: string;

  @Column({ type: 'date', nullable: true })
  expired_date!: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  note!: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at!: Date;
}
