import { Ticket } from "lucide-react";

import DashboardLayout from "./DashboardLayout";

function CustomerLayout() {
  const navigation = [
    {
      label: "My Tickets",
      path: "/customer",
      icon: Ticket,
    },
  ];

  return (
    <DashboardLayout
      brand="Customer Panel"
      roleLabel="Customer"
      pageTitle="My Dashboard"
      navItems={navigation}
    />
  );
}

export default CustomerLayout;