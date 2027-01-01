"use client";

import {
  type CSSProperties,
  FormEvent,
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  ArrowLeft,
  BookMarked,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  FilePenLine,
  Loader2,
  Lock,
  LockOpen,
  Menu,
  Pencil,
  Pin,
  Plus,
  RotateCcw,
  Search,
  Star,
  Trash2,
  X,
} from "lucide-react";
import type { DecryptedNote, DecryptedNotebook, NavView } from "./models";
import { formatRelativeTime, groupNotesByDate } from "./utils";
import { PORTAL_MESSAGES } from "@/libs/messages/portal";

export const MIN_SIDEBAR_WIDTH = 240;
export const DEFAULT_SIDEBAR_WIDTH = 300;
export const MAX_SIDEBAR_WIDTH = 480;
const COLLAPSE_THRESHOLD = 120;

type ListSidebarProps = {
  isCollapsed: boolean;
  onToggleCollapse: () => void;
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
  onAddNoteToNotebook: (notebookId: string) => void;
  onSoftDeleteNotebook: (nb: DecryptedNotebook) => void;
  onPermanentDeleteNotebook: (nb: DecryptedNotebook) => void;
  onRestoreNotebook: (nb: DecryptedNotebook) => void;
  pinnedNotes: DecryptedNote[];
  regularNotes: DecryptedNote[];
  trashedNotes: DecryptedNote[];
  trashedNotebooks: DecryptedNotebook[];
  onSelectTrashedNote: (note: DecryptedNote) => void;
  onRestoreNote: (note: DecryptedNote) => void;
  onPermanentDeleteNote: (note: DecryptedNote) => void;
  hasBinItems: boolean;
  onEmptyBin: () => void;
  selectedNoteId: string | null;
  onSelectNote: (note: DecryptedNote) => void;
  onRenameNote: (noteId: string, title: string) => Promise<boolean>;
  onPatchNoteFlags: ( note: DecryptedNote, patch: { isPinned?: boolean; isFavorite?: boolean; isReadonly?: boolean } ) => void;
  noteLockEnabled: boolean;
  onToggleLockNote: (note: DecryptedNote) => void;
  onSoftDeleteNote: (note: DecryptedNote) => void;
};

