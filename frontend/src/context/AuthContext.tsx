import React, { createContext, useContext, useEffect, useState } from "react";
import { getStoredToken, loginApi, logoutApi, meApi, registerApi, setStoredToken } from "../services/api";
import type { AuthUser } from "../types/platform";

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (payload: Parameters<typeof registerApi>[0]) => Promise<void>;
  refresh: () => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setLoading(false);
      return;
    }
    meApi()
      .then((u) => setUser(u))
      .catch(() => {
        setStoredToken(null);
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const login = async (email: string, password: string) => {
    const res = await loginApi(email, password);
    setStoredToken(res.token);
    setUser(res.user);
  };

  const refresh = async () => setUser(await meApi());

  const register = async (payload: Parameters<typeof registerApi>[0]) => {
    const res = await registerApi(payload);
    setStoredToken(res.token);
    setUser(res.user);
  };

  const logout = () => {
    logoutApi();
    setStoredToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, refresh, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
