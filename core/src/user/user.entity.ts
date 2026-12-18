import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import type { UserPositionCode, UserRole } from './user.constants.js';

@Entity({ name: 'user' })
export class User {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'varchar', length: 120 })
  name!: string;

  @Column({ type: 'varchar', length: 80, unique: true })
  username!: string;

  @Column({ type: 'varchar', length: 150, unique: true })
  email!: string;

  @Column({ type: 'text', nullable: true })
  image!: string | null;

  @Column({ type: 'varchar', length: 50, default: 'admin' })
  role!: UserRole;

  @Column({ type: 'int', default: 3 })
  position!: UserPositionCode;

  @Column({ type: 'varchar', length: 255, select: false })
  password!: string;
}
