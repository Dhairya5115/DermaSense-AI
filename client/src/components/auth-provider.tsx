"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ApiClientError, apiFetch, getStoredToken, setStoredToken } from "@/lib/api";
import type { SkinType, User } from "@/lib/types";

type LoginInput = { email: string; password: string };
type RegisterInput = {
  name: string;
  email: string;
  password: string;
  city?: string;
  age?: number;
  skinType?: SkinType;
};
type ProfileInput = {
  name?: string;
  city?: string;
  age?: number | null;
  skinType?: SkinType | null;
};

type AuthContextValue = {
  user: User | null;
  loading: boolean;
  login: (input: LoginInput) => Promise<User>;
  register: (input: RegisterInput) => Promise<User>;
  logout: () => void;
  updateProfile: (input: ProfileInput) => Promise<User>;
  refresh: () => Promise<void>;
};

const AuthContext = React.createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<User | null>(null);
  const [loading, setLoading] = React.useState(true);
  const router = useRouter();

  const refresh = React.useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }

    // Retry once: a reload or flaky network can abort the first /auth/me request mid-flight,
    // and that should never sign the user out. Only a real 401/403 clears the stored token.
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const data = await apiFetch<{ user: User }>("/auth/me");
        setUser(data.user);
        setLoading(false);
        return;
      } catch (err) {
        const rejected = err instanceof ApiClientError && (err.status === 401 || err.status === 403);
        if (rejected) {
          setStoredToken(null);
          setUser(null);
          setLoading(false);
          return;
        }
        if (attempt === 0) {
          await new Promise((resolve) => window.setTimeout(resolve, 500));
          continue;
        }
        setUser(null);
        setLoading(false);
        return;
      }
    }
  }, []);

  React.useEffect(() => {
    void refresh();
  }, [refresh]);

  const login = React.useCallback(async (input: LoginInput) => {
    const data = await apiFetch<{ token: string; user: User }>("/auth/login", {
      method: "POST",
      body: input,
      token: null,
    });
    setStoredToken(data.token);
    setUser(data.user);
    return data.user;
  }, []);

  const register = React.useCallback(async (input: RegisterInput) => {
    const data = await apiFetch<{ token: string; user: User }>("/auth/register", {
      method: "POST",
      body: input,
      token: null,
    });
    setStoredToken(data.token);
    setUser(data.user);
    return data.user;
  }, []);

  const logout = React.useCallback(() => {
    setStoredToken(null);
    setUser(null);
    router.push("/");
  }, [router]);

  const updateProfile = React.useCallback(async (input: ProfileInput) => {
    const data = await apiFetch<{ user: User }>("/auth/me", { method: "PATCH", body: input });
    setUser(data.user);
    return data.user;
  }, []);

  const value = React.useMemo<AuthContextValue>(
    () => ({ user, loading, login, register, logout, updateProfile, refresh }),
    [user, loading, login, register, logout, updateProfile, refresh]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = React.useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
