"use client";

import { useEffect, useRef, useState } from "react";
import {
  BookMarked,
  Check,
  Home,
  Lock,
  LogOut,
  Monitor,
  Moon,
  Settings,
  Star,
  Sun,
  Trash2,
} from "lucide-react";
import type { NavView, ThemeMode } from "./models";
import { PORTAL_MESSAGES } from "@/libs/messages/portal";

type IconRailProps = {
  navView: NavView;
  username: string;
  email: string;
  theme: ThemeMode;
  onThemeChange: (theme: ThemeMode) => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
  onSelectView: (view: NavView) => void;
  onOpenSettings: () => void;
  onLogout: () => void;
};

const THEME_OPTIONS: { value: ThemeMode; icon: typeof Monitor }[] = [
  { value: "system", icon: Monitor },
  { value: "dark", icon: Moon },
  { value: "light", icon: Sun },
];

export function IconRail({
  navView,
  username,
  email,
  theme,
  onThemeChange,
  isMobileOpen,
  onCloseMobile,
  onSelectView,
  onOpenSettings,
  onLogout,
}: IconRailProps) {
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement | null>(null);
  const themeMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!profileMenuOpen && !themeMenuOpen) return;

    function handleMouseDown(e: MouseEvent) {
      if (
        profileMenuOpen &&
        profileMenuRef.current &&
        !profileMenuRef.current.contains(e.target as Node)
      ) {
        setProfileMenuOpen(false);
      }
      if (
        themeMenuOpen &&
        themeMenuRef.current &&
        !themeMenuRef.current.contains(e.target as Node)
      ) {
        setThemeMenuOpen(false);
      }
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setProfileMenuOpen(false);
        setThemeMenuOpen(false);
      }
    }

    document.addEventListener("mousedown", handleMouseDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [profileMenuOpen, themeMenuOpen]);

  const ActiveThemeIcon =
    theme === "light" ? Sun : theme === "dark" ? Moon : Monitor;

  function getThemeLabel(mode: ThemeMode) {
    return PORTAL_MESSAGES.notes.nav.theme[mode];
  }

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
        className={`fixed inset-y-0 left-0 z-50 flex w-68 max-w-[82vw] shrink-0 flex-col justify-between rounded-r-3xl border-r border-white/10 bg-rail px-3 py-3.5 shadow-2xl shadow-black/40 transition-transform duration-300 ease-in-out md:relative md:inset-auto md:z-40 md:w-14 md:max-w-none md:items-center md:rounded-none md:px-0 md:py-3 md:shadow-none md:translate-x-0 md:transition-none ${
          isMobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex flex-col gap-1.5 md:items-center">
          <div
            title={PORTAL_MESSAGES.brand.name}
            className="mb-2 flex h-10 items-center gap-3 rounded-2xl px-2.5 text-accent md:mb-1.5 md:h-9 md:w-9 md:justify-center md:rounded-xl md:bg-accent/15 md:px-0"
          >
            <Lock className="h-4 w-4 shrink-0" strokeWidth={2.2} />
            <span className="text-sm font-semibold tracking-tight text-white md:hidden">
              {PORTAL_MESSAGES.brand.name}
            </span>
          </div>

          <button
            type="button"
            title={PORTAL_MESSAGES.notes.nav.allNotes}
            onClick={() => handleNavClick("all")}
            className={`flex h-11 w-full items-center gap-3 rounded-full px-3.5 text-sm font-medium transition md:h-10 md:w-10 md:justify-center md:rounded-2xl md:px-0 cursor-pointer ${
              navView === "all"
                ? "bg-accent/20 text-accent"
                : "text-subtle hover:bg-white/6 hover:text-white"
            }`}
          >
            <Home className="h-4.5 w-4.5 shrink-0" strokeWidth={1.85} />
            <span className="md:hidden">{PORTAL_MESSAGES.notes.nav.allNotes}</span>
          </button>

          <button
            type="button"
            title={PORTAL_MESSAGES.notes.nav.notebooks}
            onClick={() => handleNavClick("notebooks")}
            className={`flex h-11 w-full items-center gap-3 rounded-full px-3.5 text-sm font-medium transition md:h-10 md:w-10 md:justify-center md:rounded-2xl md:px-0 cursor-pointer ${
              navView === "notebooks"
                ? "bg-accent/20 text-accent"
                : "text-subtle hover:bg-white/6 hover:text-white"
            }`}
          >
            <BookMarked className="h-4.5 w-4.5 shrink-0" strokeWidth={1.85} />
            <span className="md:hidden">{PORTAL_MESSAGES.notes.nav.notebooks}</span>
          </button>

          <button
            type="button"
            title={PORTAL_MESSAGES.notes.nav.favorites}
            onClick={() => handleNavClick("favorites")}
            className={`flex h-11 w-full items-center gap-3 rounded-full px-3.5 text-sm font-medium transition md:h-10 md:w-10 md:justify-center md:rounded-2xl md:px-0 cursor-pointer ${
              navView === "favorites"
                ? "bg-accent/20 text-accent"
                : "text-subtle hover:bg-white/6 hover:text-white"
            }`}
          >
            <Star className="h-4.5 w-4.5 shrink-0" strokeWidth={1.85} />
            <span className="md:hidden">{PORTAL_MESSAGES.notes.nav.favorites}</span>
          </button>

          <button
            type="button"
            title={PORTAL_MESSAGES.notes.nav.bin}
            aria-label={PORTAL_MESSAGES.notes.nav.bin}
            onClick={() => handleNavClick("bin")}
            className={`flex h-11 w-full items-center gap-3 rounded-full px-3.5 text-sm font-medium transition md:h-10 md:w-10 md:justify-center md:rounded-2xl md:px-0 cursor-pointer ${
              navView === "bin"
                ? "bg-accent/20 text-accent"
                : "text-subtle hover:bg-white/6 hover:text-white"
            }`}
          >
            <Trash2 className="h-4.5 w-4.5 shrink-0" strokeWidth={1.85} />
            <span className="md:hidden">{PORTAL_MESSAGES.notes.nav.bin}</span>
          </button>
        </div>

        <div className="flex flex-col gap-2 md:items-center">
          {/* Theme selector: inline segmented pill on mobile drawer, popover on desktop rail */}
          <div className="rounded-2xl bg-surface-deep p-1 md:hidden">
            <div className="grid grid-cols-3 gap-1">
              {THEME_OPTIONS.map(({ value, icon: Icon }) => {
                const isActive = theme === value;
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => onThemeChange(value)}
                    className={`flex items-center justify-center gap-1.5 rounded-xl px-2 py-1.5 text-[11px] font-medium transition cursor-pointer ${
                      isActive
                        ? "bg-card text-accent shadow-sm"
                        : "text-subtle hover:text-foreground"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{getThemeLabel(value)}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div ref={themeMenuRef} className="relative hidden md:block">
            <button
              type="button"
              onClick={() => {
                setProfileMenuOpen(false);
                setThemeMenuOpen((prev) => !prev);
              }}
              title={`${PORTAL_MESSAGES.notes.nav.theme.label}: ${getThemeLabel(theme)}`}
              aria-label={PORTAL_MESSAGES.notes.nav.theme.label}
              aria-expanded={themeMenuOpen}
              className={`flex h-10 w-10 items-center justify-center rounded-2xl transition cursor-pointer ${
                themeMenuOpen
                  ? "bg-accent/20 text-accent"
                  : "text-subtle hover:bg-hover-active hover:text-foreground"
              }`}
            >
              <ActiveThemeIcon className="h-4.5 w-4.5" strokeWidth={1.85} />
            </button>

            {themeMenuOpen && (
              <div
                role="menu"
                className="absolute bottom-0 left-13 z-[60] w-44 rounded-2xl border border-border bg-surface-elevated p-1.5 text-text-soft shadow-2xl shadow-black/40"
              >
                <p className="px-2.5 pb-1 pt-1 text-[10px] font-semibold uppercase tracking-wider text-faint">
                  {PORTAL_MESSAGES.notes.nav.theme.label}
                </p>
                <div className="space-y-0.5">
                  {THEME_OPTIONS.map(({ value, icon: Icon }) => {
                    const isActive = theme === value;
                    return (
                      <button
                        key={value}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          onThemeChange(value);
                          setThemeMenuOpen(false);
                        }}
                        className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-xs font-medium transition cursor-pointer ${
                          isActive
                            ? "bg-accent/15 text-accent"
                            : "text-text-soft hover:bg-hover-active hover:text-foreground"
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <Icon className="h-3.5 w-3.5" />
                          <span>{getThemeLabel(value)}</span>
                        </span>
                        {isActive && <Check className="h-3.5 w-3.5" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div ref={profileMenuRef} className="relative flex items-center gap-2.5 rounded-2xl bg-surface-deep/60 px-2.5 py-2 md:bg-transparent md:p-0">
            <button
              type="button"
              onClick={() => setProfileMenuOpen((prev) => !prev)}
              title={username}
              aria-label="Open profile menu"
              aria-expanded={profileMenuOpen}
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-xs font-semibold uppercase text-white transition cursor-pointer ${
                profileMenuOpen
                  ? "border-accent bg-accent/25 text-accent"
                  : "border-white/15 bg-card hover:border-accent/60 hover:bg-hover-active"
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
                className="fixed bottom-18 left-3 z-[60] w-68 rounded-3xl border border-white/10 bg-surface-elevated p-2.5 text-text-soft shadow-2xl shadow-black/50 md:absolute md:bottom-0 md:left-13"
              >
                <div className="flex items-center gap-3 rounded-2xl border border-border-muted bg-bg px-3.5 py-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-accent/40 bg-accent/15 text-sm font-semibold uppercase text-accent">
                    {username.charAt(0)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-white">
                      {username}
                    </p>
                    <p className="truncate text-[11px] text-faint">{email}</p>
                  </div>
                </div>

                <div className="mt-2">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      onCloseMobile();
                      onOpenSettings();
                    }}
                    className="flex w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-xs font-medium text-text-soft transition hover:bg-hover-active/70 hover:text-white cursor-pointer"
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
            className="flex h-11 w-full items-center gap-3 rounded-full px-3.5 text-sm font-medium text-subtle transition hover:bg-red-500/15 hover:text-red-300 md:h-10 md:w-10 md:justify-center md:rounded-2xl md:px-0 cursor-pointer"
          >
            <LogOut className="h-[18px] w-[18px] shrink-0" strokeWidth={1.85} />
            <span className="md:hidden">{PORTAL_MESSAGES.notes.nav.logout}</span>
          </button>
        </div>
      </nav>
    </>
  );
}
