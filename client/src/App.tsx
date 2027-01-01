import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";

import { useAuth } from "./context/AuthContext";
import { AppSettingsProvider } from "./context/AppSettingsContext";
import PublicRoute from "./middleware/PublicRoute";
import ProtectedRoute from "./middleware/ProtectedRoute";

import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import CustomerPage from "./pages/CustomerPage";
import AdminPage from "./pages/AdminPage";
import StaffPage from "./pages/StaffPage";
import CreateStaffPage from "./pages/CreateStaffPage";
import AdminStaffPage from "./pages/AdminStaffPage";
import AdminTicketsPage from "./pages/AdminTicketsPage";
import AdminLayout from "./components/AdminLayout";
import StaffLayout from "./components/StaffLayout";
import CustomerLayout from "./components/CustomerLayout";
import AdminSettingsPage from "./pages/AdminSettingsPage";

function getDashboardPath(role: string) {
  if (role === "admin") return "/admin";
  if (role === "staff") return "/staff/queue";
  return "/customer";
}

function HomeRedirect() {
  const { user, loading } = useAuth();

  if (loading) return <p>Loading...</p>;

  if (!user) return <Navigate to="/login" replace />;

  return <Navigate to={getDashboardPath(user.role)} replace />;
}

function App() {
  return (
    <AppSettingsProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<HomeRedirect />} />

          <Route element={<PublicRoute />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
          </Route>

          <Route element={<ProtectedRoute allowedRole="customer" />}>
            <Route element={<CustomerLayout />}>
              <Route path="/customer" element={<CustomerPage />} />
              <Route path="/customer/tickets/:ticketId" element={<CustomerPage />} />
            </Route>
          </Route>

          <Route element={<ProtectedRoute allowedRole="staff" />}>
            <Route element={<StaffLayout />}>
              <Route path="/staff" element={<Navigate to="/staff/queue" replace />} />
              <Route path="/staff/queue" element={<StaffPage />} />
              <Route path="/staff/queue/:ticketId" element={<StaffPage />} />
              <Route path="/staff/assigned" element={<StaffPage />} />
              <Route path="/staff/assigned/:ticketId" element={<StaffPage />} />
              <Route path="/staff/shared" element={<StaffPage />} />
              <Route path="/staff/shared/:ticketId" element={<StaffPage />} />
            </Route>
          </Route>

          <Route element={<ProtectedRoute allowedRole="admin" />}>
            <Route element={<AdminLayout />}>
              <Route path="/admin" element={<Navigate to="/admin/customers" replace />} />
              <Route path="/admin/customers" element={<AdminPage />} />
              <Route path="/admin/customers/:customerId" element={<AdminPage />} />
              <Route path="/admin/customers/:customerId/tickets/:ticketId" element={<AdminPage />} />
              <Route path="/admin/staff" element={<AdminStaffPage />} />
              <Route path="/admin/staff/:staffId" element={<AdminStaffPage />} />
              <Route path="/admin/staff/create" element={<CreateStaffPage />} />
              <Route path="/admin/tickets" element={<AdminTicketsPage />} />
              <Route path="/admin/tickets/:ticketId" element={<AdminTicketsPage />} />
              <Route path="/admin/settings" element={<AdminSettingsPage />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AppSettingsProvider>
  );
}

export default App;