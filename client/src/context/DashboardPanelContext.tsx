import { createContext, useContext, type ReactNode } from "react";

interface DashboardPanelContextType {
  registerModal: (panel: ReactNode, onClose: () => void) => void;
  clearModal: () => void;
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