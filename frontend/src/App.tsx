import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";
import { ProtectedRoute } from "./components/ProtectedRoute";
import LoadingSpinner from "./components/layout/common/LoadingSpinner";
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
import CalendarPage from "./pages/CalendarPage";
import ProfilePage from "./pages/ProfilePage";
import ChangePasswordPage from "./pages/ChangePasswordPage";
import QuizAttemptPage from "./pages/QuizAttemptPage";
import QuizReviewPage from "./pages/QuizReviewPage";
import NotificationsPage from "./pages/NotificationsPage";
import AuditLogsPage from "./pages/AuditLogsPage";
import GpaPage from "./pages/GpaPage";
import AdminGpaSettingsPage from "./pages/AdminGpaSettingsPage";

function HomeRedirect() {
  const { user, isLoading } = useAuth();
  if (isLoading) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <LoadingSpinner message="Loading workspace..." />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={getHomeRouteForRole(user.role)} replace />;
}

function DashboardRoute() {
  const { user } = useAuth();

  return user?.role === "DOCTOR" ? <DoctorDashboard /> : <StudentDashboard />;
}

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            {/* Default route */}
            <Route path="/" element={<HomeRedirect />} />

            {/* Public routes */}
            <Route path="/login" element={<LoginPage />} />
            <Route element={<ProtectedRoute allowedRoles={["STUDENT", "DOCTOR"]} />}>
              <Route path="/calendar" element={<CalendarPage />} />
            </Route>
            <Route path="/courses" element={<AvailableCoursesPage />} />

            {/* Authenticated course details & quiz attempts */}
            <Route
              element={
                <ProtectedRoute allowedRoles={["STUDENT", "DOCTOR", "ADMIN"]} />
              }
            >
              <Route path="/courses/:id" element={<CourseDetailsPage />} />
              <Route path="/attempts/:attemptId" element={<QuizAttemptPage />} />
              <Route
                path="/attempts/:attemptId/review"
                element={<QuizReviewPage />}
              />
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
              <Route path="/gpa" element={<GpaPage />} />
            </Route>

            {/* Admin-only routes */}
            <Route element={<ProtectedRoute allowedRoles={["ADMIN"]} />}>
              <Route path="/admin/courses" element={<AdminCoursesPage />} />
              <Route path="/admin/users" element={<AdminUsersPage />} />
              <Route path="/admin/audit-logs" element={<AuditLogsPage />} />
              <Route path="/admin/gpa" element={<AdminGpaSettingsPage />} />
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
              <Route path="/notifications" element={<NotificationsPage />} />
            </Route>

            {/* Fallback */}
            <Route path="*" element={<HomeRedirect />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
