import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: "customer" | "admin";
}

interface AuthContextType {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const SESSION_KEY = "account_session_id";

async function authRequest( endpoint: string, method = "GET", body?: object ) {
  const accountSessionId = sessionStorage.getItem(SESSION_KEY);

  const response = await fetch(`/api/auth${endpoint}`, {
    method,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(accountSessionId
        ? { "X-Account-Session": accountSessionId }
        : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error || "Something went wrong");
  }

  return data;
}

function getUser(data: any): AuthUser {
  return data.user ?? data;
}

function saveAccountSession(data: any) {
  if (typeof data.accountSessionId !== "string") {
    throw new Error("Account session was not returned by the server");
  }

  sessionStorage.setItem(SESSION_KEY, data.accountSessionId);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const accountSessionId = sessionStorage.getItem(SESSION_KEY);

    if (!accountSessionId) {
      setLoading(false);
      return;
    }

    authRequest("/me")
      .then((data) => setUser(getUser(data)))
      .catch(() => {
        sessionStorage.removeItem(SESSION_KEY);
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);
  
  async function login(email: string, password: string): Promise<AuthUser> {
    const data = await authRequest("/login", "POST", { email, password });

    saveAccountSession(data);

    const loggedInUser = getUser(data);
    setUser(loggedInUser);

    return loggedInUser;
  }

  async function register( name: string, email: string, password: string ) {
    const data = await authRequest("/register", "POST", { name, email, password });

    saveAccountSession(data);
    setUser(getUser(data));
  }

  async function logout() {
    try{
      await authRequest("/logout", "POST");
    }finally{
      sessionStorage.removeItem(SESSION_KEY);
      setUser(null);
    }
  }

  return (
    <AuthContext.Provider
      value={{ user, loading, login, register, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return context;
}
