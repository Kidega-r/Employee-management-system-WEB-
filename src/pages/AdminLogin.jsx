import { useState } from "react";
import { adminLogin } from "../admin_login";
import DashboardIcon from "../components/DashboardIcon";
import "./AdminLogin.css";

function AdminLogin() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      await adminLogin(email, password);
      window.location.assign("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Admin login failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="admin-login-page">
      <div className="admin-login-card">
        <div className="admin-login-icon"><DashboardIcon name="shield" size={24} /></div>

        <h1>Admin Portal</h1>
        <p className="admin-subtitle">
          Employee Management System
        </p>

        <form onSubmit={handleSubmit}>
          <label htmlFor="admin-email">Administrator email</label>
          <input
            id="admin-email"
            name="email"
            type="email"
            placeholder="Enter administrator email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
          />

          <label htmlFor="admin-password">Password</label>
          <div className="admin-password-field">
            <input
              id="admin-password"
              name="password"
              type={showPassword ? "text" : "password"}
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
            <button
              className="admin-password-toggle"
              type="button"
              onClick={() => setShowPassword((current) => !current)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
            >
              <DashboardIcon name={showPassword ? "eyeOff" : "eye"} size={18} />
            </button>
          </div>

          {error && <p className="admin-error">{error}</p>}

          <button type="submit" disabled={loading}>
            {loading ? "Signing in..." : "Sign In as Admin"}
          </button>
        </form>

        <p className="admin-security">
          Restricted access · Authorized administrators only
        </p>
        <a className="admin-back-link" href="/">
          Back to welcome page
        </a>
      </div>
    </div>
  );
}

export default AdminLogin;