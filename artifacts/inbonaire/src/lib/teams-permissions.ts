/**
 * Shared inventory / portal permission utilities for the inBonaire Teams feature.
 * Single source of truth for role-based access control on the frontend — mirrors
 * the capabilities object returned by GET /api/teams/portal.
 */

export const INVENTORY_ACCESS_ROLES: ReadonlyArray<string> = ['CASHIER', 'SUPERVISOR', 'MANAGER', 'OWNER'];
export const PEOPLE_ACCESS_ROLES: ReadonlyArray<string> = ['MANAGER', 'OWNER'];

/** Returns true if the given POS role grants access to the inventory section. */
export function canAccessInventory(posRole?: string | null): boolean {
  if (!posRole) return true;
  return INVENTORY_ACCESS_ROLES.includes(posRole);
}

/** Returns true if the given POS role grants access to the My People section. */
export function canAccessPeople(posRole?: string | null): boolean {
  if (!posRole) return false;
  return PEOPLE_ACCESS_ROLES.includes(posRole);
}

/** Returns true if the given POS role can manage orders (edit status, etc). */
export function canManageOrders(posRole?: string | null): boolean {
  if (!posRole) return false;
  return ['SUPERVISOR', 'MANAGER', 'OWNER'].includes(posRole);
}
