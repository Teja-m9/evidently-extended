"use client";

import { useState, useCallback } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import clsx from "clsx";
import {
  LayoutDashboard,
  FolderKanban,
  Activity,
  Bell,
  FileText,
  Brain,
  Database,
  Settings,
  ChevronLeft,
  ChevronRight,
  Terminal,
  Wifi,
  WifiOff,
  Search,
  User,
  LogOut,
  Menu,
  X,
} from "lucide-react";

import "./globals.css";

// ── Query Client ─────────────────────────────────────────────────────────────

function makeQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        retry: 2,
        refetchOnWindowFocus: false,
      },
      mutations: {
        retry: 0,
      },
    },
  });
}

let browserQueryClient: QueryClient | undefined;

function getQueryClient(): QueryClient {
  if (typeof window === "undefined") {
    return makeQueryClient();
  }
  if (!browserQueryClient) {
    browserQueryClient = makeQueryClient();
  }
  return browserQueryClient;
}

// ── Navigation Items ─────────────────────────────────────────────────────────

interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
  section: string;
  badge?: number;
}

const navItems: NavItem[] = [
  {
    label: "Dashboard",
    href: "/",
    icon: <LayoutDashboard size={18} />,
    section: "01",
  },
  {
    label: "Projects",
    href: "/projects",
    icon: <FolderKanban size={18} />,
    section: "02",
  },
  {
    label: "Drift Monitor",
    href: "/drift",
    icon: <Activity size={18} />,
    section: "03",
  },
  {
    label: "LLM Evaluation",
    href: "/llm",
    icon: <Brain size={18} />,
    section: "04",
  },
  {
    label: "Alerts",
    href: "/alerts",
    icon: <Bell size={18} />,
    section: "05",
  },
  {
    label: "Reports",
    href: "/reports",
    icon: <FileText size={18} />,
    section: "06",
  },
  {
    label: "Datasets",
    href: "/datasets",
    icon: <Database size={18} />,
    section: "07",
  },
  {
    label: "Settings",
    href: "/settings",
    icon: <Settings size={18} />,
    section: "08",
  },
];

// ── Sidebar Component ────────────────────────────────────────────────────────

