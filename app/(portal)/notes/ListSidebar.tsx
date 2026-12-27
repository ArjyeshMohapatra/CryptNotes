"use client";

import { FormEvent, useState } from "react";
import { BookMarked, Check, Loader2, Pencil, Pin, Plus, Search, Star, Trash2, X } from "lucide-react";
import type { DecryptedNote, DecryptedNotebook, NavView } from "./models";
import { formatRelativeTime } from "./utils";
import { PORTAL_MESSAGES } from "@/libs/messages/portal";

type ListSidebarProps = {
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
          isSelected ? "bg-[#4a4f66] text-white" : "text-[#d5d9e7] hover:bg-white/4 hover:text-white" }`}>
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
              className="min-w-0 flex-1 rounded border border-[#a5b0e3] bg-[#2b2e3d] px-1.5 py-0.5 text-xs text-white outline-none"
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
              className="p-0.5 text-[#9ca3bc] hover:text-white cursor-pointer"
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
                {note.isFavorite && ( <Star className="h-3 w-3 text-[#a5b0e3]" /> )}
                <span className="text-[11px] text-[#8f96b0]"> {formatRelativeTime(note.updatedAt)} </span>
              </span>
            </button>

            <div className="hidden shrink-0 items-center gap-0.5 group-hover:flex">
              <button
                type="button"
                onClick={() => onPatchNoteFlags(note, { isPinned: !note.isPinned })}
                title={note.isPinned ? PORTAL_MESSAGES.common.unpin : PORTAL_MESSAGES.common.pin}
                className={`rounded p-1 hover:bg-white/10 cursor-pointer ${
                  note.isPinned ? "text-[#a5b0e3]" : "text-[#9ca3bc] hover:text-white" }`}>
                <Pin className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => onPatchNoteFlags(note, { isFavorite: !note.isFavorite })}
                title={note.isFavorite ? PORTAL_MESSAGES.common.unfavorite : PORTAL_MESSAGES.common.favorite}
                className={`rounded p-1 hover:bg-white/10 cursor-pointer ${
                  note.isFavorite ? "text-[#a5b0e3]" : "text-[#9ca3bc] hover:text-white" }`}>
                <Star className={`h-3 w-3 ${ note.isFavorite ? "fill-[#a5b0e3]" : "" }`}/>
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingNoteId(note.id);
                  setEditingNoteTitle(note.title);
                }}
                title={PORTAL_MESSAGES.common.rename}
                className="rounded p-1 text-[#9ca3bc] hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <Pencil className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => onSoftDeleteNote(note)}
                title={PORTAL_MESSAGES.common.delete}
                className="rounded p-1 text-[#9ca3bc] hover:bg-red-500/20 hover:text-red-300 cursor-pointer"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          </>
        )}
      </li>
    );
  }

  return (
    <aside className="flex w-64 shrink-0 flex-col border-r border-white/10 bg-[#3a3d50]">
      {/* Search header */}
      <div className="flex h-11 shrink-0 items-center border-b border-white/10 px-2.5">
        <div className="flex w-full items-center gap-2 rounded-md border border-white/10 bg-[#2f3242] px-2.5 py-1.5">
          <Search className="h-3.5 w-3.5 shrink-0 text-[#8f96b0]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={
              navView === "notebooks" && !selectedNotebook
                ? PORTAL_MESSAGES.notes.search.notebooks
                : PORTAL_MESSAGES.notes.search.notes
            }
            className="min-w-0 flex-1 bg-transparent text-xs text-white placeholder:text-[#8f96b0] outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              className="text-[#8f96b0] hover:text-white cursor-pointer"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      {/* List content */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        {loadingWorkspace ? (
          <div className="flex items-center gap-2 px-3 py-4 text-xs text-[#9ca3bc]">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            {PORTAL_MESSAGES.common.decrypting}
          </div>
        ) : navView === "notebooks" && !selectedNotebook ? (
          <div>
            <div className="flex items-center justify-between px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-[#a5b0e3]">
              <span>{PORTAL_MESSAGES.notes.sections.notebooks}</span>
              <button
                type="button"
                onClick={() => setShowNewNotebook((prev) => !prev)}
                title="New notebook"
                className="rounded p-0.5 text-[#b7bccf] hover:bg-white/10 hover:text-white cursor-pointer"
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
                className="mx-2.5 mb-2 space-y-2 rounded-md border border-white/10 bg-[#2f3242] p-2.5"
              >
                <input
                  type="text"
                  value={newNotebookName}
                  onChange={(e) => setNewNotebookName(e.target.value)}
                  placeholder="Notebook name"
                  required
                  autoFocus
                  className="w-full rounded border border-white/10 bg-[#252836] px-2 py-1 text-xs text-white placeholder:text-[#7f859e] outline-none focus:border-[#a5b0e3]"
                />
                <input
                  type="text"
                  value={newNotebookDesc}
                  onChange={(e) => setNewNotebookDesc(e.target.value)}
                  placeholder="Description (optional)"
                  className="w-full rounded border border-white/10 bg-[#252836] px-2 py-1 text-xs text-white placeholder:text-[#7f859e] outline-none focus:border-[#a5b0e3]"
                />
                <button
                  type="submit"
                  disabled={creatingNotebook}
                  className="w-full rounded bg-[#a5b0e3] py-1 text-xs font-medium text-[#1e202e] transition hover:bg-[#b8c1ec] disabled:opacity-60 cursor-pointer"
                >
                  {creatingNotebook
                    ? PORTAL_MESSAGES.common.creating
                    : PORTAL_MESSAGES.common.create}
                </button>
              </form>
            )}

            {notebooks.length === 0 ? (
              <p className="px-3 py-4 text-xs text-[#8f96b0]">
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
                      className="group flex items-center gap-1.5 px-3 py-2 text-[13px] text-[#d5d9e7] hover:bg-white/4 hover:text-white"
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
                            className="min-w-0 flex-1 rounded border border-[#a5b0e3] bg-[#2b2e3d] px-1.5 py-0.5 text-xs text-white outline-none"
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
                            className="p-0.5 text-[#9ca3bc] cursor-pointer"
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
                              <BookMarked className="h-3.5 w-3.5 shrink-0 text-[#9ca3bc]" />
                              <span className="truncate">{nb.name}</span>
                            </span>
                            <span className="shrink-0 text-[11px] text-[#8f96b0] group-hover:hidden">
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
                                  ? "text-[#a5b0e3]"
                                  : "text-[#9ca3bc] hover:text-white"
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
                              className="rounded p-1 text-[#9ca3bc] hover:bg-white/10 hover:text-white cursor-pointer"
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteNotebook(nb)}
                              title={PORTAL_MESSAGES.common.delete}
                              className="rounded p-1 text-[#9ca3bc] hover:bg-red-500/20 hover:text-red-300 cursor-pointer"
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
                className="flex w-full items-center gap-1.5 border-b border-white/10 px-3 py-2 text-xs text-[#a5b0e3] hover:bg-white/[0.03] cursor-pointer"
              >
                {PORTAL_MESSAGES.notes.sections.backToNotebooks}
              </button>
            )}

            {pinnedNotes.length > 0 && (
              <div>
                <div className="px-3 pb-1 pt-2.5 text-[10px] font-semibold uppercase tracking-wider text-[#a5b0e3]">
                  {PORTAL_MESSAGES.notes.sections.pinned}
                </div>
                <ul>{pinnedNotes.map(renderNoteRow)}</ul>
              </div>
            )}

            <div>
              <div className="px-3 pb-1 pt-2.5 text-[10px] font-semibold uppercase tracking-wider text-[#a5b0e3]">
                {navView === "favorites"
                  ? PORTAL_MESSAGES.notes.sections.favorites
                  : selectedNotebook
                    ? selectedNotebook.name
                    : PORTAL_MESSAGES.notes.sections.notes}
              </div>
              {regularNotes.length === 0 && pinnedNotes.length === 0 ? (
                <p className="px-3 py-4 text-xs text-[#8f96b0]">
                  {PORTAL_MESSAGES.notes.empty.noNotes}
                </p>
              ) : (
                <ul>{regularNotes.map(renderNoteRow)}</ul>
              )}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
