import type { MigrationInterface, QueryRunner } from 'typeorm';

export class ImplementMultiPriceInventory1766640000000 implements MigrationInterface {
  name = 'ImplementMultiPriceInventory1766640000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "price_lists" (
        "id" SERIAL PRIMARY KEY,
        "code" varchar(40) NOT NULL UNIQUE,
        "name" varchar(100) NOT NULL,
        "customer_group" varchar(30) NOT NULL DEFAULT 'retail',
        "description" text NULL,
        "is_default" boolean NOT NULL DEFAULT false,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now()
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "product_units" (
        "id" SERIAL PRIMARY KEY,
        "product_id" integer NOT NULL REFERENCES "product"("id") ON DELETE CASCADE,
        "unit_id" integer NOT NULL REFERENCES "unit_name"("id") ON DELETE RESTRICT,
        "conversion_to_base" integer NOT NULL DEFAULT 1,
        "is_base_unit" boolean NOT NULL DEFAULT false,
        "is_default_purchase" boolean NOT NULL DEFAULT false,
        "is_default_sell" boolean NOT NULL DEFAULT false,
        "barcode" varchar(120) NULL,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" timestamptz NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "IDX_product_units_product_unit"
      ON "product_units" ("product_id", "unit_id")
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "price_list_items" (
        "id" SERIAL PRIMARY KEY,
        "price_list_id" integer NOT NULL REFERENCES "price_lists"("id") ON DELETE CASCADE,
        "product_max_option_id" integer NOT NULL REFERENCES "product_max_option"("id") ON DELETE CASCADE,
        "unit_id" integer NULL REFERENCES "unit_name"("id") ON DELETE SET NULL,
        "selling_price" numeric(12,4) NOT NULL,
        "effective_from" date NOT NULL DEFAULT CURRENT_DATE,
        "effective_to" date NULL,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_by_id" integer NULL,
        "created_at" timestamptz NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_price_list_items_lookup"
      ON "price_list_items" ("price_list_id", "product_max_option_id", "unit_id", "effective_from")
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "customer_product_prices" (
        "id" SERIAL PRIMARY KEY,
        "customer_id" integer NOT NULL REFERENCES "customer"("id") ON DELETE CASCADE,
        "product_max_option_id" integer NOT NULL REFERENCES "product_max_option"("id") ON DELETE CASCADE,
        "unit_id" integer NULL REFERENCES "unit_name"("id") ON DELETE SET NULL,
        "selling_price" numeric(12,4) NOT NULL,
        "effective_from" date NOT NULL DEFAULT CURRENT_DATE,
        "effective_to" date NULL,
        "is_active" boolean NOT NULL DEFAULT true,
        "note" varchar(255) NULL,
        "created_by_id" integer NULL,
        "created_at" timestamptz NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_customer_product_prices_lookup"
      ON "customer_product_prices" ("customer_id", "product_max_option_id", "unit_id", "effective_from")
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "price_audit_logs" (
        "id" SERIAL PRIMARY KEY,
        "entity_type" varchar(40) NOT NULL,
        "entity_id" integer NULL,
        "product_max_option_id" integer NULL,
        "customer_id" integer NULL,
        "price_list_id" integer NULL,
        "unit_id" integer NULL,
        "old_price" numeric(12,4) NULL,
        "new_price" numeric(12,4) NOT NULL,
        "reason" varchar(255) NULL,
        "changed_by_id" integer NULL,
        "created_at" timestamptz NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_price_audit_logs_type_created"
      ON "price_audit_logs" ("entity_type", "created_at")
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "purchase_items" (
        "id" SERIAL PRIMARY KEY,
        "product_id" integer NOT NULL REFERENCES "product"("id") ON DELETE CASCADE,
        "product_max_option_id" integer NOT NULL REFERENCES "product_max_option"("id") ON DELETE CASCADE,
        "unit_id" integer NULL REFERENCES "unit_name"("id") ON DELETE SET NULL,
        "unit_name" varchar(80) NULL,
        "items_per_unit" integer NOT NULL DEFAULT 1,
        "qty_input" integer NOT NULL DEFAULT 0,
        "qty_base" integer NOT NULL,
        "free_qty_base" integer NOT NULL DEFAULT 0,
        "cost_input_mode" varchar(20) NOT NULL DEFAULT 'total',
        "unit_purchase_price" numeric(12,4) NOT NULL DEFAULT 0,
        "gross_cost" numeric(12,4) NOT NULL DEFAULT 0,
        "extra_fee" numeric(12,4) NOT NULL DEFAULT 0,
        "supplier_discount" numeric(12,4) NOT NULL DEFAULT 0,
        "total_cost" numeric(12,4) NOT NULL DEFAULT 0,
        "cost_per_base_unit" numeric(14,6) NOT NULL DEFAULT 0,
        "supplier_name" varchar(180) NULL,
        "purchase_date" date NOT NULL DEFAULT CURRENT_DATE,
        "expired_date" date NULL,
        "note" varchar(255) NULL,
        "created_by_id" integer NULL,
        "created_at" timestamptz NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_purchase_items_combo_date"
      ON "purchase_items" ("product_max_option_id", "purchase_date")
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "inventory_cost_layers" (
        "id" SERIAL PRIMARY KEY,
        "product_max_option_id" integer NOT NULL REFERENCES "product_max_option"("id") ON DELETE CASCADE,
        "purchase_item_id" integer NULL REFERENCES "purchase_items"("id") ON DELETE SET NULL,
        "legacy_stock_batch_id" integer NULL,
        "initial_qty_base" integer NOT NULL,
        "remaining_qty_base" integer NOT NULL,
        "unit_cost_base" numeric(14,6) NOT NULL DEFAULT 0,
        "initial_cost" numeric(12,4) NOT NULL DEFAULT 0,
        "remaining_cost" numeric(12,4) NOT NULL DEFAULT 0,
        "stock_in_date" date NOT NULL DEFAULT CURRENT_DATE,
        "expired_date" date NULL,
        "created_at" timestamptz NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_inventory_cost_layers_fifo"
      ON "inventory_cost_layers" ("product_max_option_id", "stock_in_date", "id")
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "stock_movements" (
        "id" SERIAL PRIMARY KEY,
        "product_id" integer NULL REFERENCES "product"("id") ON DELETE SET NULL,
        "product_max_option_id" integer NULL REFERENCES "product_max_option"("id") ON DELETE SET NULL,
        "cost_layer_id" integer NULL REFERENCES "inventory_cost_layers"("id") ON DELETE SET NULL,
        "movement_type" varchar(40) NOT NULL,
        "qty_change_base" integer NOT NULL,
        "balance_after_base" integer NOT NULL,
        "unit_cost_base" numeric(14,6) NOT NULL DEFAULT 0,
        "total_cost" numeric(12,4) NOT NULL DEFAULT 0,
        "reference_type" varchar(40) NULL,
        "reference_id" integer NULL,
        "reason" varchar(255) NULL,
        "created_by_id" integer NULL,
        "created_at" timestamptz NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_stock_movements_combo_created"
      ON "stock_movements" ("product_max_option_id", "created_at")
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_stock_movements_type_created"
      ON "stock_movements" ("movement_type", "created_at")
    `);

    // Extend existing customer, order, and order_item tables safely
    await queryRunner.query(`
      ALTER TABLE "customer"
        ADD COLUMN IF NOT EXISTS "price_list_id" integer NULL REFERENCES "price_lists"("id") ON DELETE SET NULL,
        ADD COLUMN IF NOT EXISTS "allow_negative_stock" boolean NOT NULL DEFAULT false
    `);

    await queryRunner.query(`
      ALTER TABLE "order"
        ADD COLUMN IF NOT EXISTS "price_list_id" integer NULL REFERENCES "price_lists"("id") ON DELETE SET NULL,
        ADD COLUMN IF NOT EXISTS "authorized_by_id" integer NULL
    `);

    await queryRunner.query(`
      ALTER TABLE "order_item"
        ADD COLUMN IF NOT EXISTS "price_list_id" integer NULL,
        ADD COLUMN IF NOT EXISTS "unit_id" integer NULL,
        ADD COLUMN IF NOT EXISTS "price_source" varchar(30) NOT NULL DEFAULT 'product_default',
        ADD COLUMN IF NOT EXISTS "list_unit_price" numeric(12,4) NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS "override_reason" varchar(255) NULL,
        ADD COLUMN IF NOT EXISTS "price_authorized_by_id" integer NULL,
        ADD COLUMN IF NOT EXISTS "is_negative_stock_authorized" boolean NOT NULL DEFAULT false
    `);

    // Seed default Price Lists (Retail, Wholesale, VIP)
    await queryRunner.query(`
      INSERT INTO "price_lists" ("code", "name", "customer_group", "description", "is_default", "is_active")
      VALUES
        ('RETAIL', 'Retail / Walk-in', 'retail', 'Default retail & walk-in customer pricing', true, true),
        ('WHOLESALE', 'Wholesale / Normal', 'wholesale', 'Standard wholesale & regular customer pricing', false, true),
        ('VIP', 'VIP / Special', 'vip', 'VIP & special negotiated tier pricing', false, true)
      ON CONFLICT ("code") DO NOTHING
    `);

    // Backfill customer.price_list_id from existing customer.tier
    await queryRunner.query(`
      UPDATE "customer" c
      SET "price_list_id" = pl."id"
      FROM "price_lists" pl
      WHERE c."price_list_id" IS NULL
        AND (
          (c."tier" = 'special' AND pl."code" = 'VIP') OR
          (c."tier" = 'normal' AND pl."code" = 'WHOLESALE') OR
          (c."tier" = 'walk_in' AND pl."code" = 'RETAIL')
        )
    `);

    // Backfill inventory_cost_layers from active stock_batch rows if not yet linked
    await queryRunner.query(`
      INSERT INTO "inventory_cost_layers" (
        "product_max_option_id",
        "legacy_stock_batch_id",
        "initial_qty_base",
        "remaining_qty_base",
        "unit_cost_base",
        "initial_cost",
        "remaining_cost",
        "stock_in_date",
        "expired_date"
      )
      SELECT
        sb."product_max_option_id",
        sb."id",
        sb."qty_in",
        sb."qty_remaining",
        sb."cost_per_item",
        sb."total_cost",
        ROUND(sb."qty_remaining" * sb."cost_per_item", 4),
        sb."stock_in_date",
        sb."expired_date"
      FROM "stock_batch" sb
      WHERE NOT EXISTS (
        SELECT 1 FROM "inventory_cost_layers" icl WHERE icl."legacy_stock_batch_id" = sb."id"
      )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "order_item" DROP COLUMN IF EXISTS "is_negative_stock_authorized"`);
    await queryRunner.query(`ALTER TABLE "order_item" DROP COLUMN IF EXISTS "price_authorized_by_id"`);
    await queryRunner.query(`ALTER TABLE "order_item" DROP COLUMN IF EXISTS "override_reason"`);
    await queryRunner.query(`ALTER TABLE "order_item" DROP COLUMN IF EXISTS "list_unit_price"`);
    await queryRunner.query(`ALTER TABLE "order_item" DROP COLUMN IF EXISTS "price_source"`);
    await queryRunner.query(`ALTER TABLE "order_item" DROP COLUMN IF EXISTS "unit_id"`);
    await queryRunner.query(`ALTER TABLE "order_item" DROP COLUMN IF EXISTS "price_list_id"`);
    await queryRunner.query(`ALTER TABLE "order" DROP COLUMN IF EXISTS "authorized_by_id"`);
    await queryRunner.query(`ALTER TABLE "order" DROP COLUMN IF EXISTS "price_list_id"`);
    await queryRunner.query(`ALTER TABLE "customer" DROP COLUMN IF EXISTS "allow_negative_stock"`);
    await queryRunner.query(`ALTER TABLE "customer" DROP COLUMN IF EXISTS "price_list_id"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "stock_movements"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "inventory_cost_layers"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "purchase_items"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "price_audit_logs"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "customer_product_prices"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "price_list_items"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "product_units"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "price_lists"`);
  }
}
