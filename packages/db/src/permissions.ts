import type { Role } from './schema';

/**
 * What each dashboard role may do (decision 0014). The dashboard hides what a role cannot
 * use, but the checks that count are in `admin-store.ts`, on every write.
 */
const PERMISSIONS = {
  /** Products: names, descriptions, availability, lead time, photos, shown or hidden. */
  'catalog.edit': ['owner', 'staff'],
  /** Product sizes, prices and servings. */
  'catalog.prices': ['owner'],
  /** Categories: add, rename, reorder, delete; and deleting products. */
  'catalog.structure': ['owner'],
  /** Gallery designs and occasions. */
  'gallery.edit': ['owner', 'staff'],
  /** Phone, WhatsApp, hours, delivery, address, links. */
  'site.settings': ['owner'],
  'site.faq': ['owner'],
  /** Add staff, change roles, deactivate accounts. */
  'users.manage': ['owner'],
  'audit.read': ['owner'],
} as const satisfies Record<string, readonly Role[]>;

export type Permission = keyof typeof PERMISSIONS;

export function can(role: Role, permission: Permission): boolean {
  return (PERMISSIONS[permission] as readonly Role[]).includes(role);
}

export class ForbiddenError extends Error {
  constructor(readonly permission: Permission) {
    super(`This account may not do this (${permission}).`);
    this.name = 'ForbiddenError';
  }
}

export interface Actor {
  id: string;
  role: Role;
}

export function requirePermission(actor: Actor, permission: Permission): void {
  if (!can(actor.role, permission)) throw new ForbiddenError(permission);
}
