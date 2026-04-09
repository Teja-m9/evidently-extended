"use client";

import { useState } from "react";
import {
  LayoutDashboard,
  GitCompareArrows,
  BrainCircuit,
  BellRing,
  FileBarChart,
  FolderKanban,
  ChevronLeft,
  ChevronRight,
  Terminal,
} from "lucide-react";

interface NavItem {
  number: string;
  label: string;
  href: string;
  icon: React.ReactNode;
}

interface SidebarProps {
  activeItem?: string;
  collapsed?: boolean;
  onNavigate?: (href: string) => void;
  onToggleCollapse?: (collapsed: boolean) => void;
}

const navItems: NavItem[] = [
  {
    number: "01",
    label: "Dashboard",
    href: "/dashboard",
    icon: <LayoutDashboard className="h-4 w-4" />,
  },
  {
    number: "02",
    label: "Drift Detection",
    href: "/drift",
    icon: <GitCompareArrows className="h-4 w-4" />,
  },
  {
    number: "03",
    label: "LLM Monitor",
    href: "/llm",
    icon: <BrainCircuit className="h-4 w-4" />,
  },
  {
    number: "04",
    label: "Alerts",
    href: "/alerts",
    icon: <BellRing className="h-4 w-4" />,
  },
  {
    number: "05",
    label: "Reports",
    href: "/reports",
    icon: <FileBarChart className="h-4 w-4" />,
  },
  {
    number: "06",
    label: "Projects",
    href: "/projects",
    icon: <FolderKanban className="h-4 w-4" />,
  },
];

export default function Sidebar({
  activeItem = "/dashboard",
  collapsed: controlledCollapsed,
  onNavigate,
  onToggleCollapse,
}: SidebarProps) {
  const [internalCollapsed, setInternalCollapsed] = useState(false);
  const collapsed = controlledCollapsed ?? internalCollapsed;

  const toggleCollapse = () => {
    const next = !collapsed;
    setInternalCollapsed(next);
    onToggleCollapse?.(next);
  };

  return (
    <aside
      className={`flex h-screen flex-col border-r border-neutral-800 bg-[#0a0a0a] transition-all duration-300 ${
        collapsed ? "w-16" : "w-60"
      }`}
    >
      {/* Logo */}
      <div className="flex h-14 items-center justify-between border-b border-neutral-800 px-4">
        {!collapsed && (
          <span className="font-grotesk text-lg font-bold tracking-tight text-[#e5e5e5]">
            evidently<span className="text-green-400">_</span>
          </span>
        )}
        {collapsed && (
          <span className="font-grotesk text-lg font-bold text-green-400">
            e<span className="text-green-400">_</span>
          </span>
        )}
        <button
          onClick={toggleCollapse}
          className="flex h-6 w-6 items-center justify-center text-neutral-500 transition-colors hover:text-[#e5e5e5]"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <ChevronLeft className="h-4 w-4" />
          )}
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto py-4">
        <ul className="space-y-1 px-2">
          {navItems.map((item) => {
            const isActive = activeItem === item.href;
            return (
              <li key={item.href}>
                <button
                  onClick={() => onNavigate?.(item.href)}
                  className={`group flex w-full items-center gap-3 rounded-none px-3 py-2.5 font-mono text-sm transition-all ${
                    isActive
                      ? "border-l-2 border-green-400 bg-green-400/5 text-green-400"
                      : "border-l-2 border-transparent text-neutral-500 hover:border-neutral-700 hover:bg-neutral-900 hover:text-neutral-300"
                  }`}
                  title={collapsed ? item.label : undefined}
                >
                  <span
                    className={`flex-shrink-0 ${
                      isActive
                        ? "text-green-400"
                        : "text-neutral-600 group-hover:text-neutral-400"
                    }`}
                  >
                    {item.icon}
                  </span>
                  {!collapsed && (
                    <>
                      <span
                        className={`text-[10px] tabular-nums ${
                          isActive ? "text-green-400/60" : "text-neutral-700"
                        }`}
                      >
                        {item.number}
                      </span>
                      <span className="truncate">{item.label}</span>
                    </>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Terminal prompt at bottom */}
      <div className="border-t border-neutral-800 p-3">
        {collapsed ? (
          <div className="flex items-center justify-center">
            <Terminal className="h-4 w-4 text-neutral-600" />
          </div>
        ) : (
          <div className="font-mono text-xs">
            <div className="flex items-center gap-1 text-neutral-600">
              <span className="text-green-400">$</span>
              <span className="text-neutral-500">evidently</span>
              <span className="text-neutral-700">--monitor</span>
            </div>
            <div className="mt-1 flex items-center gap-1">
              <span className="text-green-400">&gt;</span>
              <span className="text-neutral-600">ready</span>
              <span className="inline-block h-3 w-[2px] animate-pulse bg-green-400" />
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
