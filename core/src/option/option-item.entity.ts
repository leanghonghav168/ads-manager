import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, type Relation } from 'typeorm';
import { ProductOption } from './option.entity.js';

@Entity({ name: 'product_option_item' })
export class ProductOptionItem {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'varchar', length: 120 })
  name!: string;

  @Column({ type: 'int' })
  option_id!: number;

  @ManyToOne(() => ProductOption, (option) => option.product_items, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'option_id' })
  option?: Relation<ProductOption>;
}
