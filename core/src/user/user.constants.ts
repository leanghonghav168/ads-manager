export const USER_ROLES = ['developer', 'admin', 'client'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const USER_POSITIONS = {
  1: 'superadmin',
  2: 'admin',
  3: 'user',
} as const;

export type UserPositionCode = 1 | 2 | 3;
export const USER_POSITION_CODES: readonly UserPositionCode[] = [1, 2, 3];

export function parsePositionCode(value: unknown, fallback: UserPositionCode = 1): UserPositionCode {
  const num = Number(value);
  if (num === 1 || num === 2 || num === 3) {
    return num;
  }

  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (normalized === 'superadmin') return 1;
    if (normalized === 'admin') return 2;
    if (normalized === 'user') return 3;
  }

  return fallback;
}
