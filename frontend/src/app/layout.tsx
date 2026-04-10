"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import clsx from "clsx";
import {
  LayoutDashboard, FolderKanban, Activity, Bell, FileText, Brain,
  Database, Settings, ChevronLeft, ChevronRight, Terminal, Wifi,
  Search, User, LogOut, Menu, X, UserCircle, Home,
} from "lucide-react";
import { AuthProvider, useAuth } from "@/context/AuthContext";

import "./globals.css";

function makeQueryClient(): QueryClient {
  return new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 2, refetchOnWindowFocus: false }, mutations: { retry: 0 } } });
}
let browserQueryClient: QueryClient | undefined;
function getQueryClient(): QueryClient {
  if (typeof window === "undefined") return makeQueryClient();
  if (!browserQueryClient) browserQueryClient = makeQueryClient();
  return browserQueryClient;
}

interface NavItem { label: string; href: string; icon: React.ReactNode; section: string; badge?: number }

const navItems: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: <LayoutDashboard size={18} />, section: "01" },
  { label: "Projects", href: "/projects", icon: <FolderKanban size={18} />, section: "02" },
  { label: "Drift Monitor", href: "/drift", icon: <Activity size={18} />, section: "03" },
  { label: "LLM Evaluation", href: "/llm", icon: <Brain size={18} />, section: "04" },
  { label: "Alerts", href: "/alerts", icon: <Bell size={18} />, section: "05", badge: 3 },
  { label: "Reports", href: "/reports", icon: <FileText size={18} />, section: "06" },
  { label: "Datasets", href: "/datasets", icon: <Database size={18} />, section: "07" },
  { label: "Settings", href: "/settings", icon: <Settings size={18} />, section: "08" },
];

