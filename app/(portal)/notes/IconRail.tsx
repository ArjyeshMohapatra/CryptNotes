"use client";

import { BookMarked, Home, Lock, LogOut, Star } from "lucide-react";
import type { NavView } from "./models";
import { PORTAL_MESSAGES } from "@/libs/messages/portal";

type IconRailProps = {
  navView: NavView;
  username: string;
  onSelectView: (view: NavView) => void;
  onLogout: () => void;
};

export function IconRail({ navView, username, onSelectView, onLogout }: IconRailProps) {
  return (
    <nav
      aria-label="Workspace navigation"
      className="flex w-12 shrink-0 flex-col items-center justify-between border-r border-white/10 bg-[#2c2f3e] py-2.5"
    >
      <div className="flex flex-col items-center gap-1">
        <div
          title={PORTAL_MESSAGES.brand.name}
          className="mb-2 flex h-8 w-8 items-center justify-center rounded-md text-[#a5b0e3]"
        >
          <Lock className="h-4 w-4" strokeWidth={2} />
        </div>

        <button
          type="button"
          title={PORTAL_MESSAGES.notes.nav.allNotes}
          onClick={() => onSelectView("all")}
          className={`flex h-9 w-9 items-center justify-center rounded-md transition cursor-pointer ${
            navView === "all" ? "bg-[#44485d] text-white" : "text-[#9ca3bc] hover:bg-white/5 hover:text-white" }`}>
          <Home className="h-4.5 w-4.5" strokeWidth={1.75} />
        </button>

        <button
          type="button"
          title={PORTAL_MESSAGES.notes.nav.notebooks}
          onClick={() => onSelectView("notebooks")}
          className={`flex h-9 w-9 items-center justify-center rounded-md transition cursor-pointer ${
            navView === "notebooks" ? "bg-[#44485d] text-white" : "text-[#9ca3bc] hover:bg-white/5 hover:text-white" }`}>
          <BookMarked className="h-4.5 w-4.5" strokeWidth={1.75} />
        </button>

        <button
          type="button"
          title={PORTAL_MESSAGES.notes.nav.favorites}
          onClick={() => onSelectView("favorites")}
          className={`flex h-9 w-9 items-center justify-center rounded-md transition cursor-pointer ${
            navView === "favorites" ? "bg-[#44485d] text-white" : "text-[#9ca3bc] hover:bg-white/5 hover:text-white" }`}>
          <Star className="h-4.5 w-4.5" strokeWidth={1.75} />
        </button>
      </div>

      <div className="flex flex-col items-center gap-2">
        <div className="group relative">
          <button
            type="button"
            title={username}
            aria-label={username}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-[#44485d] text-xs font-semibold uppercase text-white transition hover:border-[#a5b0e3] hover:bg-[#4f546c] cursor-default"
          >
            {username.charAt(0)}
          </button>
          <span
            role="tooltip"
            className="pointer-events-none invisible absolute left-11 top-1/2 z-50 -translate-y-1/2 whitespace-nowrap rounded-md border border-white/10 bg-[#1f2230] px-2.5 py-1 text-xs font-medium text-white opacity-0 shadow-lg transition group-hover:visible group-hover:opacity-100"
          >
            {username}
          </span>
        </div>

        <button
          type="button"
          title={PORTAL_MESSAGES.notes.nav.logout}
          aria-label={PORTAL_MESSAGES.notes.nav.logout}
          onClick={onLogout}
          className="flex h-9 w-9 items-center justify-center rounded-md text-[#9ca3bc] transition hover:bg-red-500/15 hover:text-red-300 cursor-pointer"
        >
          <LogOut className="h-[18px] w-[18px]" strokeWidth={1.75} />
        </button>
      </div>
    </nav>
  );
}
