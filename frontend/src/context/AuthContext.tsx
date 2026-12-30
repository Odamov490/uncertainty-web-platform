import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, setUnauthorizedHandler } from "../lib/api";
import type { AuthUser } from "../types/platform";

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (payload: Record<string, string>) => Promise<void>;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
}
const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => setUser(await api.get<AuthUser>("/auth/me")), []);
  useEffect(() => {
    // Earlier versions kept the token where scripts could read it.
    localStorage.removeItem("uncertainty_auth_token");
    setUnauthorizedHandler(() => setUser(null));
    refresh().catch(() => setUser(null)).finally(() => setLoading(false));
  }, [refresh]);

  const value = useMemo<AuthContextValue>(() => ({
    user,
    loading,
    refresh,
    login: async (email, password) => setUser((await api.post<{ user: AuthUser }>("/auth/login", { email, password })).user),
    register: async (payload) => setUser((await api.post<{ user: AuthUser }>("/auth/register", payload)).user),
    logout: async () => {
      await api.post("/auth/logout").catch(() => undefined);
      setUser(null);
    },
  }), [user, loading, refresh]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}

/** What the signed-in person may do; the server checks the same rules. */
export function useCan() {
  const role = useAuth().user?.role;
  return {
    write: Boolean(role && role !== "VIEWER"),
    review: role === "ADMIN" || role === "METROLOGIST" || role === "REVIEWER",
    admin: role === "ADMIN",
  };
}
