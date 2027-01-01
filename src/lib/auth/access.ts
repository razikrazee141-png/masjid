import { ROLE_DEFAULT_PERMISSIONS } from "@/lib/demo/constants";
import { today } from "@/lib/time";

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
  // Seeing only. Changing a result goes by role: see lib/data/madrasa.ts.
  "/dashboard/madrasa": ["madrasa.view"],
  "/dashboard/welfare": ["welfare.view_sensitive"],
  "/dashboard/marriage": ["committee.manage"],
  "/dashboard/youth": ["households.manage"],
  // The assistant's answers include accounts and household dues.
  "/dashboard/assistant": ["finance.access"],
};

/** Why someone who once had access is kept out. Matches private.role_access() in the database. */
export type ClosedReason = "term_ended" | "suspended" | "awaiting_approval" | "declined" | "removed";

/** Today in India as YYYY-MM-DD, compared with a term's last day. */
export function isTermOver(termEnd: string | null | undefined): boolean {
  return Boolean(termEnd) && String(termEnd) < today();
}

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
