import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

function getDashboardPath(role: string) {
  if (role === "admin") return "/admin";
  if (role === "staff") return "/staff";
  return "/customer";
}

export default function PublicRoute() {
  const { user, loading } = useAuth();

  if (loading) {
    return <p>Loading...</p>;
  }

  if (user) {
    return <Navigate to={getDashboardPath(user.role)} replace />;
  }

  return <Outlet />;
}