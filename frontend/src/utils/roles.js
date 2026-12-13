import { SEED_USERS } from "../data/mockWorkspace";

export const VALID_ROLES = ["user", "developer", "admin"];

export function getUserRole(user) {
  const role = String(user?.role || "user").toLowerCase();
  return VALID_ROLES.includes(role) ? role : "user";
}

export function getDefaultHomeForRole(role) {
  switch (role) {
    case "developer":
      return "/developer-portal";
    case "admin":
      return "/admin";
    default:
      return "/subscription";
  }
}

export function inferDemoUserProfile(email) {
  const normalized = String(email || "").trim().toLowerCase();
  const matched = SEED_USERS.find((u) => u.email.toLowerCase() === normalized);
  if (matched) {
    return {
      id: matched.id,
      email: matched.email,
      full_name: matched.full_name,
      role: matched.role,
    };
  }
  return { id: "local", email: normalized };
}
