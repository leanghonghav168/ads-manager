import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export type FacebookTestStatus = 'connected' | 'failed';

@Entity({ name: 'facebook_setting' })
export class FacebookSetting {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'varchar', length: 120, unique: true })
  name!: string;

  @Column({ type: 'varchar', length: 120 })
  page_id!: string;

  @Column({ type: 'varchar', length: 180, nullable: true })
  page_name!: string | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  page_category!: string | null;

  @Column({ type: 'text' })
  page_access_token_encrypted!: string;

  @Column({ type: 'varchar', length: 120, nullable: true })
  app_id!: string | null;

  @Column({ type: 'text', nullable: true })
  app_secret_encrypted!: string | null;

  @Column({ type: 'varchar', length: 20, default: 'v27.0' })
  graph_api_version!: string;

  @Column({ type: 'boolean', default: false })
  is_long_lived_token!: boolean;

  @Column({ type: 'timestamptz', nullable: true })
  token_expires_at!: Date | null;

  @Column({ type: 'text', nullable: true })
  default_footer!: string | null;

  @Column({ type: 'boolean', default: true })
  is_active!: boolean;

  @Column({ type: 'boolean', default: false })
  is_default!: boolean;

  @Column({ type: 'timestamptz', nullable: true })
  last_tested_at!: Date | null;

  @Column({ type: 'varchar', length: 30, nullable: true })
  last_test_status!: FacebookTestStatus | null;

  @Column({ type: 'text', nullable: true })
  last_test_error!: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at!: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at!: Date;
}
