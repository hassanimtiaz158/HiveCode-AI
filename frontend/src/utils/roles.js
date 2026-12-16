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
