import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { TelegramChatConversation } from './telegram-chat-conversation.entity.js';

export type TelegramChatMediaType =
  | 'photo'
  | 'video'
  | 'document'
  | 'sticker'
  | 'voice'
  | 'audio';

@Entity({ name: 'telegram_chat_message' })
@Index(['conversation_id', 'created_at'])
export class TelegramChatMessage {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'int' })
  conversation_id!: number;

  @ManyToOne(() => TelegramChatConversation, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'conversation_id' })
  conversation?: TelegramChatConversation;

  @Column({ type: 'int', nullable: true })
  telegram_message_id!: number | null;

  @Column({ type: 'text', default: '' })
  text!: string;

  @Column({ type: 'varchar', length: 64, nullable: true })
  sender_id!: string | null;

  @Column({ type: 'varchar', length: 180 })
  sender_name!: string;

  @Column({ type: 'boolean', default: false })
  is_from_bot!: boolean;

  @Column({ type: 'varchar', length: 30, nullable: true })
  media_type!: TelegramChatMediaType | null;

  @Column({ type: 'text', nullable: true })
  media_file_id!: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  media_file_name!: string | null;

  @Column({ type: 'timestamptz' })
  created_at!: Date;
}
