"use client";

import {
  BookMarked,
  Home,
  Lock,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Star,
  Trash2,
} from "lucide-react";
import type { NavView } from "./models";
import { PORTAL_MESSAGES } from "@/libs/messages/portal";

type IconRailProps = {
  navView: NavView;
  username: string;
  isSidebarCollapsed: boolean;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
  onToggleSidebar: () => void;
  onSelectView: (view: NavView) => void;
  onLogout: () => void;
};

export function IconRail({
  navView,
  username,
  isSidebarCollapsed,
  isMobileOpen,
  onCloseMobile,
  onToggleSidebar,
  onSelectView,
  onLogout,
}: IconRailProps) {
  const toggleLabel = isSidebarCollapsed
    ? PORTAL_MESSAGES.notes.nav.expandSidebar
    : PORTAL_MESSAGES.notes.nav.collapseSidebar;

  function handleNavClick(view: NavView) {
    onSelectView(view);
    onCloseMobile();
  }

  return (
    <>
      {/* Mobile backdrop leaving clickable space on the right to collapse */}
      <div
        aria-hidden="true"
        onClick={onCloseMobile}
        className={`fixed inset-0 z-40 bg-black/50 transition-opacity duration-300 md:hidden ${
          isMobileOpen
            ? "opacity-100 pointer-events-auto"
            : "opacity-0 pointer-events-none"
        }`}
      />

      <nav
        aria-label="Workspace navigation"
        className={`fixed inset-y-0 left-0 z-50 flex w-64 max-w-[80vw] shrink-0 flex-col justify-between border-r border-white/10 bg-rail px-3 py-3 transition-transform duration-300 ease-in-out md:static md:inset-auto md:z-auto md:w-12 md:max-w-none md:items-center md:px-0 md:py-2.5 md:translate-x-0 md:transition-none ${
          isMobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex flex-col gap-1 md:items-center">
          <div
            title={PORTAL_MESSAGES.brand.name}
            className="mb-2 flex h-9 items-center gap-2.5 rounded-md px-2 text-accent md:mb-1 md:h-8 md:w-8 md:justify-center md:px-0"
          >
            <Lock className="h-4 w-4 shrink-0" strokeWidth={2} />
            <span className="text-sm font-semibold tracking-tight text-white md:hidden">
              {PORTAL_MESSAGES.brand.name}
            </span>
          </div>

          <button
            type="button"
            title={toggleLabel}
            aria-label={toggleLabel}
            aria-expanded={!isSidebarCollapsed}
            onClick={onToggleSidebar}
            className="hidden h-9 w-9 items-center justify-center rounded-md text-subtle transition hover:bg-white/5 hover:text-white md:flex cursor-pointer"
          >
            {isSidebarCollapsed ? (
              <PanelLeftOpen className="h-4.5 w-4.5" strokeWidth={1.75} />
            ) : (
              <PanelLeftClose className="h-4.5 w-4.5" strokeWidth={1.75} />
            )}
          </button>

          <button
            type="button"
            title={PORTAL_MESSAGES.notes.nav.allNotes}
            onClick={() => handleNavClick("all")}
            className={`flex h-10 w-full items-center gap-3 rounded-md px-2.5 text-sm font-medium transition md:h-9 md:w-9 md:justify-center md:px-0 cursor-pointer ${
              navView === "all"
                ? "bg-bg text-white"
                : "text-subtle hover:bg-white/5 hover:text-white"
            }`}
          >
            <Home className="h-4.5 w-4.5 shrink-0" strokeWidth={1.75} />
            <span className="md:hidden">{PORTAL_MESSAGES.notes.nav.allNotes}</span>
          </button>

          <button
            type="button"
            title={PORTAL_MESSAGES.notes.nav.notebooks}
            onClick={() => handleNavClick("notebooks")}
            className={`flex h-10 w-full items-center gap-3 rounded-md px-2.5 text-sm font-medium transition md:h-9 md:w-9 md:justify-center md:px-0 cursor-pointer ${
              navView === "notebooks"
                ? "bg-bg text-white"
                : "text-subtle hover:bg-white/5 hover:text-white"
            }`}
          >
            <BookMarked className="h-4.5 w-4.5 shrink-0" strokeWidth={1.75} />
            <span className="md:hidden">{PORTAL_MESSAGES.notes.nav.notebooks}</span>
          </button>

          <button
            type="button"
            title={PORTAL_MESSAGES.notes.nav.favorites}
            onClick={() => handleNavClick("favorites")}
            className={`flex h-10 w-full items-center gap-3 rounded-md px-2.5 text-sm font-medium transition md:h-9 md:w-9 md:justify-center md:px-0 cursor-pointer ${
              navView === "favorites"
                ? "bg-bg text-white"
                : "text-subtle hover:bg-white/5 hover:text-white"
            }`}
          >
            <Star className="h-4.5 w-4.5 shrink-0" strokeWidth={1.75} />
            <span className="md:hidden">{PORTAL_MESSAGES.notes.nav.favorites}</span>
          </button>

          <button
            type="button"
            title="Bin"
            aria-label="Bin"
            onClick={() => handleNavClick("bin")}
            className={`flex h-10 w-full items-center gap-3 rounded-md px-2.5 text-sm font-medium transition md:h-9 md:w-9 md:justify-center md:px-0 cursor-pointer ${
              navView === "bin"
                ? "bg-bg text-white"
                : "text-subtle hover:bg-white/5 hover:text-white"
            }`}
          >
            <Trash2 className="h-4.5 w-4.5 shrink-0" strokeWidth={1.75} />
            <span className="md:hidden">Bin</span>
          </button>
        </div>

        <div className="flex flex-col gap-2 md:items-center">
          <div className="group relative flex items-center gap-2.5 px-1.5 py-1 md:px-0 md:py-0">
            <button
              type="button"
              title={username}
              aria-label={username}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/15 bg-bg text-xs font-semibold uppercase text-white transition hover:border-accent hover:bg-hover-active cursor-default"
            >
              {username.charAt(0)}
            </button>
            <span className="truncate text-sm font-medium text-text-soft md:hidden">
              {username}
            </span>
            <span
              role="tooltip"
              className="pointer-events-none invisible absolute left-11 top-1/2 z-50 hidden -translate-y-1/2 whitespace-nowrap rounded-md border border-white/10 bg-surface-tooltip px-2.5 py-1 text-xs font-medium text-white opacity-0 shadow-lg transition group-hover:visible group-hover:opacity-100 md:block"
            >
              {username}
            </span>
          </div>

          <button
            type="button"
            title={PORTAL_MESSAGES.notes.nav.logout}
            aria-label={PORTAL_MESSAGES.notes.nav.logout}
            onClick={() => {
              onCloseMobile();
              onLogout();
            }}
            className="flex h-10 w-full items-center gap-3 rounded-md px-2.5 text-sm font-medium text-subtle transition hover:bg-red-500/15 hover:text-red-300 md:h-9 md:w-9 md:justify-center md:px-0 cursor-pointer"
          >
            <LogOut className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} />
            <span className="md:hidden">{PORTAL_MESSAGES.notes.nav.logout}</span>
          </button>
        </div>
      </nav>
    </>
  );
}
