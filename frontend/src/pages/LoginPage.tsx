import { useState } from "react";
import { Navigate, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/useTheme";
import { AppIcon, BrandCrest } from "../components/layout/common/AppIcon";
import { getHomeRouteForRole } from "../utils/navigation";
import "./LoginPage.css";

export function LoginPage() {
  const { user, login } = useAuth();
  const { darkMode, toggleTheme } = useTheme();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (user) {
    return <Navigate to={getHomeRouteForRole(user.role)} replace />;
  }

  const handleLogin = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      await login(email, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="login-shell">
      <aside className="login-editorial-panel">
        <div className="login-editorial-top">
          <div className="login-brand-lockup">
            <BrandCrest size={34} />
            <span className="login-brand-name">UniPortal</span>
          </div>

          <h1 className="login-editorial-title">
            Academic operations, coursework, and rosters in one place.
          </h1>
          <p className="login-editorial-copy">
            Register for semester courses, review uploaded lecture materials,
            track class announcements, and manage academic records with
            role-based access.
          </p>
        </div>

        <div className="login-editorial-footer">
          <Link to="/courses" className="login-catalog-banner">
            <div>
              <strong>Public course catalog</strong>
              <span>Browse active courses and open seat availability</span>
            </div>
            <AppIcon name="catalog" size={18} />
          </Link>
        </div>
      </aside>

      <main className="login-form-panel">
        <div className="login-theme-bar">
          <button
            type="button"
            className="icon-btn"
            onClick={toggleTheme}
            aria-label={
              darkMode ? "Switch to light mode" : "Switch to dark mode"
            }
            title={darkMode ? "Switch to light mode" : "Switch to dark mode"}
          >
            <AppIcon name={darkMode ? "sun" : "moon"} size={18} />
          </button>
        </div>

        <div className="login-form-card">
          <div className="login-mobile-brand">
            <BrandCrest size={30} />
            <span>UniPortal</span>
          </div>

          <div className="login-form-heading">
            <h2>Sign in</h2>
            <p>Enter your university credentials to open your workspace.</p>
          </div>

          <form onSubmit={handleLogin} className="login-form">
            {error && <div className="alert alert-error">{error}</div>}

            <div className="form-field">
              <label htmlFor="login-email">Email address</label>
              <input
                id="login-email"
                type="email"
                className="form-control"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@university.edu"
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="login-password">Password</label>
              <input
                id="login-password"
                type="password"
                className="form-control"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                required
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary login-submit-btn"
              disabled={isSubmitting}
            >
              {isSubmitting ? "Signing in..." : "Sign in"}
            </button>
          </form>

          <p className="login-footer-link">
            Just looking around?{" "}
            <Link to="/courses">Browse Course Catalog</Link>
          </p>
        </div>
      </main>
    </div>
  );
}
