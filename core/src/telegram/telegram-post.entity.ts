import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { Product } from '../product/product.entity.js';
import { TelegramSetting, type TelegramParseMode } from './telegram-setting.entity.js';

export type TelegramPostStatus = 'sent' | 'failed';

@Entity({ name: 'telegram_post' })
export class TelegramPost {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'int', nullable: true })
  telegram_setting_id!: number | null;

  @ManyToOne(() => TelegramSetting, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'telegram_setting_id' })
  telegram_setting?: Relation<TelegramSetting> | null;

  @Column({ type: 'int', nullable: true })
  product_id!: number | null;

  @ManyToOne(() => Product, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'product_id' })
  product?: Relation<Product> | null;

  @Column({ type: 'varchar', length: 180 })
  product_name!: string;

  @Column({ type: 'jsonb', default: () => "'[]'" })
  product_ids!: number[];

  @Column({ type: 'jsonb', default: () => "'[]'" })
  product_names!: string[];

  @Column({ type: 'varchar', length: 180 })
  channel_id!: string;

  @Column({ type: 'varchar', length: 180, nullable: true })
  channel_title!: string | null;

  @Column({ type: 'text' })
  caption!: string;

  @Column({ type: 'varchar', length: 20, default: 'HTML' })
  parse_mode!: TelegramParseMode;

  @Column({ type: 'int', default: 1 })
  image_count!: number;

  @Column({ type: 'jsonb', default: () => "'[]'" })
  images!: string[];

  @Column({ type: 'varchar', length: 120, nullable: true })
  button_text!: string | null;

  @Column({ type: 'text', nullable: true })
  button_url!: string | null;

  @Column({ type: 'varchar', length: 20 })
  status!: TelegramPostStatus;

  @Column({ type: 'int', nullable: true })
  telegram_message_id!: number | null;

  @Column({ type: 'text', nullable: true })
  error_message!: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  sent_at!: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at!: Date;
}
