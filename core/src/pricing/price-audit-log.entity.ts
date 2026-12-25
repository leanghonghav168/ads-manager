import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { numericTransformer } from '../common/numeric.util.js';

export type PriceAuditEntityType =
  | 'price_list_item'
  | 'customer_product_price'
  | 'product_price_tier'
  | 'sale_override';

@Entity({ name: 'price_audit_logs' })
@Index(['entity_type', 'created_at'])
export class PriceAuditLog {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'varchar', length: 40 })
  entity_type!: PriceAuditEntityType;

  @Column({ type: 'int', nullable: true })
  entity_id!: number | null;

  @Column({ type: 'int', nullable: true })
  product_max_option_id!: number | null;

  @Column({ type: 'int', nullable: true })
  customer_id!: number | null;

  @Column({ type: 'int', nullable: true })
  price_list_id!: number | null;

  @Column({ type: 'int', nullable: true })
  unit_id!: number | null;

  @Column({
    type: 'numeric',
    precision: 12,
    scale: 4,
    nullable: true,
    transformer: numericTransformer,
  })
  old_price!: number | null;

  @Column({
    type: 'numeric',
    precision: 12,
    scale: 4,
    transformer: numericTransformer,
  })
  new_price!: number;

  @Column({ type: 'varchar', length: 255, nullable: true })
  reason!: string | null;

  @Column({ type: 'int', nullable: true })
  changed_by_id!: number | null;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at!: Date;
}
