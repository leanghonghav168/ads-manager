import type { ValueTransformer } from 'typeorm';

export const CUSTOMER_TIERS = ['walk_in', 'normal', 'special'] as const;
export type CustomerTier = (typeof CUSTOMER_TIERS)[number];

export const PRICE_LIST_GROUPS = ['retail', 'wholesale', 'vip', 'custom'] as const;
export type PriceListGroup = (typeof PRICE_LIST_GROUPS)[number];

export const PRICE_SOURCES = [
  'customer_price',
  'price_list',
  'product_default',
  'manual_override',
] as const;
export type PriceSource = (typeof PRICE_SOURCES)[number];

export const STOCK_MOVEMENT_TYPES = [
  'purchase_in',
  'sale_out',
  'sale_cancel_in',
  'trash_out',
  'trash_restore_in',
  'write_off',
  'adjustment',
] as const;
export type StockMovementType = (typeof STOCK_MOVEMENT_TYPES)[number];

export const COST_INPUT_MODES = ['total', 'per_unit', 'per_item'] as const;
export type CostInputMode = (typeof COST_INPUT_MODES)[number];

export const numericTransformer: ValueTransformer = {
  to: (value: number | null | undefined) => value,
  from: (value: string | number | null | undefined) => {
    if (value === null || value === undefined || value === '') return null;
    const num = Number(value);
    return Number.isFinite(num) ? num : null;
  },
};

export const nonNullNumericTransformer: ValueTransformer = {
  to: (value: number | null | undefined) => (value === null || value === undefined ? 0 : value),
  from: (value: string | number | null | undefined) => {
    if (value === null || value === undefined || value === '') return 0;
    const num = Number(value);
    return Number.isFinite(num) ? num : 0;
  },
};

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function roundMoney4(value: number): number {
  return Math.round((value + Number.EPSILON) * 10_000) / 10_000;
}

export function roundCost6(value: number): number {
  return Math.round((value + Number.EPSILON) * 1_000_000) / 1_000_000;
}
