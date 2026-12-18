import { Column, Entity, OneToMany, PrimaryGeneratedColumn, type Relation } from 'typeorm';
import { ProductOptionItem } from './option-item.entity.js';

@Entity({ name: 'product_option' })
export class ProductOption {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'varchar', length: 120, unique: true })
  name!: string;

  @OneToMany(() => ProductOptionItem, (item) => item.option, {
    cascade: true,
    eager: true,
  })
  product_items!: Relation<ProductOptionItem[]>;
}
