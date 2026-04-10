"use client";

import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from "react";
import { useRouter, usePathname } from "next/navigation";

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  avatar: string;
  role: "admin" | "editor" | "viewer";
  provider: "credentials" | "google";
  createdAt: string;
}

interface AuthState {
  user: UserProfile | null;
  isLoading: boolean;
  isAuthenticated: boolean;
}

interface AuthContextType extends AuthState {
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  signup: (name: string, email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  loginWithGoogle: () => Promise<void>;
  logout: () => void;
  updateProfile: (updates: Partial<UserProfile>) => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

const STORAGE_KEY = "observo_auth";
const USERS_KEY = "observo_users";

// Simulated user database in localStorage for demo
function getStoredUsers(): Record<string, { name: string; email: string; password: string; createdAt: string }> {
  if (typeof window === "undefined") return {};
  try { return JSON.parse(localStorage.getItem(USERS_KEY) || "{}"); } catch { return {}; }
}

function storeUser(email: string, data: { name: string; email: string; password: string; createdAt: string }) {
  const users = getStoredUsers();
  users[email.toLowerCase()] = data;
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

// Pre-seed a demo account
function ensureDemoAccount() {
  const users = getStoredUsers();
  if (!users["demo@observo.dev"]) {
    storeUser("demo@observo.dev", { name: "Demo User", email: "demo@observo.dev", password: "demo123", createdAt: new Date().toISOString() });
  }
}

const PUBLIC_PATHS = ["/", "/login", "/signup"];

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [state, setState] = useState<AuthState>({ user: null, isLoading: true, isAuthenticated: false });

  // Load auth from localStorage on mount
  useEffect(() => {
    ensureDemoAccount();
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const user = JSON.parse(stored) as UserProfile;
        setState({ user, isLoading: false, isAuthenticated: true });
      } else {
        setState((s) => ({ ...s, isLoading: false }));
      }
    } catch {
      setState((s) => ({ ...s, isLoading: false }));
    }
  }, []);

  // Protect routes
  useEffect(() => {
    if (state.isLoading) return;
    if (!state.isAuthenticated && !PUBLIC_PATHS.includes(pathname)) {
      router.push("/login");
    }
  }, [state.isLoading, state.isAuthenticated, pathname, router]);

  const persistUser = (user: UserProfile) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
    setState({ user, isLoading: false, isAuthenticated: true });
  };

  const login = useCallback(async (email: string, password: string): Promise<{ success: boolean; error?: string }> => {
    // Simulate network delay
    await new Promise((r) => setTimeout(r, 800));
    const users = getStoredUsers();
    const record = users[email.toLowerCase()];
    if (!record || record.password !== password) {
      return { success: false, error: "Invalid email or password" };
    }
    const user: UserProfile = {
      id: `usr-${Date.now()}`, name: record.name, email: record.email,
      avatar: record.name.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase(),
      role: "admin", provider: "credentials", createdAt: record.createdAt,
    };
    persistUser(user);
    router.push("/dashboard");
    return { success: true };
  }, [router]);

  const signup = useCallback(async (name: string, email: string, password: string): Promise<{ success: boolean; error?: string }> => {
    await new Promise((r) => setTimeout(r, 800));
    const users = getStoredUsers();
    if (users[email.toLowerCase()]) {
      return { success: false, error: "An account with this email already exists" };
    }
    if (password.length < 6) {
      return { success: false, error: "Password must be at least 6 characters" };
    }
    storeUser(email, { name, email, password, createdAt: new Date().toISOString() });
    const user: UserProfile = {
      id: `usr-${Date.now()}`, name, email,
      avatar: name.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase(),
      role: "admin", provider: "credentials", createdAt: new Date().toISOString(),
    };
    persistUser(user);
    router.push("/dashboard");
    return { success: true };
  }, [router]);

  const loginWithGoogle = useCallback(async () => {
    // Simulated Google OAuth for demo — in production, use NextAuth.js with Google provider
    await new Promise((r) => setTimeout(r, 1200));
    const user: UserProfile = {
      id: `usr-g-${Date.now()}`, name: "Siva Rama Teja", email: "teja@gmail.com",
      avatar: "ST", role: "admin", provider: "google", createdAt: new Date().toISOString(),
    };
    storeUser(user.email, { name: user.name, email: user.email, password: "__google__", createdAt: user.createdAt });
    persistUser(user);
    router.push("/dashboard");
  }, [router]);

  const logout = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setState({ user: null, isLoading: false, isAuthenticated: false });
    router.push("/login");
  }, [router]);

  const updateProfile = useCallback((updates: Partial<UserProfile>) => {
    setState((prev) => {
      if (!prev.user) return prev;
      const updated = { ...prev.user, ...updates };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      return { ...prev, user: updated };
    });
  }, []);

  return (
    <AuthContext.Provider value={{ ...state, login, signup, loginWithGoogle, logout, updateProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
