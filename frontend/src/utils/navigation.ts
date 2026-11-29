export function getHomeRouteForRole(role?: string): string {
  switch (role) {
    case "ADMIN":
      return "/admin/users";
    case "DOCTOR":
    case "STUDENT":
      return "/dashboard";
    default:
      return "/login";
  }
}
