"use client";

import { useEffect, useRef, useState } from "react";
import {
  BookMarked,
  Home,
  Lock,
  LogOut,
  Settings,
  Star,
  Trash2,
} from "lucide-react";
import type { NavView } from "./models";
import { PORTAL_MESSAGES } from "@/libs/messages/portal";

type IconRailProps = {
  navView: NavView;
  username: string;
  email: string;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
  onSelectView: (view: NavView) => void;
  onOpenSettings: () => void;
  onLogout: () => void;
};

export function IconRail({
  navView,
  username,
  email,
  isMobileOpen,
  onCloseMobile,
  onSelectView,
  onOpenSettings,
  onLogout,
}: IconRailProps) {
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!profileMenuOpen) return;

    function handleMouseDown(e: MouseEvent) {
      if (
        profileMenuRef.current &&
        !profileMenuRef.current.contains(e.target as Node)
      ) {
        setProfileMenuOpen(false);
      }
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setProfileMenuOpen(false);
    }

    document.addEventListener("mousedown", handleMouseDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [profileMenuOpen]);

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
        className={`fixed inset-y-0 left-0 z-50 flex w-64 max-w-[80vw] shrink-0 flex-col justify-between border-r border-white/10 bg-rail px-3 py-3 transition-transform duration-300 ease-in-out md:relative md:inset-auto md:z-40 md:w-12 md:max-w-none md:items-center md:px-0 md:py-2.5 md:translate-x-0 md:transition-none ${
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
            title={PORTAL_MESSAGES.notes.nav.bin}
            aria-label={PORTAL_MESSAGES.notes.nav.bin}
            onClick={() => handleNavClick("bin")}
            className={`flex h-10 w-full items-center gap-3 rounded-md px-2.5 text-sm font-medium transition md:h-9 md:w-9 md:justify-center md:px-0 cursor-pointer ${
              navView === "bin"
                ? "bg-bg text-white"
                : "text-subtle hover:bg-white/5 hover:text-white"
            }`}
          >
            <Trash2 className="h-4.5 w-4.5 shrink-0" strokeWidth={1.75} />
            <span className="md:hidden">{PORTAL_MESSAGES.notes.nav.bin}</span>
          </button>
        </div>

        <div className="flex flex-col gap-2 md:items-center">
          <div ref={profileMenuRef} className="relative flex items-center gap-2.5 px-1.5 py-1 md:px-0 md:py-0">
            <button
              type="button"
              onClick={() => setProfileMenuOpen((prev) => !prev)}
              title={username}
              aria-label="Open profile menu"
              aria-expanded={profileMenuOpen}
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs font-semibold uppercase text-white transition cursor-pointer ${
                profileMenuOpen
                  ? "border-accent bg-hover-active"
                  : "border-white/15 bg-bg hover:border-accent hover:bg-hover-active"
              }`}
            >
              {username.charAt(0)}
            </button>
            <button
              type="button"
              onClick={() => setProfileMenuOpen((prev) => !prev)}
              className="truncate text-sm font-medium text-text-soft hover:text-white md:hidden cursor-pointer"
            >
              {username}
            </button>

            {profileMenuOpen && (
              <div
                role="menu"
                className="fixed bottom-16 left-3 z-[60] w-64 rounded-xl border border-white/10 bg-sidebar p-2 text-text-soft shadow-2xl shadow-black/50 md:absolute md:bottom-0 md:left-11"
              >
                <div className="flex items-center gap-3 rounded-lg bg-surface-deep/80 px-3 py-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-accent/40 bg-bg text-sm font-semibold uppercase text-white">
                    {username.charAt(0)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-white">
                      {username}
                    </p>
                    <p className="truncate text-[11px] text-faint">{email}</p>
                  </div>
                </div>

                <div className="mt-1.5 border-t border-white/10 pt-1.5">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      onCloseMobile();
                      onOpenSettings();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-text-soft transition hover:bg-white/10 hover:text-white cursor-pointer"
                  >
                    <Settings className="h-4 w-4 text-accent" />
                    <span>{PORTAL_MESSAGES.notes.nav.settings}</span>
                  </button>
                </div>
              </div>
            )}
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
