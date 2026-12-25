import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { TelegramPersonalAccount } from './telegram-personal-account.entity.js';
import { TelegramSetting } from './telegram-setting.entity.js';

export type TelegramChatSourceType =
  | 'private'
  | 'business'
  | 'personal'
  | 'group'
  | 'supergroup';

@Entity({ name: 'telegram_chat_conversation' })
@Index(['telegram_setting_id', 'thread_key'])
@Index(['personal_account_id', 'thread_key'])
export class TelegramChatConversation {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'int', nullable: true })
  telegram_setting_id!: number | null;

  @ManyToOne(() => TelegramSetting, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'telegram_setting_id' })
  telegram_setting?: TelegramSetting;

  @Column({ type: 'int', nullable: true })
  personal_account_id!: number | null;

  @ManyToOne(() => TelegramPersonalAccount, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'personal_account_id' })
  personal_account?: TelegramPersonalAccount;

  @Column({ type: 'varchar', length: 240 })
  thread_key!: string;

  @Column({ type: 'varchar', length: 64 })
  chat_id!: string;

  @Column({ type: 'varchar', length: 24, default: 'private' })
  chat_type!: TelegramChatSourceType;

  @Column({ type: 'varchar', length: 180 })
  customer_name!: string;

  @Column({ type: 'varchar', length: 120, nullable: true })
  customer_username!: string | null;

  @Column({ type: 'varchar', length: 180, nullable: true })
  business_connection_id!: string | null;

  @Column({ type: 'text', default: '' })
  snippet!: string;

  @Column({ type: 'int', default: 0 })
  unread_count!: number;

  @Column({ type: 'timestamptz' })
  last_message_at!: Date;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at!: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at!: Date;
}
