import { Users, UserCog, Ticket, Settings} from "lucide-react";

import DashboardLayout from "./DashboardLayout";

function AdminLayout() {
  const navigation = [
    { label: "Customers", path: "/admin/customers", icon: Users },
    { label: "Staff", path: "/admin/staff", icon: UserCog },
    { label: "Tickets", path: "/admin/tickets", icon: Ticket },
    { label: "Settings", path: "/admin/settings", icon: Settings },
  ];

  return (
    <DashboardLayout
      brand="Admin Panel"
      roleLabel="Administrator"
      pageTitle="Admin Dashboard"
      navItems={navigation}
    />
  );
}

export default AdminLayout;