import {
  CUSTOMER_TIERS,
  type CustomerTier,
  roundMoney4,
} from '../common/numeric.util.js';
import type { ProductPriceTier } from './product-price-tier.entity.js';

export interface ResolvedTierPrice {
  customer_tier: CustomerTier;
  box_price: number;
  item_price: number;
  raw_box_price: number | null;
  raw_item_price: number | null;
  is_inherited_box: boolean;
  is_inherited_item: boolean;
}

export type ResolvedPriceTierMap = Record<CustomerTier, ResolvedTierPrice>;

export interface ProductUnitMeta {
  items_per_unit: number;
  unit_name: string | null;
  item_unit_name: string | null;
}

export function extractProductUnitMeta(product?: {
  unit_type?: {
    name?: string | null;
    item_name?: string | null;
    item?: number | null;
  } | null;
} | null): ProductUnitMeta {
  const rawItemCount = Number(product?.unit_type?.item ?? 1);
  const items_per_unit =
    Number.isFinite(rawItemCount) && rawItemCount > 1 ? Math.floor(rawItemCount) : 1;
  return {
    items_per_unit,
    unit_name: items_per_unit > 1 ? (product?.unit_type?.name ?? null) : (product?.unit_type?.name ?? null),
    item_unit_name: product?.unit_type?.item_name ?? null,
  };
}

export function resolveAllPriceTiers(
  fallbackTotalPrice: number,
  itemsPerUnit: number,
  tiers: ReadonlyArray<Pick<ProductPriceTier, 'customer_tier' | 'box_price' | 'item_price'>> = [],
): ResolvedPriceTierMap {
  const perUnit = Math.max(1, Math.floor(Number(itemsPerUnit) || 1));
  const byTier = new Map(tiers.map((t) => [t.customer_tier, t]));
  const walkInRow = byTier.get('walk_in');

  const rawWalkInItem =
    walkInRow?.item_price !== null && walkInRow?.item_price !== undefined
      ? roundMoney4(Math.max(0, Number(walkInRow.item_price)))
      : null;
  const rawWalkInBox =
    walkInRow?.box_price !== null && walkInRow?.box_price !== undefined
      ? roundMoney4(Math.max(0, Number(walkInRow.box_price)))
      : null;

  const baseItemPrice =
    rawWalkInItem !== null
      ? rawWalkInItem
      : rawWalkInBox !== null && perUnit > 1
        ? roundMoney4(rawWalkInBox / perUnit)
        : roundMoney4(Math.max(0, Number(fallbackTotalPrice) || 0));

  const baseBoxPrice =
    perUnit > 1
      ? rawWalkInBox !== null
        ? rawWalkInBox
        : roundMoney4(baseItemPrice * perUnit)
      : baseItemPrice;

  const result = {} as ResolvedPriceTierMap;

  for (const tier of CUSTOMER_TIERS) {
    const row = byTier.get(tier);
    const rawBox =
      row?.box_price !== null && row?.box_price !== undefined
        ? roundMoney4(Math.max(0, Number(row.box_price)))
        : null;
    const rawItem =
      row?.item_price !== null && row?.item_price !== undefined
        ? roundMoney4(Math.max(0, Number(row.item_price)))
        : null;

    if (tier === 'walk_in') {
      result.walk_in = {
        customer_tier: 'walk_in',
        box_price: baseBoxPrice,
        item_price: baseItemPrice,
        raw_box_price: rawWalkInBox,
        raw_item_price: rawWalkInItem,
        is_inherited_box: rawWalkInBox === null,
        is_inherited_item: rawWalkInItem === null,
      };
      continue;
    }

    const effectiveItem = rawItem !== null ? rawItem : baseItemPrice;
    const effectiveBox =
      perUnit > 1
        ? rawBox !== null
          ? rawBox
          : rawItem !== null
            ? roundMoney4(rawItem * perUnit)
            : baseBoxPrice
        : effectiveItem;

    result[tier] = {
      customer_tier: tier,
      box_price: effectiveBox,
      item_price: effectiveItem,
      raw_box_price: rawBox,
      raw_item_price: rawItem,
      is_inherited_box: rawBox === null,
      is_inherited_item: rawItem === null,
    };
  }

  return result;
}
