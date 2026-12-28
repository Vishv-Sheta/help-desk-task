import { useState } from "react";
import { NavLink, useNavigate, Outlet } from "react-router-dom";

import { Settings, LogOut, Menu, X, Inbox, UserCheck, User, UserRound} from "lucide-react";

import { useAuth } from "../context/AuthContext";
import ProfilePanel from "./ProfilePanel";

function StaffLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [error, setError] = useState("");
  const [profileOpen, setProfileOpen] = useState(false);

  const navigation = [
    { label: "Available Tickets", path: "/staff/queue", icon: Inbox },
    { label: "My Tickets", path: "/staff/assigned", icon: UserCheck },
  ];

  async function handleLogout() {
    try {
      await logout();
      navigate("/login", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to log out.");
    }
  }

  return (
    <div className="admin-layout">
      <aside className={`admin-sidebar ${sidebarOpen ? "expanded" : "collapsed"}`}>
        <div className="admin-sidebar-header">
          <button
            type="button"
            className="admin-menu-button"
            onClick={() => setSidebarOpen((prev) => !prev)}
            aria-label={sidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
            aria-expanded={sidebarOpen}
          >
            <Menu size={22} />
          </button>

          <div className="admin-sidebar-brand">
            <h2>Mini Help Desk</h2>
            <p>Staff Panel</p>
          </div>
        </div>

        <nav className="admin-sidebar-nav">
          <p className="admin-nav-label">MANAGEMENT</p>

          {navigation.map(({ label, path, icon: Icon }) => (
            <NavLink
              key={path}
              to={path}
              title={!sidebarOpen ? label : undefined}
              className={({ isActive }) =>
                `admin-nav-link ${isActive ? "active" : ""}`
              }
            >
              <Icon size={18} />
              <span>{label}</span>
            </NavLink>
          ))}

          <div
            className="admin-nav-link disabled"
            title={!sidebarOpen ? "Settings (Soon)" : undefined}
          >
            <Settings size={18} />
            <span>Settings</span>
            <span className="admin-coming-soon">Soon</span>
          </div>
        </nav>

        <div className="admin-sidebar-footer">
            <button
              type="button"
              className="admin-user-info admin-profile-trigger"
              onClick={() => setProfileOpen(true)}
              title={!sidebarOpen ? "My Profile" : undefined}
            >
              <div className="admin-user-avatar">
                {user?.name?.charAt(0).toUpperCase() ?? "S"}
              </div>

              <div className="admin-user-details">
                <strong>{user?.name}</strong>
                <span>Support Staff</span>
              </div>

              <UserRound size={16} className="admin-profile-icon" />
            </button>

          <button
            type="button"
            className="admin-logout-button"
            onClick={handleLogout}
            title={!sidebarOpen ? "Logout" : undefined}
          >
            <LogOut size={17} />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      <div className="admin-content">
        <header className="admin-topbar">
          <div>
            <h1>Staff Dashboard</h1>
            <p>Welcome, {user?.name}</p>
          </div>
        </header>

        {error && (
          <div className="error-message">
            <span>{error}</span>
            <button
              type="button"
              className="error-close"
              onClick={() => setError("")}
              aria-label="Dismiss error"
            >
              <X size={15} />
            </button>
          </div>
        )}

        <main className="admin-page-content">
          <Outlet />
        </main>
      </div>
      <ProfilePanel
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
      />
    </div>
  );
}

export default StaffLayout;