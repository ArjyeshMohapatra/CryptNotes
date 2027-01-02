"use client";

import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { FileText, Lock, Plus, X } from "lucide-react";
import type { DecryptedNote } from "./models";
import { DRAFT_NOTE_ID, formatRelativeTime } from "./utils";

type MobileTabSwitcherProps = {
  open: boolean;
  tabs: DecryptedNote[];
  activeTabId: string | null;
  tabPreviews: Record<string, string>;
  onSelectTab: (note: DecryptedNote) => void;
  onCloseTab: (tabId: string) => void;
  onCloseAll: () => void;
  onCreateNote: () => void;
  onClose: () => void;
};

type SwipeCardProps = {
  tab: DecryptedNote;
  isActive: boolean;
  preview: string;
  onSelect: () => void;
  onClose: () => void;
};

const SWIPE_CLOSE_THRESHOLD = 90;

function TabPreviewCard({
  tab,
  isActive,
  preview,
  onSelect,
  onClose,
}: SwipeCardProps) {
  const [dragX, setDragX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const startXRef = useRef<number | null>(null);
  const didSwipeRef = useRef(false);

  function handlePointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    startXRef.current = e.clientX;
    didSwipeRef.current = false;
    setDragging(true);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  }

  function handlePointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    if (startXRef.current === null) return;
    const dx = e.clientX - startXRef.current;
    if (Math.abs(dx) > 8) {
      didSwipeRef.current = true;
    }
    // Only allow swiping right to close
    setDragX(Math.max(0, dx));
  }

  function handlePointerEnd(e: ReactPointerEvent<HTMLDivElement>) {
    if (startXRef.current === null) return;
    const dx = e.clientX - startXRef.current;
    startXRef.current = null;
    setDragging(false);

    if (dx >= SWIPE_CLOSE_THRESHOLD) {
      setDragX(260);
      setTimeout(onClose, 120);
    } else {
      setDragX(0);
    }
  }

  const opacity = Math.max(0.25, 1 - dragX / 180);

  return (
    <div
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onClick={() => {
        if (!didSwipeRef.current) onSelect();
      }}
      style={{
        transform: `translateX(${dragX}px)`,
        opacity,
      }}
      className={`flex h-38 touch-pan-y select-none flex-col overflow-hidden rounded-2xl border bg-card shadow-lg shadow-black/30 cursor-pointer ${
        dragging ? "transition-none" : "transition-[transform,opacity] duration-200"
      } ${
        isActive ? "border-accent ring-1 ring-accent/40" : "border-white/8"
      }`}
    >
      {/* Card top bar (browser-tab style) */}
      <div className="flex h-9 shrink-0 items-center justify-between gap-1.5 bg-surface-deep px-3">
        <div className="flex min-w-0 items-center gap-2">
          {tab.isLocked ? (
            <Lock className="h-3.5 w-3.5 shrink-0 text-accent" />
          ) : (
            <FileText
              className={`h-3.5 w-3.5 shrink-0 ${
                isActive ? "text-accent" : "text-faint"
              }`}
            />
          )}
          <span className="truncate text-[11px] font-medium text-white">
            {tab.title}
          </span>
        </div>

        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onClose();
          }}
          aria-label={`Close ${tab.title}`}
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-faint hover:bg-white/10 hover:text-white cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Card body preview */}
      <div className="flex min-h-0 flex-1 flex-col justify-between p-2.5">
        {tab.isLocked ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-1 text-center text-faint">
            <Lock className="h-4 w-4 text-accent/70" />
            <span className="text-[11px]">Locked note</span>
          </div>
        ) : (
          <p className="line-clamp-4 text-[11px] leading-relaxed text-muted">
            {preview ||
              (tab.id === DRAFT_NOTE_ID
                ? "Empty draft note..."
                : "Tap to open this note.")}
          </p>
        )}

        <div className="flex items-center justify-between pt-1 text-[10px] text-dim">
          <span>Swipe right to close</span>
          <span>{formatRelativeTime(tab.updatedAt)}</span>
        </div>
      </div>
    </div>
  );
}

export function MobileTabSwitcher({
  open,
  tabs,
  activeTabId,
  tabPreviews,
  onSelectTab,
  onCloseTab,
  onCloseAll,
  onCreateNote,
  onClose,
}: MobileTabSwitcherProps) {
  const [isClosing, setIsClosing] = useState(false);

  if (!open && !isClosing) return null;

  function handleAnimatedClose(afterClose?: () => void) {
    if (isClosing) return;
    setIsClosing(true);
    window.setTimeout(() => {
      setIsClosing(false);
      afterClose?.();
      onClose();
    }, 220);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Open note tabs"
      className={`${
        isClosing ? "cn-sheet-down" : "cn-sheet-up"
      } fixed inset-0 z-50 flex flex-col bg-bg/98 text-foreground backdrop-blur-sm md:hidden`}
    >
      {/* Top bar */}
      <div className="flex h-14 shrink-0 items-center justify-between bg-rail/90 px-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-6 min-w-6 items-center justify-center rounded-lg border border-accent/50 bg-accent/15 px-1.5 text-[11px] font-semibold text-accent">
            {tabs.length}
          </span>
          <h2 className="text-sm font-semibold text-white">
            {tabs.length === 1 ? "1 Open Tab" : `${tabs.length} Open Tabs`}
          </h2>
        </div>

        <div className="flex items-center gap-2">
          {tabs.length > 0 && (
            <button
              type="button"
              onClick={onCloseAll}
              className="rounded-full bg-red-500/15 px-3 py-1.5 text-xs font-medium text-red-300 transition hover:bg-red-500/25 cursor-pointer"
            >
              Close all
            </button>
          )}
          <button
            type="button"
            onClick={() => handleAnimatedClose()}
            aria-label="Close tab switcher"
            className="rounded-full p-2 text-subtle hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* 2-column tab grid */}
      <div className="cryptnotes-scroll-y min-h-0 flex-1 overflow-y-auto p-3">
        {tabs.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-center text-muted">
            <p className="text-sm">No open tabs</p>
            <p className="text-xs text-faint">
              Tap + below to start a new note.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {tabs.map((tab) => (
              <TabPreviewCard
                key={tab.id}
                tab={tab}
                isActive={tab.id === activeTabId}
                preview={tabPreviews[tab.id] ?? ""}
                onSelect={() => handleAnimatedClose(() => onSelectTab(tab))}
                onClose={() => onCloseTab(tab.id)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Bottom bar with New Tab button */}
      <div className="flex h-16 shrink-0 items-center justify-between bg-rail/90 px-4 pb-[env(safe-area-inset-bottom)]">
        <button
          type="button"
          onClick={() => handleAnimatedClose(onCreateNote)}
          className="inline-flex items-center gap-1.5 rounded-full bg-accent px-5 py-2.5 text-xs font-semibold text-btn-ink transition hover:bg-accent-hover cursor-pointer"
        >
          <Plus className="h-4 w-4" strokeWidth={2.2} />
          New note
        </button>

        <button
          type="button"
          onClick={() => handleAnimatedClose()}
          className="rounded-full border border-white/10 bg-surface-deep px-5 py-2.5 text-xs font-medium text-text-soft hover:bg-white/10 hover:text-white cursor-pointer"
        >
          Done
        </button>
      </div>
    </div>
  );
}
