import { Inbox, Share2, UserCheck} from "lucide-react";

import DashboardLayout from "./DashboardLayout";

function StaffLayout() {
  const navigation = [
    { label: "Available Tickets", path: "/staff/queue", icon: Inbox },
    { label: "My Tickets", path: "/staff/assigned", icon: UserCheck },
    { label: "Shared Tickets", path: "/staff/shared", icon: Share2 },
  ];

  return (
    <DashboardLayout
      brand="Staff Panel"
      roleLabel="Support Staff"
      pageTitle="Staff Dashboard"
      navItems={navigation}
    />
  );
}

export default StaffLayout;