function Sidebar({
  collapsed,
  onToggle,
  currentPath,
  mobileOpen,
  onMobileClose,
}: {
  collapsed: boolean;
  onToggle: () => void;
  currentPath: string;
  mobileOpen: boolean;
  onMobileClose: () => void;
}) {
  return (
    <>
      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
          onClick={onMobileClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={clsx(
          "fixed top-0 left-0 z-50 h-full bg-brutal-surface border-r border-brutal-border",
          "flex flex-col transition-all duration-200 ease-out",
          // Desktop sizing
          "lg:relative lg:translate-x-0",
          collapsed ? "lg:w-16" : "lg:w-64",
          // Mobile: slide in/out
          mobileOpen ? "translate-x-0 w-64" : "-translate-x-full w-64",
        )}
      >
        {/* Logo / Brand */}
        <div className="flex items-center justify-between h-14 px-4 border-b border-brutal-border">
          {!collapsed && (
            <div className="flex items-center gap-2 overflow-hidden">
              <Terminal size={20} className="text-accent-green shrink-0" />
              <span className="font-mono text-sm text-brutal-heading font-semibold truncate">
                evidently<span className="text-accent-green">_ext</span>
              </span>
            </div>
          )}
          {collapsed && (
            <Terminal size={20} className="text-accent-green mx-auto" />
          )}

          {/* Collapse toggle -- desktop only */}
          <button
            onClick={onToggle}
            className="hidden lg:flex items-center justify-center w-6 h-6 text-brutal-muted hover:text-brutal-heading transition-colors"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
          </button>

          {/* Close button -- mobile only */}
          <button
            onClick={onMobileClose}
            className="lg:hidden flex items-center justify-center w-6 h-6 text-brutal-muted hover:text-brutal-heading"
            aria-label="Close sidebar"
          >
            <X size={16} />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto py-4 px-2">
          <ul className="space-y-1">
            {navItems.map((item) => {
              const isActive = currentPath === item.href;
              return (
                <li key={item.href}>
                  <a
                    href={item.href}
                    className={clsx(
                      "flex items-center gap-3 px-3 py-2.5 rounded-brutal text-sm transition-all duration-150",
                      isActive
                        ? "bg-brutal-card text-accent-green border-l-2 border-accent-green"
                        : "text-brutal-text hover:bg-brutal-card hover:text-brutal-heading",
                      collapsed && "justify-center px-0",
                    )}
                    title={collapsed ? item.label : undefined}
                  >
                    <span className="shrink-0">{item.icon}</span>
                    {!collapsed && (
                      <>
                        <span className="flex-1 truncate">{item.label}</span>
                        <span className="font-mono text-2xs text-brutal-muted">
                          {item.section}
                        </span>
                        {item.badge !== undefined && item.badge > 0 && (
                          <span className="flex items-center justify-center min-w-[18px] h-[18px] px-1 font-mono text-2xs bg-accent-red/20 text-accent-red rounded-full">
                            {item.badge}
                          </span>
                        )}
                      </>
                    )}
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Footer */}
        {!collapsed && (
          <div className="px-4 py-3 border-t border-brutal-border">
            <p className="font-mono text-2xs text-brutal-muted">
              Evidently Extended v1.0.0
            </p>
            <p className="font-mono text-2xs text-brutal-muted mt-0.5">
              ML &amp; LLM Monitoring
            </p>
          </div>
        )}
      </aside>
    </>
  );
}

// ── Navbar Component ─────────────────────────────────────────────────────────

function Navbar({
  onMobileMenuToggle,
}: {
  onMobileMenuToggle: () => void;
}) {
  const [searchFocused, setSearchFocused] = useState(false);

  return (
    <header className="sticky top-0 z-30 h-14 bg-brutal-surface/80 backdrop-blur-md border-b border-brutal-border">
      <div className="flex items-center justify-between h-full px-4 lg:px-6">
        {/* Left: mobile menu + breadcrumb */}
        <div className="flex items-center gap-3">
          <button
            onClick={onMobileMenuToggle}
            className="lg:hidden flex items-center justify-center w-8 h-8 text-brutal-muted hover:text-brutal-heading"
            aria-label="Open menu"
          >
            <Menu size={18} />
          </button>

          <div className="hidden sm:flex items-center gap-2 font-mono text-sm">
            <span className="text-accent-green">~</span>
            <span className="text-brutal-muted">/</span>
            <span className="text-brutal-heading">dashboard</span>
            <span className="text-brutal-muted">$</span>
            <span className="text-brutal-text">monitor</span>
            <span className="text-accent-green">--live</span>
            <span className="terminal-cursor" />
          </div>
        </div>

        {/* Center: search */}
        <div className="hidden md:flex items-center flex-1 max-w-md mx-8">
          <div
            className={clsx(
              "flex items-center w-full gap-2 px-3 py-1.5 rounded-brutal border transition-colors",
              searchFocused
                ? "border-accent-green bg-brutal-card"
                : "border-brutal-border bg-brutal-bg",
            )}
          >
            <Search size={14} className="text-brutal-muted shrink-0" />
            <input
              type="text"
              placeholder="Search projects, metrics, alerts..."
              className="flex-1 bg-transparent font-mono text-sm text-brutal-text placeholder:text-brutal-muted outline-none"
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setSearchFocused(false)}
            />
            <kbd className="hidden lg:inline-flex items-center px-1.5 py-0.5 font-mono text-2xs text-brutal-muted border border-brutal-border rounded">
              /
            </kbd>
          </div>
        </div>

        {/* Right: status + user */}
        <div className="flex items-center gap-4">
          {/* Connection status */}
          <div className="flex items-center gap-1.5">
            <Wifi size={14} className="text-accent-green" />
            <span className="hidden sm:inline font-mono text-2xs text-accent-green">
              LIVE
            </span>
          </div>

          {/* Alerts bell */}
          <button
            className="relative flex items-center justify-center w-8 h-8 text-brutal-muted hover:text-brutal-heading transition-colors"
            aria-label="Notifications"
          >
            <Bell size={16} />
            <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 bg-accent-red rounded-full border-2 border-brutal-surface" />
          </button>

          {/* User avatar */}
          <button
            className="flex items-center gap-2 text-brutal-muted hover:text-brutal-heading transition-colors"
            aria-label="User menu"
          >
            <div className="flex items-center justify-center w-7 h-7 rounded-full bg-brutal-card border border-brutal-border">
              <User size={14} />
            </div>
          </button>
        </div>
      </div>
    </header>
  );
}

// ── Root Layout ──────────────────────────────────────────────────────────────

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const queryClient = getQueryClient();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // In a real app this would come from usePathname()
  const currentPath = typeof window !== "undefined" ? window.location.pathname : "/";

  const toggleSidebar = useCallback(() => {
    setSidebarCollapsed((prev) => !prev);
  }, []);

  const toggleMobileMenu = useCallback(() => {
    setMobileMenuOpen((prev) => !prev);
  }, []);

  const closeMobileMenu = useCallback(() => {
    setMobileMenuOpen(false);
  }, []);

  return (
    <html lang="en" className="dark">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta
          name="description"
          content="Evidently Extended - ML & LLM Monitoring Platform. Real-time drift detection, LLM evaluation, and model performance monitoring."
        />
        <title>Evidently Extended - ML &amp; LLM Monitoring Platform</title>
        <link rel="icon" href="/favicon.ico" />
      </head>
      <body className="bg-brutal-bg text-brutal-text antialiased">
        <QueryClientProvider client={queryClient}>
          <div className="flex h-screen overflow-hidden">
            {/* Sidebar */}
            <Sidebar
              collapsed={sidebarCollapsed}
              onToggle={toggleSidebar}
              currentPath={currentPath}
              mobileOpen={mobileMenuOpen}
              onMobileClose={closeMobileMenu}
            />

            {/* Main content area */}
            <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
              {/* Top navbar */}
              <Navbar onMobileMenuToggle={toggleMobileMenu} />

              {/* Page content */}
              <main className="flex-1 overflow-y-auto bg-brutal-bg">
                <div className="max-w-8xl mx-auto px-4 lg:px-8 py-6 lg:py-8">
                  {children}
                </div>
              </main>
            </div>
          </div>
        </QueryClientProvider>
      </body>
    </html>
  );
}
