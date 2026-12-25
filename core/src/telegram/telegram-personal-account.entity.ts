import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity({ name: 'telegram_personal_account' })
export class TelegramPersonalAccount {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'varchar', length: 120 })
  label!: string;

  @Column({ type: 'varchar', length: 40 })
  phone_number!: string;

  @Column({ type: 'int' })
  api_id!: number;

  @Column({ type: 'text' })
  api_hash_encrypted!: string;

  @Column({ type: 'text' })
  session_encrypted!: string;

  @Column({ type: 'varchar', length: 64, nullable: true })
  telegram_user_id!: string | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  username!: string | null;

  @Column({ type: 'varchar', length: 180, nullable: true })
  display_name!: string | null;

  @Column({ type: 'boolean', default: true })
  is_active!: boolean;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at!: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at!: Date;
}
