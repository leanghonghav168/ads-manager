export const EXPIRING_SOON_DAYS = 7;

export type ExpiryStatus = 'expired' | 'expiring_soon' | 'fresh' | 'none';

const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const MS_PER_DAY = 86_400_000;

/**
 * Returns local calendar date formatted as YYYY-MM-DD.
 */
export function getTodayDateString(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Normalizes a date value (string or Date) into YYYY-MM-DD, or null if empty/invalid.
 */
export function normalizeDateOnly(value: string | Date | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null;
    return value.toISOString().slice(0, 10);
  }
  const trimmed = String(value).trim();
  if (!trimmed) return null;
  if (DATE_ONLY_REGEX.test(trimmed)) {
    return trimmed;
  }
  const isoPrefix = trimmed.slice(0, 10);
  if (DATE_ONLY_REGEX.test(isoPrefix)) {
    return isoPrefix;
  }
  return null;
}

/**
 * Checks whether a YYYY-MM-DD string represents a real calendar date.
 */
export function isValidDateOnly(value: string): boolean {
  if (!DATE_ONLY_REGEX.test(value)) return false;
  const parts = value.split('-').map(Number);
  const year = parts[0]!;
  const month = parts[1]!;
  const day = parts[2]!;
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() + 1 === month &&
    parsed.getUTCDate() === day
  );
}

/**
 * Computes signed calendar day difference (targetDate - baseDate).
 */
export function diffCalendarDays(targetDate: string, baseDate: string): number {
  const t = targetDate.split('-').map(Number);
  const b = baseDate.split('-').map(Number);
  const targetUtc = Date.UTC(t[0]!, t[1]! - 1, t[2]!);
  const baseUtc = Date.UTC(b[0]!, b[1]! - 1, b[2]!);
  return Math.round((targetUtc - baseUtc) / MS_PER_DAY);
}

/**
 * Classifies an expired_date relative to todayDate into expiry status and day delta.
 */
export function classifyExpiry(
  expiredDate: string | null,
  todayDate: string = getTodayDateString(),
): { status: ExpiryStatus; days_until_expiry: number | null } {
  const normalized = normalizeDateOnly(expiredDate);
  if (!normalized) {
    return { status: 'none', days_until_expiry: null };
  }
  const days = diffCalendarDays(normalized, todayDate);
  if (days < 0) {
    return { status: 'expired', days_until_expiry: days };
  }
  if (days <= EXPIRING_SOON_DAYS) {
    return { status: 'expiring_soon', days_until_expiry: days };
  }
  return { status: 'fresh', days_until_expiry: days };
}

/**
 * Sorts stock batches in FEFO order (earliest expired_date first, non-expiring last, then FIFO).
 */
export function sortBatchesFefo<
  T extends { id: number; stock_in_date: string; expired_date: string | null },
>(batches: readonly T[]): T[] {
  return [...batches].sort((a, b) => {
    const aExp = normalizeDateOnly(a.expired_date);
    const bExp = normalizeDateOnly(b.expired_date);
    if (aExp && bExp) {
      const expCmp = aExp.localeCompare(bExp);
      if (expCmp !== 0) return expCmp;
    } else if (aExp && !bExp) {
      return -1;
    } else if (!aExp && bExp) {
      return 1;
    }

    const aIn = normalizeDateOnly(a.stock_in_date) ?? '';
    const bIn = normalizeDateOnly(b.stock_in_date) ?? '';
    const inCmp = aIn.localeCompare(bIn);
    if (inCmp !== 0) return inCmp;

    return a.id - b.id;
  });
}