export function ListSidebar({
  isCollapsed,
  onToggleCollapse,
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
  onAddNoteToNotebook,
  onSoftDeleteNotebook,
  onPermanentDeleteNotebook,
  onRestoreNotebook,
  pinnedNotes,
  regularNotes,
  trashedNotes,
  trashedNotebooks,
  onSelectTrashedNote,
  onRestoreNote,
  onPermanentDeleteNote,
  hasBinItems,
  onEmptyBin,
  selectedNoteId,
  onSelectNote,
  onRenameNote,
  onPatchNoteFlags,
  noteLockEnabled,
  onToggleLockNote,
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

  const [contextMenu, setContextMenu] = useState<
    | { kind: "note"; item: DecryptedNote; top: number; left: number }
    | { kind: "trashed-note"; item: DecryptedNote; top: number; left: number }
    | { kind: "notebook"; item: DecryptedNotebook; top: number; left: number }
    | {
        kind: "trashed-notebook";
        item: DecryptedNotebook;
        top: number;
        left: number;
      }
    | null
  >(null);
  const contextMenuRef = useRef<HTMLDivElement | null>(null);
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!contextMenu) return;
    function handleMouseDown(e: MouseEvent) {
      if (contextMenuRef.current?.contains(e.target as Node)) return;
      setContextMenu(null);
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setContextMenu(null);
    }
    document.addEventListener("mousedown", handleMouseDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [contextMenu]);

  useEffect(() => {
    return () => {
      if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
    };
  }, []);

  function clampMenuPos(clientX: number, clientY: number, menuHeight = 280) {
    const menuWidth = 208;
    return {
      left: Math.min(clientX, Math.max(8, window.innerWidth - menuWidth - 8)),
      top: Math.min(clientY, Math.max(8, window.innerHeight - menuHeight - 8)),
    };
  }

  function openNoteMenu(note: DecryptedNote, clientX: number, clientY: number) {
    setContextMenu({ kind: "note", item: note, ...clampMenuPos(clientX, clientY) });
  }

  function openTrashedNoteMenu(note: DecryptedNote, clientX: number, clientY: number) {
    setContextMenu({
      kind: "trashed-note",
      item: note,
      ...clampMenuPos(clientX, clientY, 120),
    });
  }

  function openNotebookMenu(nb: DecryptedNotebook, clientX: number, clientY: number) {
    setContextMenu({
      kind: "notebook",
      item: nb,
      ...clampMenuPos(clientX, clientY, 260),
    });
  }

  function openTrashedNotebookMenu(
    nb: DecryptedNotebook,
    clientX: number,
    clientY: number
  ) {
    setContextMenu({
      kind: "trashed-notebook",
      item: nb,
      ...clampMenuPos(clientX, clientY, 120),
    });
  }

  function clearLongPress() {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  }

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
        onContextMenu={(e) => {
          e.preventDefault();
          openNoteMenu(note, e.clientX, e.clientY);
        }}
        onTouchStart={(e) => {
          const touch = e.touches[0];
          if (!touch) return;
          clearLongPress();
          longPressTimerRef.current = setTimeout(() => {
            openNoteMenu(note, touch.clientX, touch.clientY);
          }, 500);
        }}
        onTouchMove={clearLongPress}
        onTouchEnd={clearLongPress}
        onTouchCancel={clearLongPress}
        className={`group flex h-9 items-center gap-1.5 px-3 text-[13px] transition ${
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
                {note.isLocked && ( <Lock className="h-3 w-3 text-accent" /> )}
                {note.isFavorite && ( <Star className="h-3 w-3 text-accent" /> )}
                <span className="text-[11px] text-faint"> {formatRelativeTime(note.updatedAt)} </span>
              </span>
            </button>

            <div className="hidden h-6 shrink-0 items-center gap-0.5 group-hover:flex">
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
    return Math.min(MAX_SIDEBAR_WIDTH, Math.max(MIN_SIDEBAR_WIDTH, nextWidth));
  }

  function handleEdgePointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return;
    e.preventDefault();
    const startX = e.clientX;
    const startWidth = isCollapsed ? 0 : width;
    let collapsedDuringDrag = isCollapsed;
    setIsResizing(true);

    function onPointerMove(moveEvent: PointerEvent) {
      const rawWidth = startWidth + (moveEvent.clientX - startX);

      if (rawWidth < COLLAPSE_THRESHOLD) {
        if (!collapsedDuringDrag) {
          collapsedDuringDrag = true;
          onToggleCollapse();
        }
        return;
      }

      if (collapsedDuringDrag) {
        collapsedDuringDrag = false;
        onToggleCollapse();
      }

      onWidthChange(clampWidth(rawWidth));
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
    <>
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
      <div className="order-2 flex h-12 shrink-0 items-center gap-2 border-t border-white/10 px-3 md:order-1 md:h-11 md:border-t-0 md:border-b md:px-2.5">
        <div className="flex min-w-0 flex-1 items-center gap-2 rounded-md border border-white/10 bg-surface-deep px-2.5 py-1.5">
          <Search className="h-3.5 w-3.5 shrink-0 text-faint" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={
              navView === "bin"
                ? PORTAL_MESSAGES.notes.search.bin
                : navView === "notebooks" && !selectedNotebook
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

        {navView === "bin" && hasBinItems && (
          <button
            type="button"
            onClick={onEmptyBin}
            title={PORTAL_MESSAGES.notes.bin.emptyAllLabel}
            aria-label={PORTAL_MESSAGES.notes.bin.emptyAllLabel}
            className="hidden h-7 w-7 shrink-0 items-center justify-center rounded-md border border-red-400/25 bg-red-500/15 text-red-300 transition hover:bg-red-500/25 hover:text-red-200 md:flex cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* List content */}
      <div className="order-1 min-h-0 flex-1 overflow-y-auto pb-32 md:order-2 md:pb-0">
        {loadingWorkspace ? (
          <div className="flex items-center gap-2 px-3 py-4 text-xs text-subtle">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            {PORTAL_MESSAGES.common.decrypting}
          </div>
        ) : navView === "bin" ? (
          <div>
            <div>
              <div className="px-3 pb-1 pt-2.5 text-[10px] font-semibold uppercase tracking-wider text-accent">
                Notes
              </div>
              {trashedNotes.length === 0 ? (
                <p className="px-3 py-3 text-xs text-faint">
                  {PORTAL_MESSAGES.notes.empty.noDeletedNotes}
                </p>
              ) : (
                <ul>
                  {trashedNotes.map((note) => (
                    <li
                      key={note.id}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        openTrashedNoteMenu(note, e.clientX, e.clientY);
                      }}
                      onTouchStart={(e) => {
                        const touch = e.touches[0];
                        if (!touch) return;
                        clearLongPress();
                        longPressTimerRef.current = setTimeout(() => {
                          openTrashedNoteMenu(note, touch.clientX, touch.clientY);
                        }, 500);
                      }}
                      onTouchMove={clearLongPress}
                      onTouchEnd={clearLongPress}
                      onTouchCancel={clearLongPress}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectTrashedNote(note)}
                        className={`flex h-9 w-full items-center justify-between gap-2 px-3 text-left text-[13px] transition cursor-pointer ${
                          note.id === selectedNoteId
                            ? "bg-hover-active text-white"
                            : "text-text-soft hover:bg-white/4 hover:text-white"
                        }`}
                      >
                        <span className="truncate">{note.title}</span>
                        <span className="shrink-0 text-[11px] text-faint">
                          {formatRelativeTime(note.updatedAt)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {trashedNotebooks.length > 0 && (
              <div>
                <div className="border-t border-white/5 px-3 pb-1 pt-2.5 text-[10px] font-semibold uppercase tracking-wider text-accent">
                  Notebooks
                </div>
                <ul>
                  {trashedNotebooks.map((nb) => (
                    <li
                      key={nb.id}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        openTrashedNotebookMenu(nb, e.clientX, e.clientY);
                      }}
                      onTouchStart={(e) => {
                        const touch = e.touches[0];
                        if (!touch) return;
                        clearLongPress();
                        longPressTimerRef.current = setTimeout(() => {
                          openTrashedNotebookMenu(nb, touch.clientX, touch.clientY);
                        }, 500);
                      }}
                      onTouchMove={clearLongPress}
                      onTouchEnd={clearLongPress}
                      onTouchCancel={clearLongPress}
                      className="flex h-9 items-center gap-2 px-3 text-[13px] text-text-soft transition hover:bg-white/4 hover:text-white cursor-context-menu"
                    >
                      <BookMarked className="h-3.5 w-3.5 shrink-0 text-subtle" />
                      <span className="truncate">{nb.name}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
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
                      onContextMenu={(e) => {
                        e.preventDefault();
                        openNotebookMenu(nb, e.clientX, e.clientY);
                      }}
                      onTouchStart={(e) => {
                        const touch = e.touches[0];
                        if (!touch) return;
                        clearLongPress();
                        longPressTimerRef.current = setTimeout(() => {
                          openNotebookMenu(nb, touch.clientX, touch.clientY);
                        }, 500);
                      }}
                      onTouchMove={clearLongPress}
                      onTouchEnd={clearLongPress}
                      onTouchCancel={clearLongPress}
                      className="group flex h-9 items-center gap-1.5 px-3 text-[13px] text-text-soft hover:bg-white/4 hover:text-white"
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
                          <div className="hidden h-6 shrink-0 items-center gap-0.5 group-hover:flex">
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
                              onClick={() => onSoftDeleteNotebook(nb)}
                              title="Move to bin"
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
              <div className="border-b border-white/10 px-2.5 py-2">
                <button
                  type="button"
                  onClick={() => onSelectNotebook(null)}
                  className="group/back flex w-full items-center gap-2 rounded-lg border border-white/10 bg-surface-deep px-2.5 py-1.5 text-xs font-medium text-text-soft transition hover:border-accent/40 hover:bg-white/5 hover:text-white cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5 shrink-0 text-accent transition-transform group-hover/back:-translate-x-0.5" />
                  <span>{PORTAL_MESSAGES.notes.sections.backToNotebooks}</span>
                </button>
              </div>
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
              {regularNotes.length === 0 && pinnedNotes.length === 0 ? (
                <div>
                  <div className="px-3 pb-1 pt-2.5 text-[10px] font-semibold uppercase tracking-wider text-accent">
                    {navView === "favorites"
                      ? PORTAL_MESSAGES.notes.sections.favorites
                      : selectedNotebook
                        ? selectedNotebook.name
                        : PORTAL_MESSAGES.notes.sections.notes}
                  </div>
                  <p className="px-3 py-4 text-xs text-faint">
                    {PORTAL_MESSAGES.notes.empty.noNotes}
                  </p>
                </div>
              ) : (
                groupNotesByDate(regularNotes).map((group) => (
                  <div key={group.label}>
                    <div className="border-t border-white/5 px-3 pb-1 pt-2.5 text-[10px] font-semibold uppercase tracking-wider text-accent">
                      {group.label}
                    </div>
                    <ul>{group.notes.map(renderNoteRow)}</ul>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
      </div>

      {/* Mobile floating circular action buttons above bottom search bar */}
      <div className="pointer-events-none absolute right-4 bottom-16 z-20 flex flex-col items-center gap-3 md:hidden">
        {navView === "all" && (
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
        )}

        {navView === "bin" && hasBinItems && (
          <button
            type="button"
            onClick={onEmptyBin}
            title={PORTAL_MESSAGES.notes.bin.emptyAllLabel}
            aria-label={PORTAL_MESSAGES.notes.bin.emptyAllLabel}
            className="pointer-events-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-500/90 text-white shadow-lg shadow-black/35 transition hover:bg-red-500 active:scale-95 cursor-pointer"
          >
            <Trash2 className="h-5 w-5" strokeWidth={2} />
          </button>
        )}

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

      {/* Unified context menu (right-click on desktop, long-press on mobile) */}
      {contextMenu && (
        <div
          ref={contextMenuRef}
          role="menu"
          style={{ top: contextMenu.top, left: contextMenu.left }}
          className="fixed z-50 w-52 rounded-xl border border-white/10 bg-sidebar p-1.5 text-xs text-text-soft shadow-2xl shadow-black/45"
        >
          {contextMenu.kind === "note" && (
            <>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onSelectNote(contextMenu.item);
                  setContextMenu(null);
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <BookOpen className="h-3.5 w-3.5 text-subtle" />
                <span>Open</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onPatchNoteFlags(contextMenu.item, {
                    isPinned: !contextMenu.item.isPinned,
                  });
                  setContextMenu(null);
                }}
                className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <Pin className="h-3.5 w-3.5 text-subtle" />
                  <span>
                    {contextMenu.item.isPinned
                      ? PORTAL_MESSAGES.common.unpin
                      : PORTAL_MESSAGES.common.pin}
                  </span>
                </span>
                {contextMenu.item.isPinned && (
                  <Check className="h-3.5 w-3.5 text-accent" />
                )}
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onPatchNoteFlags(contextMenu.item, {
                    isReadonly: !contextMenu.item.isReadonly,
                  });
                  setContextMenu(null);
                }}
                className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <FilePenLine className="h-3.5 w-3.5 text-subtle" />
                  <span>Read only</span>
                </span>
                {contextMenu.item.isReadonly && (
                  <Check className="h-3.5 w-3.5 text-accent" />
                )}
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onPatchNoteFlags(contextMenu.item, {
                    isFavorite: !contextMenu.item.isFavorite,
                  });
                  setContextMenu(null);
                }}
                className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <Star className="h-3.5 w-3.5 text-subtle" />
                  <span>
                    {contextMenu.item.isFavorite
                      ? PORTAL_MESSAGES.common.unfavorite
                      : PORTAL_MESSAGES.common.favorite}
                  </span>
                </span>
                {contextMenu.item.isFavorite && (
                  <Check className="h-3.5 w-3.5 text-accent" />
                )}
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setEditingNoteId(contextMenu.item.id);
                  setEditingNoteTitle(contextMenu.item.title);
                  setContextMenu(null);
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <Pencil className="h-3.5 w-3.5 text-subtle" />
                <span>{PORTAL_MESSAGES.common.rename}</span>
              </button>

              {noteLockEnabled && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onToggleLockNote(contextMenu.item);
                    setContextMenu(null);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 hover:bg-white/10 hover:text-white cursor-pointer"
                >
                  {contextMenu.item.isLocked ? (
                    <LockOpen className="h-3.5 w-3.5 text-accent" />
                  ) : (
                    <Lock className="h-3.5 w-3.5 text-subtle" />
                  )}
                  <span>
                    {contextMenu.item.isLocked
                      ? PORTAL_MESSAGES.noteLock.removeLock
                      : PORTAL_MESSAGES.noteLock.lockNote}
                  </span>
                </button>
              )}

              <div className="my-1 border-t border-white/10" />

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onSoftDeleteNote(contextMenu.item);
                  setContextMenu(null);
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-red-300 hover:bg-red-500/20 hover:text-red-200 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{PORTAL_MESSAGES.notes.bin.moveToBin}</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onPermanentDeleteNote(contextMenu.item);
                  setContextMenu(null);
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-red-400 hover:bg-red-500/25 hover:text-red-200 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{PORTAL_MESSAGES.notes.bin.deletePermanently}</span>
              </button>
            </>
          )}

          {contextMenu.kind === "trashed-note" && (
            <>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onRestoreNote(contextMenu.item);
                  setContextMenu(null);
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5 text-accent" />
                <span>{PORTAL_MESSAGES.notes.bin.restore}</span>
              </button>

              <div className="my-1 border-t border-white/10" />

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onPermanentDeleteNote(contextMenu.item);
                  setContextMenu(null);
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-red-400 hover:bg-red-500/25 hover:text-red-200 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{PORTAL_MESSAGES.notes.bin.deletePermanently}</span>
              </button>
            </>
          )}

          {contextMenu.kind === "notebook" && (
            <>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onSelectNotebook(contextMenu.item.id);
                  setContextMenu(null);
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <BookOpen className="h-3.5 w-3.5 text-subtle" />
                <span>Open</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onAddNoteToNotebook(contextMenu.item.id);
                  setContextMenu(null);
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5 text-accent" />
                <span>Add note</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onTogglePinNotebook(contextMenu.item);
                  setContextMenu(null);
                }}
                className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <Pin className="h-3.5 w-3.5 text-subtle" />
                  <span>
                    {contextMenu.item.isPinned
                      ? PORTAL_MESSAGES.common.unpin
                      : PORTAL_MESSAGES.common.pin}
                  </span>
                </span>
                {contextMenu.item.isPinned && (
                  <Check className="h-3.5 w-3.5 text-accent" />
                )}
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setEditingNotebookId(contextMenu.item.id);
                  setEditingNotebookName(contextMenu.item.name);
                  setContextMenu(null);
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <Pencil className="h-3.5 w-3.5 text-subtle" />
                <span>{PORTAL_MESSAGES.common.rename}</span>
              </button>

              <div className="my-1 border-t border-white/10" />

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onSoftDeleteNotebook(contextMenu.item);
                  setContextMenu(null);
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-red-300 hover:bg-red-500/20 hover:text-red-200 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{PORTAL_MESSAGES.notes.bin.moveToBin}</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onPermanentDeleteNotebook(contextMenu.item);
                  setContextMenu(null);
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-red-400 hover:bg-red-500/25 hover:text-red-200 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{PORTAL_MESSAGES.notes.bin.deletePermanently}</span>
              </button>
            </>
          )}

          {contextMenu.kind === "trashed-notebook" && (
            <>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onRestoreNotebook(contextMenu.item);
                  setContextMenu(null);
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5 text-accent" />
                <span>{PORTAL_MESSAGES.notes.bin.restore}</span>
              </button>

              <div className="my-1 border-t border-white/10" />

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onPermanentDeleteNotebook(contextMenu.item);
                  setContextMenu(null);
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-red-400 hover:bg-red-500/25 hover:text-red-200 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{PORTAL_MESSAGES.notes.bin.deletePermanently}</span>
              </button>
            </>
          )}
        </div>
      )}
    </aside>

    {/* Neon-style desktop sidebar splitter & collapse toggle */}
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={isCollapsed ? "Expand sidebar" : "Resize or collapse sidebar"}
      aria-valuemin={MIN_SIDEBAR_WIDTH}
      aria-valuemax={MAX_SIDEBAR_WIDTH}
      aria-valuenow={isCollapsed ? 0 : width}
      tabIndex={0}
      onPointerDown={handleEdgePointerDown}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") {
          e.preventDefault();
          if (isCollapsed) {
            onToggleCollapse();
          } else {
            onWidthChange(clampWidth(width + 16));
          }
        } else if (e.key === "ArrowLeft") {
          e.preventDefault();
          if (!isCollapsed) {
            if (width <= MIN_SIDEBAR_WIDTH) {
              onToggleCollapse();
            } else {
              onWidthChange(clampWidth(width - 16));
            }
          }
        }
      }}
      className="group/splitter relative z-30 hidden h-full w-0 shrink-0 select-none md:block focus-visible:outline-none"
    >
      {/* Interactive hit strip centered on the seam */}
      <div
        title={isCollapsed ? "Drag right or click to expand" : "Drag to resize or collapse"}
        className="absolute inset-y-0 -left-1.5 flex w-3 cursor-col-resize items-center justify-center"
      >
        <span
          className={`h-full transition-all duration-150 ${
            isResizing
              ? "w-[2px] bg-accent shadow-[0_0_8px_var(--color-accent)]"
              : "w-px bg-white/10 group-hover/splitter:w-[2px] group-hover/splitter:bg-accent group-focus-visible/splitter:w-[2px] group-focus-visible/splitter:bg-accent"
          }`}
        />
      </div>

      {/* Centered circular chevron pill */}
      <button
        type="button"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={onToggleCollapse}
        title={
          isCollapsed
            ? PORTAL_MESSAGES.notes.nav.expandSidebar
            : PORTAL_MESSAGES.notes.nav.collapseSidebar
        }
        aria-label={
          isCollapsed
            ? PORTAL_MESSAGES.notes.nav.expandSidebar
            : PORTAL_MESSAGES.notes.nav.collapseSidebar
        }
        aria-expanded={!isCollapsed}
        className={`absolute left-0 top-1/2 flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border bg-rail shadow-md shadow-black/40 transition-all duration-150 cursor-pointer ${
          isCollapsed || isResizing
            ? "border-accent text-accent opacity-100 shadow-[0_0_10px_color-mix(in_srgb,var(--color-accent)_40%,transparent)]"
            : "border-white/20 text-text-soft opacity-0 hover:scale-105 hover:border-accent hover:text-accent group-hover/splitter:border-accent group-hover/splitter:text-accent group-hover/splitter:opacity-100 focus-visible:opacity-100 focus-visible:border-accent focus-visible:text-accent"
        }`}
      >
        {isCollapsed ? (
          <ChevronRight className="h-4 w-4" strokeWidth={2} />
        ) : (
          <ChevronLeft className="h-4 w-4" strokeWidth={2} />
        )}
      </button>
    </div>
    </>
  );
}
