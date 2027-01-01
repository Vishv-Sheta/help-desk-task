import { useCallback, useRef, useState } from "react";

import { NavLink, Outlet, useNavigate } from "react-router-dom";
import type { LucideIcon } from "lucide-react";
import { LogOut, Menu, X, UserRound } from "lucide-react";

import { useAuth } from "../context/AuthContext";
import ProfilePanel from "../components/ProfilePanel";
import { DashboardPanelContext } from "../context/DashboardPanelContext";
import { useAppSettings } from "../context/AppSettingsContext";

export interface DashboardNavItem {
  label: string;
  path: string;
  icon: LucideIcon;
}

interface DashboardLayoutProps {
  brand: string;
  roleLabel: string;
  pageTitle: string;
  navItems: DashboardNavItem[];
}

function DashboardLayout({ brand, roleLabel, pageTitle, navItems }: DashboardLayoutProps) {
  const { user, logout } = useAuth();
  const { settings } = useAppSettings();
  const navigate = useNavigate();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [error, setError] = useState("");
  const [profileOpen, setProfileOpen] = useState(false);

  const [activePanelId, setActivePanelId] = useState<string | null>(null);
  const activePanelIdRef = useRef<string | null>(null);
  const modalCloseRef = useRef<(() => void) | null>(null);

  const registerModal = useCallback(
    (panelId: string, onClose: () => void) => {
      setProfileOpen(false);
      if (
        activePanelIdRef.current &&
        activePanelIdRef.current !== panelId
      ) {
        modalCloseRef.current?.();
      }

      activePanelIdRef.current = panelId;
      modalCloseRef.current = onClose;

      setActivePanelId(panelId);
    },
    [],
  );

  const clearModal = useCallback((panelId: string) => {
    if (activePanelIdRef.current !== panelId) {
      return;
    }

    activePanelIdRef.current = null;
    modalCloseRef.current = null;

    setActivePanelId(null);
  }, []);

  function openProfile() {
    setActivePanelId("profile");
    setProfileOpen(true);
  }

  function closeProfile() {
    setProfileOpen(false);
    setActivePanelId(null);
  }

  async function handleLogout() {
    try {
      await logout();
      navigate("/login", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to log out.");
    }
  }

  return (
    <DashboardPanelContext.Provider value={{ registerModal, clearModal, activePanelId }}>
      <div className="dashboard-layout">
        <aside className={`dashboard-sidebar ${sidebarOpen ? "expanded" : "collapsed"}`}>
          <div className="dashboard-sidebar-header">
            <button
              type="button"
              className="dashboard-menu-button"
              onClick={() => setSidebarOpen(!sidebarOpen)}
              aria-label={sidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
            >
              {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
            {sidebarOpen && (
              <div className="dashboard-brand">
                <strong>{settings?.application_name ?? "Mini Help Desk"}</strong>
                <p>{brand}</p>
              </div>
            )}
          </div>

          <nav className="dashboard-nav">
            {navItems.map((item) => {
              const Icon = item.icon;

              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  className={({ isActive }) =>
                    `dashboard-nav-link ${isActive ? "active" : ""}`
                  }
                  title={!sidebarOpen ? item.label : undefined}
                >
                  <Icon size={20} />
                  {sidebarOpen && <span>{item.label}</span>}
                </NavLink>
              );
            })}
          </nav>

          <div className="dashboard-sidebar-footer">
            <button
              type="button"
              className="dashboard-user-info dashboard-profile-trigger"
              onClick={activePanelId === "profile" ? closeProfile : openProfile}
              title={!sidebarOpen ? "My Profile" : undefined}
            >
              <div className="dashboard-user-avatar">
                {user?.name?.charAt(0).toUpperCase() ?? "U"}
              </div>

              {sidebarOpen && (
                <>
                  <div className="dashboard-user-details">
                    <strong>{user?.name}</strong>
                    <span>{roleLabel}</span>
                  </div>
                  <UserRound size={16} className="dashboard-profile-icon" />
                </>
              )}
            </button>

            <button
              type="button"
              className="dashboard-logout-button"
              onClick={handleLogout}
              title={!sidebarOpen ? "Logout" : undefined}
            >
              <LogOut size={20} />
              {sidebarOpen && <span>Logout</span>}
            </button>
          </div>
        </aside>

        <div className="dashboard-content">
          <header className="dashboard-topbar">
            <div>
              <h1>{pageTitle}</h1>
              <p>Welcome, {user?.name}</p>
              {settings?.support_email && (
                <p>
                  Support:{" "}
                  <a href={`mailto:${settings.support_email}`}>
                    {settings.support_email}
                  </a>
                </p>
              )}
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

          <main className="dashboard-page-content">
            <Outlet />
          </main>
        </div>

        <div id="dashboard-modal-root" />

        <ProfilePanel
          open={profileOpen}
          onClose={closeProfile}
        />
      </div>
    </DashboardPanelContext.Provider>
  );
}

export default DashboardLayout;