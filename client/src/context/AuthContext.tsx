import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { UserRole } from "../types";

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: UserRole;
}

export interface UpdatedProfile extends AuthUser{
  created_at: string;
}

interface AuthContextType {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (profile: {
    name: string;
    email: string;
    password?: string;
  }) => Promise<AuthUser>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

async function authRequest( endpoint: string, method = "GET", body?: object ) {
  const response = await fetch(`/api/auth${endpoint}`, {
    method,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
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

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    authRequest("/me")
      .then((data) => setUser(getUser(data)))
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);
  
  async function login(email: string, password: string): Promise<AuthUser> {
    const data = await authRequest("/login", "POST", { email, password });

    const loggedInUser = getUser(data);
    setUser(loggedInUser);

    return loggedInUser;
  }
  
  async function register( name: string, email: string, password: string ) {
    await authRequest("/register", "POST", { name, email, password });
  }

  async function logout() {
    try{
      await authRequest("/logout", "POST");
    }finally{
      setUser(null);
    }
  }
  async function updateProfile(profile: {
    name: string;
    email: string;
    password?: string;
  }): Promise<AuthUser> {
    const data = await authRequest("/profile", "PATCH", profile);
    const updatedUser = getUser(data);
    setUser(updatedUser);
    return updatedUser;
  }
  
  return (
    <AuthContext.Provider
      value={{ user, loading, login, register, logout, updateProfile }}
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