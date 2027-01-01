import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

import { getPublicAppSettings } from "../api";
import type { TicketPriority } from "../types";

export interface AppSettings {
  application_name: string;
  support_email: string | null;
  default_ticket_priority: TicketPriority;
  customer_ticket_editing: boolean;
}

interface AppSettingsContextType {
  settings: AppSettings | null;
  loading: boolean;
  setSettings: (settings: AppSettings) => void;
}

const AppSettingsContext = createContext<AppSettingsContextType | null>(null);

export function AppSettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadSettings() {
      try {
        const data = await getPublicAppSettings();
        setSettings(data);
      } catch (error) {
        console.error("Could not load application settings:", error);
      } finally {
        setLoading(false);
      }
    }

    loadSettings();
  }, []);

  return (
    <AppSettingsContext.Provider value={{ settings, loading, setSettings }}>
      {children}
    </AppSettingsContext.Provider>
  );
}

export function useAppSettings() {
  const context = useContext(AppSettingsContext);

  if (!context) {
    throw new Error("useAppSettings must be used within an AppSettingsProvider");
  }

  return context;
}
