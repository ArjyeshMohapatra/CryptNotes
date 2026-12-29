"use client";

import {
  type CSSProperties,
  FormEvent,
  type PointerEvent as ReactPointerEvent,
  useState,
} from "react";
import {
  BookMarked,
  Check,
  Loader2,
  Menu,
  Pencil,
  Pin,
  Plus,
  Search,
  Star,
  Trash2,
  X,
} from "lucide-react";
import type { DecryptedNote, DecryptedNotebook, NavView } from "./models";
import { formatRelativeTime } from "./utils";
import { PORTAL_MESSAGES } from "@/libs/messages/portal";

export const DEFAULT_SIDEBAR_WIDTH = 256;
export const MAX_SIDEBAR_WIDTH = 384;

type ListSidebarProps = {
  isCollapsed: boolean;
  hasSelectedNote: boolean;
  creatingNote: boolean;
  onCreateNote: () => void;
  onOpenMobileMenu: () => void;
  width: number;
  onWidthChange: (width: number) => void;
  navView: NavView;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  loadingWorkspace: boolean;
  notebooks: DecryptedNotebook[];
  noteCountByNotebook: Map<string, number>;
  selectedNotebook: DecryptedNotebook | null;
  onSelectNotebook: (id: string | null) => void;
  onCreateNotebook: (name: string, description: string) => Promise<boolean>;
  onRenameNotebook: (id: string, name: string) => Promise<boolean>;
  onTogglePinNotebook: (nb: DecryptedNotebook) => void;
  onDeleteNotebook: (nb: DecryptedNotebook) => void;
  pinnedNotes: DecryptedNote[];
  regularNotes: DecryptedNote[];
  selectedNoteId: string | null;
  onSelectNote: (note: DecryptedNote) => void;
  onRenameNote: (noteId: string, title: string) => Promise<boolean>;
  onPatchNoteFlags: ( note: DecryptedNote, patch: { isPinned?: boolean; isFavorite?: boolean } ) => void;
  onSoftDeleteNote: (note: DecryptedNote) => void;
};

