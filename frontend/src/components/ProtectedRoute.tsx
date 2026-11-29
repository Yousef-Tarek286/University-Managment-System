
import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

type ProtectedRouteProps = {
  allowedRoles: string[];
};

export function ProtectedRoute({ allowedRoles }: ProtectedRouteProps) {
  const { user, isLoading } = useAuth();

  // Wait until the saved login session has been checked.
  if (isLoading) {
    return <div>Loading...</div>;
  }

  // Not logged in: send to login page.
  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // Logged in, but role is not allowed.
  if (!allowedRoles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }

  // User is authenticated and has an allowed role.
  return <Outlet />;
}
