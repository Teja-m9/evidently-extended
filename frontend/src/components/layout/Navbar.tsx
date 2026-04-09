"use client";

import { useState, useRef, useEffect } from "react";
import {
  Bell,
  ChevronDown,
  Wifi,
  WifiOff,
  Settings,
  LogOut,
  User,
} from "lucide-react";

interface NavbarProps {
  breadcrumb?: string[];
  isConnected?: boolean;
  notificationCount?: number;
  userName?: string;
  userAvatar?: string;
  onNotificationClick?: () => void;
  onSettingsClick?: () => void;
  onLogout?: () => void;
}

export default function Navbar({
  breadcrumb = ["dashboard"],
  isConnected = true,
  notificationCount = 0,
  userName = "operator",
  userAvatar,
  onNotificationClick,
  onSettingsClick,
  onLogout,
}: NavbarProps) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const breadcrumbPath = breadcrumb
    .map((segment) => segment.toLowerCase().replace(/\s+/g, "-"))
    .join("/");

  return (
    <nav className="sticky top-0 z-50 flex h-14 items-center justify-between border-b border-neutral-800 bg-[#0a0a0a]/95 px-6 backdrop-blur-sm">
      {/* Terminal-style breadcrumb */}
      <div className="flex items-center gap-2 font-mono text-sm">
        <span className="text-green-400">~</span>
        <span className="text-neutral-500">/</span>
        {breadcrumb.map((segment, i) => (
          <span key={i} className="flex items-center gap-2">
            {i > 0 && <span className="text-neutral-500">/</span>}
            <span
              className={
                i === breadcrumb.length - 1
                  ? "text-[#e5e5e5]"
                  : "text-neutral-500 hover:text-neutral-300 cursor-pointer transition-colors"
              }
            >
              {segment}
            </span>
          </span>
        ))}
        <span className="ml-1 inline-block h-4 w-[2px] animate-pulse bg-green-400" />
      </div>

      {/* Right side controls */}
      <div className="flex items-center gap-4">
        {/* Connection status */}
        <div className="flex items-center gap-2 font-mono text-xs">
          {isConnected ? (
            <>
              <Wifi className="h-3.5 w-3.5 text-green-400" />
              <span className="hidden text-green-400 sm:inline">ws:connected</span>
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-green-400" />
              </span>
            </>
          ) : (
            <>
              <WifiOff className="h-3.5 w-3.5 text-red-400" />
              <span className="hidden text-red-400 sm:inline">ws:disconnected</span>
              <span className="relative flex h-2 w-2">
                <span className="relative inline-flex h-2 w-2 rounded-full bg-red-400" />
              </span>
            </>
          )}
        </div>

        {/* Divider */}
        <div className="h-6 w-px bg-neutral-800" />

        {/* Notification bell */}
        <button
          onClick={onNotificationClick}
          className="relative p-1.5 text-neutral-400 transition-colors hover:text-[#e5e5e5]"
          aria-label="Notifications"
        >
          <Bell className="h-4 w-4" />
          {notificationCount > 0 && (
            <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-500 px-1 font-mono text-[10px] font-bold text-white">
              {notificationCount > 99 ? "99+" : notificationCount}
            </span>
          )}
        </button>

        {/* Divider */}
        <div className="h-6 w-px bg-neutral-800" />

        {/* User avatar dropdown */}
        <div ref={dropdownRef} className="relative">
          <button
            onClick={() => setDropdownOpen(!dropdownOpen)}
            className="flex items-center gap-2 p-1 text-neutral-400 transition-colors hover:text-[#e5e5e5]"
          >
            {userAvatar ? (
              <img
                src={userAvatar}
                alt={userName}
                className="h-7 w-7 rounded border border-neutral-700 object-cover"
              />
            ) : (
              <div className="flex h-7 w-7 items-center justify-center rounded border border-neutral-700 bg-neutral-800 font-mono text-xs text-green-400">
                {userName.charAt(0).toUpperCase()}
              </div>
            )}
            <span className="hidden font-mono text-xs sm:inline">
              {userName}
            </span>
            <ChevronDown
              className={`h-3 w-3 transition-transform ${
                dropdownOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          {dropdownOpen && (
            <div className="absolute right-0 top-full mt-2 w-48 border border-neutral-800 bg-neutral-900 shadow-lg shadow-black/50">
              <div className="border-b border-neutral-800 px-4 py-3">
                <p className="font-mono text-xs text-green-400">
                  logged_in_as
                </p>
                <p className="mt-0.5 font-mono text-sm text-[#e5e5e5]">
                  {userName}
                </p>
              </div>
              <div className="py-1">
                <button
                  onClick={() => {
                    onSettingsClick?.();
                    setDropdownOpen(false);
                  }}
                  className="flex w-full items-center gap-3 px-4 py-2 font-mono text-xs text-neutral-400 transition-colors hover:bg-neutral-800 hover:text-[#e5e5e5]"
                >
                  <Settings className="h-3.5 w-3.5" />
                  settings
                </button>
                <button
                  onClick={() => {
                    onLogout?.();
                    setDropdownOpen(false);
                  }}
                  className="flex w-full items-center gap-3 px-4 py-2 font-mono text-xs text-red-400 transition-colors hover:bg-neutral-800 hover:text-red-300"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  logout
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </nav>
  );
}
