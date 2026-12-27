"use client";

import {
  AlertCircle,
  AlignLeft,
  Bold,
  Code,
  FileText,
  FolderInput,
  Italic,
  Link2,
  List,
  ListOrdered,
  Loader2,
  Pin,
  Plus,
  Star,
  Trash2,
  Underline,
  X,
} from "lucide-react";
import type { DecryptedNote, DecryptedNotebook } from "./models";
import { PORTAL_MESSAGES } from "@/libs/messages/portal";

type EditorPaneProps = {
  selectedNote: DecryptedNote | null;
  notebooks: DecryptedNotebook[];
  canvasTitle: string;
  onCanvasTitleChange: (title: string) => void;
  savingTitle: boolean;
  creatingNote: boolean;
  error: string | null;
  onDismissError: () => void;
  onCreateNote: () => void;
  onCloseNote: () => void;
  onRenameNote: (noteId: string, title: string) => Promise<boolean>;
  onMoveNote: (noteId: string, notebookId: string | null) => void;
  onPatchNoteFlags: (
    note: DecryptedNote,
    patch: { isPinned?: boolean; isFavorite?: boolean }
  ) => void;
  onSoftDeleteNote: (note: DecryptedNote) => void;
};

export function EditorPane({
  selectedNote,
  notebooks,
  canvasTitle,
  onCanvasTitleChange,
  savingTitle,
  creatingNote,
  error,
  onDismissError,
  onCreateNote,
  onCloseNote,
  onRenameNote,
  onMoveNote,
  onPatchNoteFlags,
  onSoftDeleteNote,
}: EditorPaneProps) {
  return (
    <main className="flex min-w-0 flex-1 flex-col bg-[#35384a]">
      {/* Top Tab Bar */}
      <header className="flex h-11 shrink-0 items-center justify-between border-b border-white/10 bg-[#2c2f3e] px-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={onCreateNote}
            disabled={creatingNote}
            title="New note"
            aria-label="New note"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#a5b0e3] text-[#1f2230] transition hover:bg-[#bbc4ee] disabled:opacity-60 cursor-pointer"
          >
            {creatingNote ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Plus className="h-4 w-4" strokeWidth={2.2} />
            )}
          </button>

          {selectedNote && (
            <div className="flex h-8 max-w-[260px] items-center gap-2 rounded-t-md border border-b-0 border-white/10 bg-[#35384a] px-3 text-xs text-[#eef0f7]">
              <FileText className="h-3.5 w-3.5 shrink-0 text-[#a5b0e3]" />
              <span className="truncate">{selectedNote.title}</span>
              <button
                type="button"
                onClick={onCloseNote}
                aria-label="Close note tab"
                className="text-[#8f96b0] hover:text-white cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          )}
        </div>

        {selectedNote && (
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() =>
                onPatchNoteFlags(selectedNote, {
                  isPinned: !selectedNote.isPinned,
                })
              }
              title={selectedNote.isPinned ? "Unpin note" : "Pin note"}
              className={`rounded p-1.5 transition cursor-pointer ${
                selectedNote.isPinned
                  ? "bg-white/10 text-[#a5b0e3]"
                  : "text-[#9ca3bc] hover:bg-white/5 hover:text-white"
              }`}
            >
              <Pin className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() =>
                onPatchNoteFlags(selectedNote, {
                  isFavorite: !selectedNote.isFavorite,
                })
              }
              title={
                selectedNote.isFavorite
                  ? "Remove from favorites"
                  : "Add to favorites"
              }
              className={`rounded p-1.5 transition cursor-pointer ${
                selectedNote.isFavorite
                  ? "bg-white/10 text-[#a5b0e3]"
                  : "text-[#9ca3bc] hover:bg-white/5 hover:text-white"
              }`}
            >
              <Star
                className={`h-3.5 w-3.5 ${
                  selectedNote.isFavorite ? "fill-[#a5b0e3]" : ""
                }`}
              />
            </button>
            <button
              type="button"
              onClick={() => onSoftDeleteNote(selectedNote)}
              title="Delete note"
              className="rounded p-1.5 text-[#9ca3bc] transition hover:bg-red-500/15 hover:text-red-300 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </header>

      {/* Quiet Formatting Toolbar (Step 3 TipTap hooks in here) */}
      <div className="flex h-9 shrink-0 items-center gap-1 border-b border-white/10 bg-[#35384a] px-4 text-[#7f859e]">
        <Bold className="mx-1.5 h-3.5 w-3.5" />
        <Italic className="mx-1.5 h-3.5 w-3.5" />
        <Underline className="mx-1.5 h-3.5 w-3.5" />
        <span className="mx-1.5 h-4 w-px bg-white/10" />
        <List className="mx-1.5 h-3.5 w-3.5" />
        <ListOrdered className="mx-1.5 h-3.5 w-3.5" />
        <AlignLeft className="mx-1.5 h-3.5 w-3.5" />
        <span className="mx-1.5 h-4 w-px bg-white/10" />
        <Link2 className="mx-1.5 h-3.5 w-3.5" />
        <Code className="mx-1.5 h-3.5 w-3.5" />
        <span className="ml-auto text-[11px] text-[#7f859e]">
          {PORTAL_MESSAGES.notes.empty.editorToolbarNote}
        </span>
      </div>

      {/* Error banner */}
      {error && (
        <div
          role="alert"
          className="mx-6 mt-3 flex items-center justify-between gap-2 rounded-md border border-red-400/30 bg-red-500/15 px-3 py-2 text-xs text-red-200"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            {error}
          </span>
          <button
            type="button"
            onClick={onDismissError}
            className="text-red-200/80 hover:text-white cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Document Writing Area */}
      <div className="min-h-0 flex-1 overflow-y-auto px-8 py-8 md:px-14">
        {selectedNote ? (
          <div className="mx-auto max-w-3xl space-y-5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!savingTitle && canvasTitle.trim() !== selectedNote.title) {
                  onRenameNote(selectedNote.id, canvasTitle);
                }
              }}
            >
              <input
                type="text"
                value={canvasTitle}
                onChange={(e) => onCanvasTitleChange(e.target.value)}
                onBlur={() => {
                  if (
                    !savingTitle &&
                    canvasTitle.trim() &&
                    canvasTitle.trim() !== selectedNote.title
                  ) {
                    onRenameNote(selectedNote.id, canvasTitle);
                  }
                }}
                placeholder="Note title"
                className="w-full bg-transparent text-[28px] font-semibold tracking-tight text-white placeholder:text-[#7f859e] outline-none"
              />
            </form>

            {/* Inline Notebook Assignment */}
            <div className="flex items-center gap-3 text-xs text-[#9ca3bc]">
              <label className="inline-flex items-center gap-1.5">
                <FolderInput className="h-3.5 w-3.5" />
                <select
                  value={selectedNote.notebookId ?? ""}
                  onChange={(e) =>
                    onMoveNote(
                      selectedNote.id,
                      e.target.value ? e.target.value : null
                    )
                  }
                  className="rounded border border-white/10 bg-[#2c2f3e] px-2 py-1 text-xs text-[#d5d9e7] outline-none focus:border-[#a5b0e3]"
                >
                  <option value="">{PORTAL_MESSAGES.notes.defaults.noNotebook}</option>
                  {notebooks.map((nb) => (
                    <option key={nb.id} value={nb.id}>
                      {nb.name}
                    </option>
                  ))}
                </select>
              </label>
              {savingTitle && <span className="text-[#a5b0e3]">{PORTAL_MESSAGES.common.saving}</span>}
            </div>

            <div className="pt-2 text-sm leading-relaxed text-[#7f859e]">
              {PORTAL_MESSAGES.notes.empty.editorPlaceholder}
            </div>
          </div>
        ) : (
          <div className="mx-auto flex h-full max-w-md flex-col items-start justify-center space-y-3">
            <p className="text-sm text-[#9ca3bc]">
              {PORTAL_MESSAGES.notes.empty.selectOrCreateHint}
            </p>
            <button
              type="button"
              onClick={onCreateNote}
              disabled={creatingNote}
              className="inline-flex items-center gap-2 rounded-md bg-[#a5b0e3] px-3.5 py-2 text-xs font-medium text-[#1f2230] transition hover:bg-[#bbc4ee] disabled:opacity-60 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              {PORTAL_MESSAGES.notes.empty.newNote}
            </button>
          </div>
        )}
      </div>

      {/* Bottom Status Bar */}
      <footer className="flex h-7 shrink-0 items-center justify-between border-t border-white/10 bg-[#2c2f3e] px-3 text-[11px] text-[#8f96b0]">
        <div className="flex items-center gap-2.5" />
        <div className="flex items-center gap-3">
          {selectedNote && (
            <>
              <span>
                {notebooks.find((n) => n.id === selectedNote.notebookId)
                  ?.name ?? PORTAL_MESSAGES.notes.defaults.noNotebook}
              </span>
              <span>{new Date(selectedNote.updatedAt).toLocaleString()}</span>
            </>
          )}
        </div>
      </footer>
    </main>
  );
}
