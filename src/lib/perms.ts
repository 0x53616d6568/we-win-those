export type Role = "admin" | "editor" | "reviewer";
export type Perm =
  | "records.write" // martyrs, monuments, events
  | "review" // testimonies, candles
  | "users.manage"
  | "audit.read"
  | "import"
  | "stats.read";

/** Multi-level RBAC matrix: one place to read who can do what. */
export const ROLE_PERMS: Record<Role, Perm[]> = {
  admin: ["records.write", "review", "users.manage", "audit.read", "import", "stats.read"],
  editor: ["records.write", "stats.read"],
  reviewer: ["review", "stats.read"],
};

export function can(role: Role | string | undefined | null, perm: Perm): boolean {
  if (typeof role !== "string" || !Object.hasOwn(ROLE_PERMS, role)) return false;
  return ROLE_PERMS[role as Role].includes(perm);
}

export const ROLE_LABEL: Record<Role, string> = {
  admin: "مدير المنظومة",
  editor: "محرّر الملفات",
  reviewer: "مراجع الشهادات",
};
