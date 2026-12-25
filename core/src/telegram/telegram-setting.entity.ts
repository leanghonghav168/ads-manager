import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export type TelegramParseMode = 'HTML' | 'MarkdownV2';
export type TelegramTestStatus = 'connected' | 'failed';

@Entity({ name: 'telegram_setting' })
export class TelegramSetting {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'varchar', length: 120, unique: true })
  name!: string;

  @Column({ type: 'text' })
  bot_token_encrypted!: string;

  @Column({ type: 'varchar', length: 180 })
  channel_id!: string;

  @Column({ type: 'varchar', length: 180, nullable: true })
  channel_title!: string | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  bot_username!: string | null;

  @Column({ type: 'varchar', length: 20, default: 'HTML' })
  parse_mode!: TelegramParseMode;

  @Column({ type: 'text', nullable: true })
  default_footer!: string | null;

  @Column({ type: 'boolean', default: true })
  is_active!: boolean;

  @Column({ type: 'boolean', default: false })
  is_default!: boolean;

  @Column({ type: 'timestamptz', nullable: true })
  last_tested_at!: Date | null;

  @Column({ type: 'varchar', length: 30, nullable: true })
  last_test_status!: TelegramTestStatus | null;

  @Column({ type: 'text', nullable: true })
  last_test_error!: string | null;

  @Column({ type: 'int', default: 0 })
  last_update_id!: number;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at!: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at!: Date;
}
