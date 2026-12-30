import { createContext, useContext } from "react";

interface DashboardPanelContextType {
  registerModal: (panelId: string, onClose: () => void) => void;
  clearModal: (panelId: string) => void;
  activePanelId: string | null;
}

export const DashboardPanelContext =
  createContext<DashboardPanelContextType | null>(null);

export function useDashboardPanel() {
  const context = useContext(DashboardPanelContext);

  if (!context) {
    throw new Error("Modal must be used inside DashboardLayout.");
  }

  return context;
}