function AppSidebar({ collapsed, onToggle, currentPath, mobileOpen, onMobileClose }: {
  collapsed: boolean; onToggle: () => void; currentPath: string; mobileOpen: boolean; onMobileClose: () => void;
}) {
  return (
    <>
      {mobileOpen && <div className="fixed inset-0 z-40 bg-black/60 lg:hidden" onClick={onMobileClose} />}
      <aside className={clsx(
        "fixed top-0 left-0 z-50 h-full bg-[#0a0a0a] border-r border-neutral-800 flex flex-col transition-all duration-200",
        "lg:relative lg:translate-x-0", collapsed ? "lg:w-16" : "lg:w-64",
        mobileOpen ? "translate-x-0 w-64" : "-translate-x-full w-64",
      )}>
        <div className="flex items-center justify-between h-14 px-4 border-b border-neutral-800">
          {!collapsed && (
            <Link href="/dashboard" className="flex items-center gap-2 overflow-hidden">
              <Terminal size={20} className="text-green-400 shrink-0" />
              <span className="font-mono text-sm text-[#e5e5e5] font-semibold truncate">observo<span className="text-green-400">_</span></span>
            </Link>
          )}
          {collapsed && <Link href="/dashboard"><Terminal size={20} className="text-green-400 mx-auto" /></Link>}
          <button onClick={onToggle} className="hidden lg:flex items-center justify-center w-6 h-6 text-neutral-500 hover:text-[#e5e5e5] transition-colors">
            {collapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
          </button>
          <button onClick={onMobileClose} className="lg:hidden flex items-center justify-center w-6 h-6 text-neutral-500 hover:text-[#e5e5e5]">
            <X size={16} />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto py-4 px-2">
          <ul className="space-y-1">
            {navItems.map((item) => {
              const isActive = currentPath === item.href || (item.href !== "/dashboard" && currentPath.startsWith(item.href));
              return (
                <li key={item.href}>
                  <Link href={item.href} onClick={onMobileClose}
                    className={clsx(
                      "flex items-center gap-3 px-3 py-2.5 rounded text-sm transition-all duration-150",
                      isActive ? "bg-neutral-900 text-green-400 border-l-2 border-green-400" : "text-neutral-400 hover:bg-neutral-900 hover:text-[#e5e5e5]",
                      collapsed && "justify-center px-0",
                    )} title={collapsed ? item.label : undefined}>
                    <span className="shrink-0">{item.icon}</span>
                    {!collapsed && (
                      <>
                        <span className="flex-1 truncate">{item.label}</span>
                        <span className="font-mono text-[10px] text-neutral-600">{item.section}</span>
                        {item.badge !== undefined && item.badge > 0 && (
                          <span className="flex items-center justify-center min-w-[18px] h-[18px] px-1 font-mono text-[10px] bg-red-400/20 text-red-400 rounded-full">{item.badge}</span>
                        )}
                      </>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {!collapsed && (
          <div className="px-4 py-3 border-t border-neutral-800">
            <p className="font-mono text-[10px] text-neutral-600">Observo v1.0.0</p>
            <p className="font-mono text-[10px] text-neutral-600 mt-0.5">ML & LLM Monitoring</p>
          </div>
        )}
      </aside>
    </>
  );
}

function AppNavbar({ onMobileMenuToggle, currentPath }: { onMobileMenuToggle: () => void; currentPath: string }) {
  const { user, logout } = useAuth();
  const [searchFocused, setSearchFocused] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => { if (menuRef.current && !menuRef.current.contains(e.target as Node)) setUserMenuOpen(false); };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const pathLabel = currentPath === "/" ? "home" : currentPath.split("/").filter(Boolean)[0] || "dashboard";

  return (
    <header className="sticky top-0 z-30 h-14 bg-[#0a0a0a]/80 backdrop-blur-md border-b border-neutral-800">
      <div className="flex items-center justify-between h-full px-4 lg:px-6">
        <div className="flex items-center gap-3">
          <button onClick={onMobileMenuToggle} className="lg:hidden flex items-center justify-center w-8 h-8 text-neutral-500 hover:text-[#e5e5e5]"><Menu size={18} /></button>
          <div className="hidden sm:flex items-center gap-2 font-mono text-sm">
            <span className="text-green-400">~</span><span className="text-neutral-600">/</span>
            <span className="text-[#e5e5e5]">{pathLabel}</span>
            <span className="text-neutral-600">$</span><span className="text-neutral-400">monitor</span>
            <span className="text-green-400">--live</span>
            <span className="w-2 h-4 bg-green-400 animate-pulse inline-block ml-1" />
          </div>
        </div>

        <div className="hidden md:flex items-center flex-1 max-w-md mx-8">
          <div className={clsx("flex items-center w-full gap-2 px-3 py-1.5 rounded border transition-colors", searchFocused ? "border-green-400 bg-neutral-900" : "border-neutral-800 bg-[#0a0a0a]")}>
            <Search size={14} className="text-neutral-500 shrink-0" />
            <input type="text" placeholder="Search projects, metrics, alerts..." className="flex-1 bg-transparent font-mono text-sm text-[#e5e5e5] placeholder:text-neutral-600 outline-none" onFocus={() => setSearchFocused(true)} onBlur={() => setSearchFocused(false)} />
            <kbd className="hidden lg:inline-flex px-1.5 py-0.5 font-mono text-[10px] text-neutral-600 border border-neutral-700 rounded">/</kbd>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5"><Wifi size={14} className="text-green-400" /><span className="hidden sm:inline font-mono text-[10px] text-green-400">LIVE</span></div>
          <Link href="/alerts" className="relative flex items-center justify-center w-8 h-8 text-neutral-500 hover:text-[#e5e5e5] transition-colors">
            <Bell size={16} /><span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 bg-red-400 rounded-full border-2 border-[#0a0a0a]" />
          </Link>

          {/* Back to Home */}
          <Link href="/" className="flex items-center justify-center w-8 h-8 text-neutral-500 hover:text-green-400 transition-colors" title="Back to home">
            <Home size={16} />
          </Link>

          <div ref={menuRef} className="relative">
            <button onClick={() => setUserMenuOpen(!userMenuOpen)} className="flex items-center gap-2 text-neutral-500 hover:text-[#e5e5e5] transition-colors">
              <div className="flex items-center justify-center w-8 h-8 rounded-full bg-gradient-to-br from-green-400 to-blue-400 text-black text-xs font-bold">
                {user?.avatar || "U"}
              </div>
            </button>
            {userMenuOpen && (
              <div className="absolute right-0 top-12 w-56 bg-neutral-900 border border-neutral-800 rounded-lg shadow-xl z-50 overflow-hidden">
                <div className="px-4 py-3 border-b border-neutral-800">
                  <div className="font-mono text-sm text-[#e5e5e5] font-bold">{user?.name || "User"}</div>
                  <div className="font-mono text-[10px] text-neutral-500">{user?.email || ""}</div>
                  {user?.provider === "google" && <span className="inline-block mt-1 px-1.5 py-0.5 font-mono text-[9px] bg-blue-400/10 text-blue-400 rounded">Google</span>}
                </div>
                <div className="py-1">
                  <Link href="/profile" onClick={() => setUserMenuOpen(false)} className="flex items-center gap-3 px-4 py-2.5 font-mono text-xs text-neutral-400 hover:bg-neutral-800 hover:text-[#e5e5e5] transition-colors">
                    <UserCircle size={14} /><span>Profile</span>
                  </Link>
                  <Link href="/settings" onClick={() => setUserMenuOpen(false)} className="flex items-center gap-3 px-4 py-2.5 font-mono text-xs text-neutral-400 hover:bg-neutral-800 hover:text-[#e5e5e5] transition-colors">
                    <Settings size={14} /><span>Settings</span>
                  </Link>
                  <button onClick={() => { setUserMenuOpen(false); logout(); }} className="flex items-center gap-3 px-4 py-2.5 font-mono text-xs text-red-400 hover:bg-neutral-800 transition-colors w-full">
                    <LogOut size={14} /><span>Sign Out</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const queryClient = getQueryClient();
  const pathname = usePathname();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isPublicPage = pathname === "/" || pathname === "/login" || pathname === "/signup";

  return (
    <html lang="en" className="dark">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="description" content="Observo - ML & LLM Monitoring Platform. Real-time drift detection, LLM evaluation, and model performance monitoring." />
        <title>Observo - ML & LLM Monitoring Platform</title>
        <link rel="icon" href="/favicon.ico" />
      </head>
      <body className="bg-[#0a0a0a] text-[#e5e5e5] antialiased">
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            {isPublicPage ? (
              <>{children}</>
            ) : (
              <div className="flex h-screen overflow-hidden">
                <AppSidebar collapsed={sidebarCollapsed} onToggle={() => setSidebarCollapsed(!sidebarCollapsed)} currentPath={pathname} mobileOpen={mobileMenuOpen} onMobileClose={() => setMobileMenuOpen(false)} />
                <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
                  <AppNavbar onMobileMenuToggle={() => setMobileMenuOpen(!mobileMenuOpen)} currentPath={pathname} />
                  <main className="flex-1 overflow-y-auto">
                    <div className="max-w-[1600px] mx-auto px-4 lg:px-8 py-6 lg:py-8">{children}</div>
                  </main>
                </div>
              </div>
            )}
          </AuthProvider>
        </QueryClientProvider>
      </body>
    </html>
  );
}
