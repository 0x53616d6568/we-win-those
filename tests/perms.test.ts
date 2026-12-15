import { describe, expect, it } from "vitest";
import { can, ROLE_LABEL, ROLE_PERMS, type Perm, type Role } from "@/lib/perms";

const ALL: Perm[] = ["records.write", "review", "users.manage", "audit.read", "import", "family.accounts", "stats.read"];

/** The matrix the foundation agreed on, written out in full so that any change to it is a visible diff. */
const EXPECTED: Record<Role, Record<Perm, boolean>> = {
  admin: { "records.write": true, review: true, "users.manage": true, "audit.read": true, import: true, "family.accounts": true, "stats.read": true },
  editor: { "records.write": true, review: false, "users.manage": false, "audit.read": false, import: false, "family.accounts": true, "stats.read": true },
  reviewer: { "records.write": false, review: true, "users.manage": false, "audit.read": false, import: false, "family.accounts": false, "stats.read": true },
};

describe("role-based access control", () => {
  for (const role of Object.keys(EXPECTED) as Role[]) {
    for (const perm of ALL) {
      it(`${role} ${EXPECTED[role][perm] ? "can" : "cannot"} ${perm}`, () => {
        expect(can(role, perm)).toBe(EXPECTED[role][perm]);
      });
    }
  }

  it("only the administrator manages users, reads the audit log and imports data", () => {
    for (const perm of ["users.manage", "audit.read", "import"] as Perm[]) {
      expect((Object.keys(ROLE_PERMS) as Role[]).filter((r) => can(r, perm))).toEqual(["admin"]);
    }
  });

  it("denies unknown, empty and missing roles", () => {
    for (const perm of ALL) {
      expect(can("superuser", perm)).toBe(false);
      expect(can("", perm)).toBe(false);
      expect(can(null, perm)).toBe(false);
      expect(can(undefined, perm)).toBe(false);
    }
  });

  it("denies inherited property names for every permission", () => {
    for (const role of Object.getOwnPropertyNames(Object.prototype)) {
      for (const perm of ALL) expect(can(role, perm)).toBe(false);
    }
  });

  it("has a label for every role and no role outside the matrix", () => {
    expect(Object.keys(ROLE_PERMS).sort()).toEqual(["admin", "editor", "reviewer"]);
    for (const r of Object.keys(ROLE_PERMS) as Role[]) expect(ROLE_LABEL[r]).toBeTruthy();
  });
});
