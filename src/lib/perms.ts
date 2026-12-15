export type Role = "admin" | "editor" | "reviewer";
export type Perm =
  | "records.write" // martyrs, monuments, events
  | "review" // testimonies, candles
  | "users.manage"
  | "audit.read"
  | "import"
  | "family.accounts" // people allowed to create a family in the app
  | "stats.read";

/** Multi-level RBAC matrix: one place to read who can do what. */
export const ROLE_PERMS: Record<Role, Perm[]> = {
  admin: ["records.write", "review", "users.manage", "audit.read", "import", "family.accounts", "stats.read"],
  editor: ["records.write", "family.accounts", "stats.read"],
  reviewer: ["review", "stats.read"],
};

export function can(role: Role | string | undefined | null, perm: Perm): boolean {
  if (typeof role !== "string" || !Object.hasOwn(ROLE_PERMS, role)) return false;
  return ROLE_PERMS[role as Role].includes(perm);
}

/** Roles that can create or control accounts sign in with a second factor. */
export function needsSecondFactor(role: Role | string): boolean {
  return can(role, "users.manage") || can(role, "family.accounts");
}

export const ROLE_LABEL: Record<Role, string> = {
  admin: "مدير المنظومة",
  editor: "محرّر الملفات",
  reviewer: "مراجع الشهادات",
};
