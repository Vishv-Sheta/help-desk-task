import { useState, type ReactNode } from "react";
import { NavLink, useNavigate } from "react-router-dom";

import { Users, UserCog, Ticket, Settings, LogOut, Menu, X } from "lucide-react";

import { useAuth } from "../context/AuthContext";

interface AdminLayoutProps {
  children: ReactNode;
}

function AdminLayout({ children }: AdminLayoutProps) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [error, setError] = useState("");

  const navigation = [
    {
      label: "Customers",
      path: "/admin/customers",
      icon: Users,
    },
    {
      label: "Staff",
      path: "/admin/staff",
      icon: UserCog,
    },
    {
      label: "Tickets",
      path: "/admin/tickets",
      icon: Ticket,
    },
  ];

  async function handleLogout() {
    try {
      await logout();
      navigate("/login", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to log out.");
    }
  }

  function closeSidebar() {
    setSidebarOpen(false);
  }

  return (
    <div className="admin-layout">
      {sidebarOpen && (
        <button
          type="button"
          className="admin-sidebar-overlay"
          onClick={closeSidebar}
          aria-label="Close sidebar"
        />
      )}
      <aside className={`admin-sidebar ${sidebarOpen ? "open" : ""}`}>
        <div className="admin-sidebar-header">
          <div>
            <h2>Mini Help Desk</h2>
            <p>Admin Panel</p>
          </div>
        </div>

        <nav className="admin-sidebar-nav">
          <p className="admin-nav-label">MANAGEMENT</p>

          {navigation.map(({ label, path, icon: Icon }) => (
            <NavLink
              key={path}
              to={path}
              className={({ isActive }) =>
                `admin-nav-link ${isActive ? "active" : ""}`
              }
              onClick={closeSidebar}
            >
              <Icon size={18} />
              <span>{label}</span>
            </NavLink>
          ))}

          <div className="admin-nav-link disabled">
            <Settings size={18} />
            <span>Settings</span>
            <span className="admin-coming-soon">Soon</span>
          </div>
        </nav>

        <div className="admin-sidebar-footer">
          <div className="admin-user-info">
            <div className="admin-user-avatar">
              {user?.name?.charAt(0).toUpperCase() ?? "A"}
            </div>

            <div className="admin-user-details">
              <strong>{user?.name}</strong>
              <span>Administrator</span>
            </div>
          </div>

          <button
            type="button"
            className="admin-logout-button"
            onClick={handleLogout}
          >
            <LogOut size={17} />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      <div className="admin-content">
        <header className="admin-topbar">
          <button
            type="button"
            className="admin-menu-button"
            onClick={() => setSidebarOpen((prev) => !prev)}
            aria-label="Open sidebar"
          >
            <Menu size={22} />
          </button>

          <div>
            <h1>Admin Dashboard</h1>
            <p>Welcome, {user?.name}</p>
          </div>
        </header>

        {error && (
          <div className="error-message">
            {error}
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

        <main className="admin-page-content">{children}</main>
      </div>
    </div>
  );
}

export default AdminLayout;