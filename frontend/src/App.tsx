import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { getHomeRouteForRole } from "./utils/navigation";

import { LoginPage } from "./pages/LoginPage";
import { AvailableCoursesPage } from "./pages/AvailableCoursesPage";
import { MyCoursesPage } from "./pages/MyCoursesPage";
import CourseDetailsPage from "./pages/CourseDetailsPage";
import AdminCoursesPage from "./pages/AdminCoursesPage";
import AdminUsersPage from "./pages/AdminUsersPage";
import DoctorCoursesPage from "./pages/DoctorCoursesPage";
import StudentDashboard from "./pages/StudentDashboard";
import DoctorDashboard from "./pages/DoctorDashboard";
import ProfilePage from "./pages/ProfilePage";
import ChangePasswordPage from "./pages/ChangePasswordPage";

function HomeRedirect() {
  const { user, isLoading } = useAuth();
  if (isLoading) return <div>Loading...</div>;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={getHomeRouteForRole(user.role)} replace />;
}

function DashboardRoute() {
  const { user } = useAuth();

  return user?.role === "DOCTOR" ? <DoctorDashboard /> : <StudentDashboard />;
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Default route */}
          <Route path="/" element={<HomeRedirect />} />

          {/* Public routes */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/courses" element={<AvailableCoursesPage />} />

          {/* Authenticated course details */}
          <Route
            element={
              <ProtectedRoute allowedRoles={["STUDENT", "DOCTOR", "ADMIN"]} />
            }
          >
            <Route path="/courses/:id" element={<CourseDetailsPage />} />
          </Route>

          {/* Student and Doctor routes */}
          <Route
            element={<ProtectedRoute allowedRoles={["STUDENT", "DOCTOR"]} />}
          >
            <Route path="/dashboard" element={<DashboardRoute />} />
          </Route>

          {/* Student-only routes */}
          <Route element={<ProtectedRoute allowedRoles={["STUDENT"]} />}>
            <Route path="/my-courses" element={<MyCoursesPage />} />
          </Route>

          {/* Admin-only routes */}
          <Route element={<ProtectedRoute allowedRoles={["ADMIN"]} />}>
            <Route path="/admin/courses" element={<AdminCoursesPage />} />
            <Route path="/admin/users" element={<AdminUsersPage />} />
          </Route>

          {/* Doctor-only routes */}
          <Route element={<ProtectedRoute allowedRoles={["DOCTOR"]} />}>
            <Route path="/doctor/courses" element={<DoctorCoursesPage />} />
          </Route>

          {/* Profile & Password routes - all authenticated users */}
          <Route
            element={
              <ProtectedRoute allowedRoles={["STUDENT", "DOCTOR", "ADMIN"]} />
            }
          >
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/change-password" element={<ChangePasswordPage />} />
          </Route>

          {/* Fallback */}
          <Route path="*" element={<HomeRedirect />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
