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
import { FacebookSetting } from './facebook-setting.entity.js';

export type FacebookPostStatus = 'sent' | 'failed';

@Entity({ name: 'facebook_post' })
export class FacebookPost {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'int', nullable: true })
  facebook_setting_id!: number | null;

  @ManyToOne(() => FacebookSetting, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'facebook_setting_id' })
  facebook_setting?: Relation<FacebookSetting> | null;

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

  @Column({ type: 'varchar', length: 120 })
  page_id!: string;

  @Column({ type: 'varchar', length: 180, nullable: true })
  page_name!: string | null;

  @Column({ type: 'text' })
  message!: string;

  @Column({ type: 'int', default: 0 })
  image_count!: number;

  @Column({ type: 'jsonb', default: () => "'[]'" })
  images!: string[];

  @Column({ type: 'text', nullable: true })
  link!: string | null;

  @Column({ type: 'varchar', length: 20 })
  status!: FacebookPostStatus;

  @Column({ type: 'varchar', length: 120, nullable: true })
  facebook_post_id!: string | null;

  @Column({ type: 'int', default: 0 })
  likes_count!: number;

  @Column({ type: 'int', default: 0 })
  comments_count!: number;

  @Column({ type: 'int', default: 0 })
  shares_count!: number;

  @Column({ type: 'timestamptz', nullable: true })
  engagement_synced_at!: Date | null;

  @Column({ type: 'text', nullable: true })
  error_message!: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  sent_at!: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at!: Date;
}
