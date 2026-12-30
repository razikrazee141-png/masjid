import { ROLE_DEFAULT_PERMISSIONS } from "@/lib/demo/constants";

/**
 * Which permissions open each dashboard section. Holding any one is enough.
 * The menu, the page guards and the quick finder all read this table.
 * Sections that are not listed are open to every signed-in office holder.
 */
export const SECTION_ACCESS: Record<string, readonly string[]> = {
  "/dashboard/households": ["households.manage"],
  "/dashboard/jamaat": ["households.manage"],
  "/dashboard/committee": ["committee.manage", "users.manage"],
  "/dashboard/prayer": ["prayer.manage"],
  "/dashboard/communication": ["announcements.manage"],
  "/dashboard/properties": ["committee.manage"],
  "/dashboard/finance": ["finance.access"],
  "/dashboard/reports": ["finance.access"],
  "/dashboard/education": ["education.manage"],
  "/dashboard/welfare": ["welfare.view_sensitive"],
  "/dashboard/marriage": ["committee.manage"],
  "/dashboard/youth": ["households.manage"],
  // The assistant's answers include accounts and household dues.
  "/dashboard/assistant": ["finance.access"],
};

export function canOpen(href: string, permissions: readonly string[]): boolean {
  const needed = SECTION_ACCESS[href];
  return !needed || needed.some((p) => permissions.includes(p));
}

/** Mirrors private.has_masjid_permission(). The database stays the real check. */
export function effectivePermissions(
  roleCode: string,
  grants: readonly string[] | null,
  denies: readonly string[] | null
): string[] {
  const held = new Set([...(ROLE_DEFAULT_PERMISSIONS[roleCode] ?? ["records.view"]), ...(grants ?? [])]);
  for (const code of denies ?? []) held.delete(code);
  return [...held];
}