export function ListSidebar({
  isCollapsed,
  hasSelectedNote,
  creatingNote,
  onCreateNote,
  onOpenMobileMenu,
  width,
  onWidthChange,
  navView,
  searchQuery,
  onSearchChange,
  loadingWorkspace,
  notebooks,
  noteCountByNotebook,
  selectedNotebook,
  onSelectNotebook,
  onCreateNotebook,
  onRenameNotebook,
  onTogglePinNotebook,
  onDeleteNotebook,
  pinnedNotes,
  regularNotes,
  selectedNoteId,
  onSelectNote,
  onRenameNote,
  onPatchNoteFlags,
  onSoftDeleteNote,
}: ListSidebarProps) {
  const [showNewNotebook, setShowNewNotebook] = useState(false);
  const [newNotebookName, setNewNotebookName] = useState("");
  const [newNotebookDesc, setNewNotebookDesc] = useState("");
  const [creatingNotebook, setCreatingNotebook] = useState(false);

  const [editingNotebookId, setEditingNotebookId] = useState<string | null>(
    null
  );
  const [editingNotebookName, setEditingNotebookName] = useState("");

  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingNoteTitle, setEditingNoteTitle] = useState("");
  const [isResizing, setIsResizing] = useState(false);

  async function handleNotebookSubmit(e: FormEvent) {
    e.preventDefault();
    if (!newNotebookName.trim()) return;
    setCreatingNotebook(true);
    try {
      const ok = await onCreateNotebook(newNotebookName, newNotebookDesc);
      if (ok) {
        setNewNotebookName("");
        setNewNotebookDesc("");
        setShowNewNotebook(false);
      }
    } finally {
      setCreatingNotebook(false);
    }
  }

  async function handleNotebookRenameSubmit(notebookId: string) {
    if (!editingNotebookName.trim()) {
      setEditingNotebookId(null);
      return;
    }
    const ok = await onRenameNotebook(notebookId, editingNotebookName);
    if (ok) setEditingNotebookId(null);
  }

  async function handleNoteRenameSubmit(noteId: string) {
    if (!editingNoteTitle.trim()) {
      setEditingNoteId(null);
      return;
    }
    const ok = await onRenameNote(noteId, editingNoteTitle);
    if (ok) setEditingNoteId(null);
  }

  function renderNoteRow(note: DecryptedNote) {
    const isSelected = note.id === selectedNoteId;
    const isEditing = editingNoteId === note.id;

    return (
      <li
        key={note.id}
        className={`group flex items-center gap-1.5 px-3 py-2 text-[13px] transition ${
          isSelected ? "bg-hover-active text-white" : "text-text-soft hover:bg-white/4 hover:text-white" }`}>
        {isEditing ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleNoteRenameSubmit(note.id);
            }}
            className="flex flex-1 items-center gap-1"
          >
            <input
              type="text"
              value={editingNoteTitle}
              onChange={(e) => setEditingNoteTitle(e.target.value)}
              autoFocus
              onKeyDown={(e) => {
                if (e.key === "Escape") setEditingNoteId(null);
              }}
              className="min-w-0 flex-1 rounded border border-accent bg-input px-1.5 py-0.5 text-xs text-white outline-none"
            />
            <button
              type="submit"
              aria-label="Save note title"
              className="p-0.5 text-emerald-300 hover:text-emerald-200 cursor-pointer"
            >
              <Check className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setEditingNoteId(null)}
              aria-label="Cancel rename"
              className="p-0.5 text-subtle hover:text-white cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </form>
        ) : (
          <>
            <button
              type="button"
              onClick={() => onSelectNote(note)}
              className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left cursor-pointer"
            >
              <span className="truncate font-normal">{note.title}</span>
              <span className="flex shrink-0 items-center gap-1.5 group-hover:hidden">
                {note.isFavorite && ( <Star className="h-3 w-3 text-accent" /> )}
                <span className="text-[11px] text-faint"> {formatRelativeTime(note.updatedAt)} </span>
              </span>
            </button>

            <div className="hidden shrink-0 items-center gap-0.5 group-hover:flex">
              <button
                type="button"
                onClick={() => onPatchNoteFlags(note, { isPinned: !note.isPinned })}
                title={note.isPinned ? PORTAL_MESSAGES.common.unpin : PORTAL_MESSAGES.common.pin}
                className={`rounded p-1 hover:bg-white/10 cursor-pointer ${
                  note.isPinned ? "text-accent" : "text-subtle hover:text-white" }`}>
                <Pin className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => onPatchNoteFlags(note, { isFavorite: !note.isFavorite })}
                title={note.isFavorite ? PORTAL_MESSAGES.common.unfavorite : PORTAL_MESSAGES.common.favorite}
                className={`rounded p-1 hover:bg-white/10 cursor-pointer ${
                  note.isFavorite ? "text-accent" : "text-subtle hover:text-white" }`}>
                <Star className={`h-3 w-3 ${ note.isFavorite ? "fill-accent" : "" }`}/>
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingNoteId(note.id);
                  setEditingNoteTitle(note.title);
                }}
                title={PORTAL_MESSAGES.common.rename}
                className="rounded p-1 text-subtle hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <Pencil className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => onSoftDeleteNote(note)}
                title={PORTAL_MESSAGES.common.delete}
                className="rounded p-1 text-subtle hover:bg-red-500/20 hover:text-red-300 cursor-pointer"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          </>
        )}
      </li>
    );
  }

  function clampWidth(nextWidth: number) {
    return Math.min(MAX_SIDEBAR_WIDTH, Math.max(DEFAULT_SIDEBAR_WIDTH, nextWidth));
  }

  function handleEdgePointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    if (isCollapsed || e.button !== 0) return;
    e.preventDefault();
    const startX = e.clientX;
    const startWidth = width;
    setIsResizing(true);

    function onPointerMove(moveEvent: PointerEvent) {
      const nextWidth = clampWidth(startWidth + (moveEvent.clientX - startX));
      onWidthChange(nextWidth);
    }

    function cleanup() {
      setIsResizing(false);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", cleanup);
      window.removeEventListener("pointercancel", cleanup);
    }

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", cleanup);
    window.addEventListener("pointercancel", cleanup);
  }

  return (
    <aside
      style={
        {
          "--sidebar-width": isCollapsed ? "0px" : `${width}px`,
          "--inner-width": `${width}px`,
        } as CSSProperties
      }
      className={`relative h-full shrink-0 overflow-hidden bg-sidebar ${
        hasSelectedNote ? "hidden md:block" : "block"
      } w-full md:w-[var(--sidebar-width)] ${
        isResizing
          ? "transition-none select-none"
          : "md:transition-[width,border-color] md:duration-300 md:ease-in-out"
      } ${
        isCollapsed
          ? "md:border-r-0 md:border-transparent"
          : "md:border-r md:border-white/10"
      }`}
    >
      <div className="flex h-full w-full shrink-0 flex-col md:w-[var(--inner-width)]">
      {/* Search header: bottom on mobile for one-hand reach, top on desktop */}
      <div className="order-2 flex h-12 shrink-0 items-center border-t border-white/10 px-3 md:order-1 md:h-11 md:border-t-0 md:border-b md:px-2.5">
        <div className="flex w-full items-center gap-2 rounded-md border border-white/10 bg-surface-deep px-2.5 py-1.5">
          <Search className="h-3.5 w-3.5 shrink-0 text-faint" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={
              navView === "notebooks" && !selectedNotebook
                ? PORTAL_MESSAGES.notes.search.notebooks
                : PORTAL_MESSAGES.notes.search.notes
            }
            className="min-w-0 flex-1 bg-transparent text-xs text-white placeholder:text-faint outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              className="text-faint hover:text-white cursor-pointer"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      {/* List content */}
      <div className="order-1 min-h-0 flex-1 overflow-y-auto pb-32 md:order-2 md:pb-0">
        {loadingWorkspace ? (
          <div className="flex items-center gap-2 px-3 py-4 text-xs text-subtle">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            {PORTAL_MESSAGES.common.decrypting}
          </div>
        ) : navView === "notebooks" && !selectedNotebook ? (
          <div>
            <div className="flex items-center justify-between px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-accent">
              <span>{PORTAL_MESSAGES.notes.sections.notebooks}</span>
              <button
                type="button"
                onClick={() => setShowNewNotebook((prev) => !prev)}
                title="New notebook"
                className="rounded p-0.5 text-muted hover:bg-white/10 hover:text-white cursor-pointer"
              >
                {showNewNotebook ? (
                  <X className="h-3.5 w-3.5" />
                ) : (
                  <Plus className="h-3.5 w-3.5" />
                )}
              </button>
            </div>

            {showNewNotebook && (
              <form
                onSubmit={handleNotebookSubmit}
                className="mx-2.5 mb-2 space-y-2 rounded-md border border-white/10 bg-surface-deep p-2.5"
              >
                <input
                  type="text"
                  value={newNotebookName}
                  onChange={(e) => setNewNotebookName(e.target.value)}
                  placeholder="Notebook name"
                  required
                  autoFocus
                  className="w-full rounded border border-white/10 bg-surface-sunken px-2 py-1 text-xs text-white placeholder:text-dim outline-none focus:border-accent"
                />
                <input
                  type="text"
                  value={newNotebookDesc}
                  onChange={(e) => setNewNotebookDesc(e.target.value)}
                  placeholder="Description (optional)"
                  className="w-full rounded border border-white/10 bg-surface-sunken px-2 py-1 text-xs text-white placeholder:text-dim outline-none focus:border-accent"
                />
                <button
                  type="submit"
                  disabled={creatingNotebook}
                  className="w-full rounded bg-accent py-1 text-xs font-medium text-btn-ink transition hover:bg-accent-hover disabled:opacity-60 cursor-pointer"
                >
                  {creatingNotebook
                    ? PORTAL_MESSAGES.common.creating
                    : PORTAL_MESSAGES.common.create}
                </button>
              </form>
            )}

            {notebooks.length === 0 ? (
              <p className="px-3 py-4 text-xs text-faint">
                {PORTAL_MESSAGES.notes.empty.noNotebooks}
              </p>
            ) : (
              <ul>
                {notebooks.map((nb) => {
                  const isEditing = editingNotebookId === nb.id;
                  const count = noteCountByNotebook.get(nb.id) ?? 0;

                  return (
                    <li
                      key={nb.id}
                      className="group flex items-center gap-1.5 px-3 py-2 text-[13px] text-text-soft hover:bg-white/4 hover:text-white"
                    >
                      {isEditing ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            handleNotebookRenameSubmit(nb.id);
                          }}
                          className="flex flex-1 items-center gap-1"
                        >
                          <input
                            type="text"
                            value={editingNotebookName}
                            onChange={(e) =>
                              setEditingNotebookName(e.target.value)
                            }
                            autoFocus
                            onKeyDown={(e) => {
                              if (e.key === "Escape")
                                setEditingNotebookId(null);
                            }}
                            className="min-w-0 flex-1 rounded border border-accent bg-input px-1.5 py-0.5 text-xs text-white outline-none"
                          />
                          <button
                            type="submit"
                            className="p-0.5 text-emerald-300 cursor-pointer"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingNotebookId(null)}
                            className="p-0.5 text-subtle cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </form>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => onSelectNotebook(nb.id)}
                            title={nb.description ?? nb.name}
                            className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left cursor-pointer"
                          >
                            <span className="flex min-w-0 items-center gap-2">
                              <BookMarked className="h-3.5 w-3.5 shrink-0 text-subtle" />
                              <span className="truncate">{nb.name}</span>
                            </span>
                            <span className="shrink-0 text-[11px] text-faint group-hover:hidden">
                              {count}
                            </span>
                          </button>
                          <div className="hidden shrink-0 items-center gap-0.5 group-hover:flex">
                            <button
                              type="button"
                              onClick={() => onTogglePinNotebook(nb)}
                              title={nb.isPinned ? PORTAL_MESSAGES.common.unpin : PORTAL_MESSAGES.common.pin}
                              className={`rounded p-1 hover:bg-white/10 cursor-pointer ${
                                nb.isPinned
                                  ? "text-accent"
                                  : "text-subtle hover:text-white"
                              }`}
                            >
                              <Pin className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingNotebookId(nb.id);
                                setEditingNotebookName(nb.name);
                              }}
                              title={PORTAL_MESSAGES.common.rename}
                              className="rounded p-1 text-subtle hover:bg-white/10 hover:text-white cursor-pointer"
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteNotebook(nb)}
                              title={PORTAL_MESSAGES.common.delete}
                              className="rounded p-1 text-subtle hover:bg-red-500/20 hover:text-red-300 cursor-pointer"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        ) : (
          <div>
            {navView === "notebooks" && selectedNotebook && (
              <button
                type="button"
                onClick={() => onSelectNotebook(null)}
                className="flex w-full items-center gap-1.5 border-b border-white/10 px-3 py-2 text-xs text-accent hover:bg-white/[0.03] cursor-pointer"
              >
                {PORTAL_MESSAGES.notes.sections.backToNotebooks}
              </button>
            )}

            {pinnedNotes.length > 0 && (
              <div>
                <div className="px-3 pb-1 pt-2.5 text-[10px] font-semibold uppercase tracking-wider text-accent">
                  {PORTAL_MESSAGES.notes.sections.pinned}
                </div>
                <ul>{pinnedNotes.map(renderNoteRow)}</ul>
              </div>
            )}

            <div>
              <div className="px-3 pb-1 pt-2.5 text-[10px] font-semibold uppercase tracking-wider text-accent">
                {navView === "favorites"
                  ? PORTAL_MESSAGES.notes.sections.favorites
                  : selectedNotebook
                    ? selectedNotebook.name
                    : PORTAL_MESSAGES.notes.sections.notes}
              </div>
              {regularNotes.length === 0 && pinnedNotes.length === 0 ? (
                <p className="px-3 py-4 text-xs text-faint">
                  {PORTAL_MESSAGES.notes.empty.noNotes}
                </p>
              ) : (
                <ul>{regularNotes.map(renderNoteRow)}</ul>
              )}
            </div>
          </div>
        )}
      </div>
      </div>

      {/* Mobile floating circular action buttons above bottom search bar */}
      <div className="pointer-events-none absolute right-4 bottom-16 z-20 flex flex-col items-center gap-3 md:hidden">
        <button
          type="button"
          onClick={onCreateNote}
          disabled={creatingNote}
          title="New note"
          aria-label="New note"
          className="pointer-events-auto flex h-12 w-12 items-center justify-center rounded-full bg-accent text-btn-ink shadow-lg shadow-black/35 transition hover:bg-accent-hover active:scale-95 disabled:opacity-60 cursor-pointer"
        >
          {creatingNote ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            <Plus className="h-5 w-5" strokeWidth={2.2} />
          )}
        </button>

        <button
          type="button"
          onClick={onOpenMobileMenu}
          title="Open navigation menu"
          aria-label="Open navigation menu"
          className="pointer-events-auto flex h-12 w-12 items-center justify-center rounded-full border border-white/15 bg-rail text-white shadow-lg shadow-black/35 transition hover:bg-hover-active active:scale-95 cursor-pointer"
        >
          <Menu className="h-5 w-5" strokeWidth={1.9} />
        </button>
      </div>

      {/* Right-edge resize handler (desktop only) */}
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize sidebar"
        aria-valuemin={DEFAULT_SIDEBAR_WIDTH}
        aria-valuemax={MAX_SIDEBAR_WIDTH}
        aria-valuenow={width}
        title="Drag to resize sidebar"
        tabIndex={isCollapsed ? -1 : 0}
        onPointerDown={handleEdgePointerDown}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") {
            e.preventDefault();
            onWidthChange(clampWidth(width + 16));
          } else if (e.key === "ArrowLeft") {
            e.preventDefault();
            onWidthChange(clampWidth(width - 16));
          }
        }}
        className={`group/handle absolute inset-y-0 right-0 z-20 hidden w-2 cursor-col-resize items-center justify-center transition-colors hover:bg-accent/25 focus-visible:bg-accent/35 focus-visible:outline-none md:flex ${
          isResizing ? "bg-accent/30" : ""
        } ${isCollapsed ? "pointer-events-none" : ""}`}
      >
        <span
          className={`h-8 w-0.5 rounded-full transition-colors group-hover/handle:bg-accent group-focus-visible/handle:bg-accent ${
            isResizing ? "bg-accent" : "bg-transparent"
          }`}
        />
      </div>
    </aside>
  );
}
