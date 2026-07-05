/** Assertions for roles.ts. Run: npx tsx <thisfile> */
import {
  isRole, normalizeRole, isAdminTier, canUseApp, canManageUsers, canAssignRoles,
  canManageRegistrationPolicy, canAssignRole, assignableRoles, roleAtLeast, resolveRole, ROLES, type Role,
} from "./roles";

let failures = 0;
function check(label: string, cond: boolean): void {
  if (!cond) { failures += 1; console.error(`FAIL: ${label}`); }
}

// isRole / normalizeRole
check("isRole accepts the three roles", ROLES.every(isRole));
check("isRole rejects junk", !isRole("superuser") && !isRole(null) && !isRole(undefined) && !isRole(2));
check("normalizeRole passes valid through", normalizeRole("admin") === "admin");
check("normalizeRole defaults unknown to user (least privilege)", normalizeRole("root") === "user");
check("normalizeRole defaults null/undefined to user", normalizeRole(null) === "user" && normalizeRole(undefined) === "user");

// admin tier + app use
check("owner is admin tier", isAdminTier("owner"));
check("admin is admin tier", isAdminTier("admin"));
check("user is NOT admin tier", !isAdminTier("user"));
check("every role can use the app (own workspace)", (["owner","admin","user"] as Role[]).every(canUseApp));

// admin-realm capabilities gated to admin tier
for (const r of ["owner", "admin"] as Role[]) {
  check(`${r} can manage users`, canManageUsers(r));
  check(`${r} can assign roles`, canAssignRoles(r));
  check(`${r} can manage registration policy`, canManageRegistrationPolicy(r));
}
check("user cannot manage users", !canManageUsers("user"));
check("user cannot assign roles", !canAssignRoles("user"));
check("user cannot manage registration policy", !canManageRegistrationPolicy("user"));

// canAssignRole — the owner seat is protected; admin tier flips user<->admin
check("admin promotes user -> admin", canAssignRole("admin", "user", "admin"));
check("owner demotes admin -> user", canAssignRole("owner", "admin", "user"));
check("user cannot assign anything", !canAssignRole("user", "user", "admin"));
check("cannot promote anyone TO owner", !canAssignRole("owner", "admin", "owner") && !canAssignRole("admin", "user", "owner"));
check("cannot change the OWNER seat", !canAssignRole("owner", "owner", "admin") && !canAssignRole("admin", "owner", "user"));
check("no-op assignment rejected", !canAssignRole("admin", "user", "user") && !canAssignRole("admin", "admin", "admin"));
check("assignableRoles excludes owner", assignableRoles().length === 2 && !assignableRoles().includes("owner" as Role));

// roleAtLeast
check("owner >= admin >= user", roleAtLeast("owner", "admin") && roleAtLeast("admin", "user") && roleAtLeast("owner", "user"));
check("user not >= admin", !roleAtLeast("user", "admin"));
check("equal roles satisfy >=", roleAtLeast("admin", "admin"));

// resolveRole — owner authoritative by email; single-owner invariant enforced
const OWNER = "ronen@chamama.org";
check("owner email resolves to owner regardless of stored value", resolveRole("Ronen@Chamama.ORG", "user", OWNER) === "owner");
check("owner email is owner even with null stored", resolveRole(OWNER, null, OWNER) === "owner");
check("non-owner stored admin stays admin", resolveRole("x@y.com", "admin", OWNER) === "admin");
check("non-owner stored user stays user", resolveRole("x@y.com", "user", OWNER) === "user");
check("non-owner stored OWNER downgraded to admin", resolveRole("x@y.com", "owner", OWNER) === "admin");
check("non-owner junk stored -> user", resolveRole("x@y.com", "root", OWNER) === "user");
check("missing owner email -> falls back to stored", resolveRole("x@y.com", "admin", null) === "admin");
check("empty email never matches owner", resolveRole("", "user", OWNER) === "user");

if (failures > 0) { console.error(`\nroles.assertions: ${failures} FAILED`); process.exit(1); }
console.log("roles.assertions: all passed");
