"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Editor, JSONContent } from "@tiptap/react";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCheck,
  ChevronDown,
  Clock,
  FilePenLine,
  FileText,
  FolderInput,
  Loader2,
  Lock,
  LockOpen,
  Maximize2,
  Minimize2,
  Pin,
  Plus,
  Redo2,
  Save,
  Search,
  Star,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import type { DecryptedNote, DecryptedNotebook, SaveStatus } from "./models";
import { DRAFT_NOTE_ID, isTipTapContentEmpty } from "./utils";
import { PORTAL_MESSAGES } from "@/libs/messages/portal";
import { NoteEditor } from "./NoteEditor";

type EditorPaneProps = {
  editorKey: string;
  selectedNote: DecryptedNote | null;
  openTabs: DecryptedNote[];
  onSelectTab: (note: DecryptedNote) => void;
  onCloseTab: (noteId: string) => void;
  onReorderTabs: (fromId: string, toId: string) => void;
  notebooks: DecryptedNotebook[];
  canvasTitle: string;
  onCanvasTitleChange: (title: string) => void;
  savingTitle: boolean;
  creatingNote: boolean;
  loadingContent: boolean;
  noteContent: JSONContent | null;
  saveStatus: SaveStatus;
  onSaveStatusChange: (status: SaveStatus) => void;
  error: string | null;
  onDismissError: () => void;
  onCreateNote: () => void;
  onCloseNote: () => void;
  onRenameNote: (noteId: string, title: string) => Promise<boolean>;
  onSaveContent: (
    noteId: string,
    jsonString: string,
    options?: { keepalive?: boolean }
  ) => Promise<boolean>;
  onMoveNote: (noteId: string, notebookId: string | null) => void;
  onPatchNoteFlags: (
    note: DecryptedNote,
    patch: { isPinned?: boolean; isFavorite?: boolean; isReadonly?: boolean }
  ) => void;
  noteLockEnabled: boolean;
  onToggleLockNote: (note: DecryptedNote) => void;
  isSelectedNoteLocked: boolean;
  onUnlockSelectedNote: () => void;
  onOpenMobileTabSwitcher: () => void;
  onSoftDeleteNote: (note: DecryptedNote) => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  isMobileClosing?: boolean;
};

export function EditorPane({
  editorKey,
  selectedNote,
  openTabs,
  onSelectTab,
  onCloseTab,
  onReorderTabs,
  notebooks,
  canvasTitle,
  onCanvasTitleChange,
  savingTitle,
  creatingNote,
  loadingContent,
  noteContent,
  saveStatus,
  onSaveStatusChange,
  error,
  onDismissError,
  onCreateNote,
  onCloseNote,
  onRenameNote,
  onSaveContent,
  onMoveNote,
  onPatchNoteFlags,
  noteLockEnabled,
  onToggleLockNote,
  isSelectedNoteLocked,
  onUnlockSelectedNote,
  onOpenMobileTabSwitcher,
  onSoftDeleteNote,
  isFullscreen,
  onToggleFullscreen,
  isMobileClosing = false,
}: EditorPaneProps) {
  const activeNoteIdRef = useRef<string | null>(selectedNote?.id ?? null);
  const canvasTitleRef = useRef(canvasTitle);
  const latestContentRef = useRef<{ noteId: string; content: string } | null>(
    null
  );
  const latestTitleRef = useRef<{ noteId: string; title: string } | null>(null);
  const lastSavedContentRef = useRef<string | null>(null);
  const isDirtyRef = useRef(false);
  const isTitleDirtyRef = useRef(false);
  const [bodyContentState, setBodyContentState] = useState({
    key: editorKey,
    hasContent: false,
  });
  const [searchOpen, setSearchOpen] = useState(false);
  const [notebookMenuOpen, setNotebookMenuOpen] = useState(false);
  const notebookMenuRef = useRef<HTMLDivElement | null>(null);
  const [dragTabId, setDragTabId] = useState<string | null>(null);
  const [dragOverTabId, setDragOverTabId] = useState<string | null>(null);
  const [historyState, setHistoryState] = useState({
    canUndo: false,
    canRedo: false,
  });
  const editorRef = useRef<Editor | null>(null);
  const tabStripRef = useRef<HTMLDivElement | null>(null);
  const tabScrollRafRef = useRef<number | null>(null);
  const tabScrollSpeedRef = useRef(0);

  useEffect(() => {
    if (!notebookMenuOpen) return;

    function handleMouseDown(e: MouseEvent) {
      if (
        notebookMenuRef.current &&
        !notebookMenuRef.current.contains(e.target as Node)
      ) {
        setNotebookMenuOpen(false);
      }
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setNotebookMenuOpen(false);
      }
    }

    document.addEventListener("mousedown", handleMouseDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [notebookMenuOpen]);

  const stopTabAutoScroll = useCallback(() => {
    tabScrollSpeedRef.current = 0;
    if (tabScrollRafRef.current !== null) {
      cancelAnimationFrame(tabScrollRafRef.current);
      tabScrollRafRef.current = null;
    }
  }, []);

  const handleTabStripDragOver = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      const el = tabStripRef.current;
      if (!el) return;

      const rect = el.getBoundingClientRect();
      const edgeZone = 48;
      const maxSpeed = 14;

      if (e.clientX < rect.left + edgeZone) {
        const ratio = Math.min(1, (rect.left + edgeZone - e.clientX) / edgeZone);
        tabScrollSpeedRef.current = -Math.max(2, ratio * maxSpeed);
      } else if (e.clientX > rect.right - edgeZone) {
        const ratio = Math.min(1, (e.clientX - (rect.right - edgeZone)) / edgeZone);
        tabScrollSpeedRef.current = Math.max(2, ratio * maxSpeed);
      } else {
        stopTabAutoScroll();
        return;
      }

      if (tabScrollRafRef.current === null) {
        const step = () => {
          const strip = tabStripRef.current;
          if (!strip || tabScrollSpeedRef.current === 0) {
            tabScrollRafRef.current = null;
            return;
          }
          strip.scrollLeft += tabScrollSpeedRef.current;
          tabScrollRafRef.current = requestAnimationFrame(step);
        };
        tabScrollRafRef.current = requestAnimationFrame(step);
      }
    },
    [stopTabAutoScroll]
  );

  useEffect(() => {
    return () => stopTabAutoScroll();
  }, [stopTabAutoScroll]);
  const hasBodyContent =
    bodyContentState.key === editorKey && bodyContentState.hasContent;

  useEffect(() => {
    canvasTitleRef.current = canvasTitle;
  }, [canvasTitle]);

  const flushSave = useCallback(
    (options?: { keepalive?: boolean }) => {
      const latestTitle = latestTitleRef.current;
      const latestContent = latestContentRef.current;

      const shouldSaveTitle = Boolean(
        isTitleDirtyRef.current && latestTitle && latestTitle.title.trim()
      );
      const shouldSaveContent = Boolean(
        isDirtyRef.current && latestContent && latestContent.content
      );

      if (!shouldSaveTitle && !shouldSaveContent) return;

      const titleNoteId = latestTitle?.noteId;
      const titleValue = latestTitle?.title.trim();
      const contentNoteId = latestContent?.noteId;
      const contentValue = latestContent?.content;

      const currentTitle =
        titleValue ||
        canvasTitleRef.current.trim() ||
        PORTAL_MESSAGES.notes.defaults.untitledNote;

      if (
        (titleNoteId === DRAFT_NOTE_ID || contentNoteId === DRAFT_NOTE_ID) &&
        (!contentValue || isTipTapContentEmpty(contentValue)) &&
        currentTitle === PORTAL_MESSAGES.notes.defaults.untitledNote
      ) {
        isTitleDirtyRef.current = false;
        isDirtyRef.current = false;
        onSaveStatusChange("idle");
        return;
      }

      const promises: Promise<boolean>[] = [];

      // For a brand-new draft, never run onRenameNote and onSaveContent in parallel
      // or both would POST /api/notes and create duplicate notes with the same title.
      const isDraftBothDirty =
        shouldSaveTitle &&
        shouldSaveContent &&
        titleNoteId === DRAFT_NOTE_ID &&
        contentNoteId === DRAFT_NOTE_ID;

      if (shouldSaveTitle && titleNoteId && titleValue && !isDraftBothDirty) {
        isTitleDirtyRef.current = false;
        promises.push(
          onRenameNote(titleNoteId, titleValue).then((ok) => {
            if (!ok && activeNoteIdRef.current === titleNoteId) {
              isTitleDirtyRef.current = true;
            }
            return ok;
          })
        );
      }

      if (shouldSaveContent && contentNoteId && contentValue) {
        if (isDraftBothDirty) {
          isTitleDirtyRef.current = false;
        }
        isDirtyRef.current = false;
        promises.push(
          onSaveContent(contentNoteId, contentValue, options).then((ok) => {
            if (activeNoteIdRef.current !== contentNoteId) return ok;
            if (ok) {
              lastSavedContentRef.current = contentValue;
            } else {
              // Keep dirty flag so the user can retry Ctrl+S or flush on exit.
              isDirtyRef.current = true;
              if (isDraftBothDirty) {
                isTitleDirtyRef.current = true;
              }
            }
            return ok;
          })
        );
      }

      if (shouldSaveTitle && !shouldSaveContent) {
        onSaveStatusChange("saving");
        Promise.all(promises).then((results) => {
          if (results.every(Boolean)) {
            onSaveStatusChange("saved");
          } else {
            onSaveStatusChange("error");
          }
        });
      }
    },
    [onRenameNote, onSaveContent, onSaveStatusChange]
  );

  // When switching between distinct notes or unmounting, flush unsaved changes.
  useEffect(() => {
    activeNoteIdRef.current = selectedNote?.id ?? null;
  }, [selectedNote?.id]);

  useEffect(() => {
    if (loadingContent) return;
    lastSavedContentRef.current = JSON.stringify(
      noteContent ?? { type: "doc", content: [{ type: "paragraph" }] }
    );
  }, [editorKey, loadingContent, noteContent]);

  const flushSaveRef = useRef(flushSave);
  useEffect(() => {
    flushSaveRef.current = flushSave;
  }, [flushSave]);

  useEffect(() => {
    latestContentRef.current = null;
    latestTitleRef.current = null;
    isDirtyRef.current = false;
    isTitleDirtyRef.current = false;

    return () => {
      flushSaveRef.current({ keepalive: true });
    };
  }, [editorKey]);

  // Intercept Ctrl+S / Cmd+S and flush on tab switch, window blur, or close.
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        flushSave();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "f") {
        if (activeNoteIdRef.current) {
          e.preventDefault();
          setSearchOpen(true);
        }
      }
    }

    function handleVisibilityChange() {
      if (document.visibilityState === "hidden") {
        flushSave({ keepalive: true });
      }
    }

    function handleWindowBlur() {
      flushSave({ keepalive: true });
    }

    function handlePageHide() {
      flushSave({ keepalive: true });
    }

    function handleBeforeUnload(e: BeforeUnloadEvent) {
      if (isDirtyRef.current || isTitleDirtyRef.current) {
        flushSave({ keepalive: true });
        e.preventDefault();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("blur", handleWindowBlur);
    window.addEventListener("pagehide", handlePageHide);
    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("blur", handleWindowBlur);
      window.removeEventListener("pagehide", handlePageHide);
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [flushSave]);

  function handleContentChange(jsonString: string) {
    if (!selectedNote) return;
    latestContentRef.current = { noteId: selectedNote.id, content: jsonString };
    const isEmpty = isTipTapContentEmpty(jsonString);
    setBodyContentState({ key: editorKey, hasContent: !isEmpty });

    const currentTitle =
      canvasTitleRef.current.trim() || PORTAL_MESSAGES.notes.defaults.untitledNote;
    if (
      selectedNote.id === DRAFT_NOTE_ID &&
      isEmpty &&
      currentTitle === PORTAL_MESSAGES.notes.defaults.untitledNote
    ) {
      if (isDirtyRef.current) {
        isDirtyRef.current = false;
        onSaveStatusChange("idle");
      }
      return;
    }

    if (
      lastSavedContentRef.current !== null &&
      jsonString === lastSavedContentRef.current
    ) {
      if (isDirtyRef.current) {
        isDirtyRef.current = false;
        onSaveStatusChange(
          selectedNote.id === DRAFT_NOTE_ID ? "idle" : "saved"
        );
      }
      return;
    }

    if (!isDirtyRef.current) {
      isDirtyRef.current = true;
      onSaveStatusChange("dirty");
    }
  }

  const isEmptyUntitledDraft =
    selectedNote?.id === DRAFT_NOTE_ID &&
    !hasBodyContent &&
    (canvasTitle.trim() || PORTAL_MESSAGES.notes.defaults.untitledNote) ===
      PORTAL_MESSAGES.notes.defaults.untitledNote;

  const statusLabel =
    saveStatus === "dirty"
      ? PORTAL_MESSAGES.notes.saveStatus.dirty
      : saveStatus === "saving"
        ? PORTAL_MESSAGES.notes.saveStatus.saving
        : saveStatus === "saved"
          ? PORTAL_MESSAGES.notes.saveStatus.saved
          : saveStatus === "error"
            ? PORTAL_MESSAGES.notes.saveStatus.error
            : null;

  return (
    <main
      className={`${
        selectedNote
          ? `flex ${isMobileClosing ? "cn-page-out" : "cn-page-in"}`
          : "hidden md:flex"
      } relative min-w-0 flex-1 flex-col bg-card`}
    >
      {/* Top Tab Bar on desktop, Bottom Action Bar on mobile */}
      <header className="order-2 flex h-14 shrink-0 items-center justify-between gap-2 border-t border-white/10 bg-rail px-3 pb-[env(safe-area-inset-bottom)] md:order-1 md:h-12 md:border-t-0 md:border-b md:border-white/5 md:px-3 md:pb-0">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={onCreateNote}
            disabled={creatingNote}
            title="New note"
            aria-label="New note"
            className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-accent text-btn-ink transition hover:bg-accent-hover active:scale-95 disabled:opacity-60 md:flex cursor-pointer"
          >
            {creatingNote ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Plus className="h-4 w-4" strokeWidth={2.2} />
            )}
          </button>

          {selectedNote && statusLabel && (
            <span
              title={statusLabel}
              aria-label={statusLabel}
              className={`inline-flex shrink-0 items-center justify-center rounded-full p-1 md:hidden ${
                saveStatus === "error"
                  ? "text-red-300"
                  : saveStatus === "dirty"
                    ? "text-amber-300"
                    : saveStatus === "saving"
                      ? "text-accent"
                      : "text-emerald-300"
              }`}
            >
              {saveStatus === "saved" ? (
                <CheckCheck className="h-4 w-4" />
              ) : saveStatus === "dirty" ? (
                <Clock className="h-4 w-4" />
              ) : saveStatus === "saving" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <AlertCircle className="h-4 w-4" />
              )}
            </span>
          )}

          <button
            type="button"
            onClick={onOpenMobileTabSwitcher}
            title="Open tabs"
            aria-label={`${openTabs.length} open tabs`}
            className="flex h-7 min-w-7 shrink-0 items-center justify-center rounded-lg border-[1.5px] border-text-soft/75 px-1 text-[11px] font-semibold leading-none text-text-soft transition hover:border-white hover:text-white md:hidden cursor-pointer"
          >
            {openTabs.length}
          </button>

          {openTabs.length > 0 && (
            <div
              ref={tabStripRef}
              onDragOver={handleTabStripDragOver}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                  stopTabAutoScroll();
                }
              }}
              onDrop={stopTabAutoScroll}
              className="cryptnotes-scroll-x hidden min-w-0 flex-1 items-center gap-1.5 overflow-x-auto md:flex"
            >
              {openTabs.map((tab) => {
                const isActive = tab.id === selectedNote?.id;
                const isDragOver =
                  dragOverTabId === tab.id && dragTabId !== tab.id;
                return (
                  <div
                    key={tab.id}
                    draggable
                    onDragStart={(e) => {
                      setDragTabId(tab.id);
                      e.dataTransfer.effectAllowed = "move";
                      e.dataTransfer.setData("text/plain", tab.id);
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.dataTransfer.dropEffect = "move";
                      if (dragOverTabId !== tab.id) {
                        setDragOverTabId(tab.id);
                      }
                    }}
                    onDragLeave={() => {
                      if (dragOverTabId === tab.id) {
                        setDragOverTabId(null);
                      }
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      const fromId =
                        dragTabId || e.dataTransfer.getData("text/plain");
                      if (fromId && fromId !== tab.id) {
                        onReorderTabs(fromId, tab.id);
                      }
                      setDragTabId(null);
                      setDragOverTabId(null);
                      stopTabAutoScroll();
                    }}
                    onDragEnd={() => {
                      setDragTabId(null);
                      setDragOverTabId(null);
                      stopTabAutoScroll();
                    }}
                    className={`group flex h-8 max-w-[200px] shrink-0 items-center gap-2 rounded-full border px-3 text-xs transition select-none cursor-grab active:cursor-grabbing ${
                      isActive
                        ? "border-accent/40 bg-accent/15 text-foreground"
                        : "border-border-muted bg-bg text-subtle hover:bg-hover-active hover:text-foreground"
                    } ${isDragOver ? "ring-2 ring-accent" : ""} ${
                      dragTabId === tab.id ? "opacity-50" : ""
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectTab(tab)}
                      className="flex min-w-0 flex-1 items-center gap-1.5 text-left cursor-pointer"
                    >
                      <FileText
                        className={`h-3.5 w-3.5 shrink-0 ${
                          isActive ? "text-accent" : "text-faint"
                        }`}
                      />
                      <span className="truncate">{tab.title}</span>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onCloseTab(tab.id);
                      }}
                      aria-label={`Close ${tab.title}`}
                      className="shrink-0 rounded-full p-0.5 text-faint hover:bg-white/10 hover:text-white cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {selectedNote && (
          <div className="flex shrink-0 items-center gap-1">
            {!isSelectedNoteLocked && (
              <>
                <button
                  type="button"
                  onClick={() => editorRef.current?.chain().focus().undo().run()}
                  disabled={!historyState.canUndo}
                  title="Undo (Ctrl+Z)"
                  aria-label="Undo"
                  className="rounded-full p-1.5 text-subtle transition hover:bg-white/10 hover:text-white disabled:opacity-35 disabled:cursor-default cursor-pointer"
                >
                  <Undo2 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => editorRef.current?.chain().focus().redo().run()}
                  disabled={!historyState.canRedo}
                  title="Redo (Ctrl+Y)"
                  aria-label="Redo"
                  className="rounded-full p-1.5 text-subtle transition hover:bg-white/10 hover:text-white disabled:opacity-35 disabled:cursor-default cursor-pointer"
                >
                  <Redo2 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => flushSave()}
                  disabled={saveStatus === "saving" || isEmptyUntitledDraft}
                  title={
                    isEmptyUntitledDraft
                      ? "Add a title or content first"
                      : "Save (Ctrl+S)"
                  }
                  aria-label="Save note"
                  className={`rounded-full p-1.5 transition cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                    saveStatus === "dirty"
                      ? "bg-amber-400/20 text-amber-300"
                      : "text-subtle hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Save className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setSearchOpen((prev) => !prev)}
                  title="Search in note (Ctrl+F)"
                  aria-label="Search in note"
                  aria-pressed={searchOpen}
                  className={`rounded-full p-1.5 transition cursor-pointer ${
                    searchOpen
                      ? "bg-accent/20 text-accent"
                      : "text-subtle hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Search className="h-3.5 w-3.5" />
                </button>
                {(noteLockEnabled || selectedNote.isLocked) && (
                  <button
                    type="button"
                    disabled={isEmptyUntitledDraft}
                    onClick={() => onToggleLockNote(selectedNote)}
                    title={
                      selectedNote.isLocked
                        ? PORTAL_MESSAGES.noteLock.removeLockPermanentTitle
                        : PORTAL_MESSAGES.noteLock.lockNote
                    }
                    aria-label={
                      selectedNote.isLocked
                        ? PORTAL_MESSAGES.noteLock.removeLock
                        : PORTAL_MESSAGES.noteLock.lockNote
                    }
                    className={`rounded-full p-1.5 transition cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                      selectedNote.isLocked
                        ? "bg-accent/20 text-accent hover:bg-accent/30"
                        : "text-subtle hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    {selectedNote.isLocked ? (
                      <Lock className="h-3.5 w-3.5" />
                    ) : (
                      <LockOpen className="h-3.5 w-3.5" />
                    )}
                  </button>
                )}
              </>
            )}

            {!isSelectedNoteLocked && (
              <>
                <button
                  type="button"
                  disabled={isEmptyUntitledDraft}
                  onClick={() =>
                    onPatchNoteFlags(selectedNote, {
                      isReadonly: !selectedNote.isReadonly,
                    })
                  }
                  title={
                    selectedNote.isReadonly
                      ? PORTAL_MESSAGES.common.disableReadOnly
                      : PORTAL_MESSAGES.common.enableReadOnly
                  }
                  aria-label={PORTAL_MESSAGES.common.readOnly}
                  aria-pressed={selectedNote.isReadonly}
                  className={`rounded-full p-1.5 transition cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                    selectedNote.isReadonly
                      ? "bg-accent/20 text-accent"
                      : "text-subtle hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <FilePenLine className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={isEmptyUntitledDraft}
                  onClick={() =>
                    onPatchNoteFlags(selectedNote, {
                      isPinned: !selectedNote.isPinned,
                    })
                  }
                  title={
                    isEmptyUntitledDraft
                      ? "Add a title or content first"
                      : selectedNote.isPinned
                        ? PORTAL_MESSAGES.common.unpin
                        : PORTAL_MESSAGES.common.pin
                  }
                  className={`rounded-full p-1.5 transition cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                    selectedNote.isPinned
                      ? "bg-accent/20 text-accent"
                      : "text-subtle hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Pin className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={isEmptyUntitledDraft}
                  onClick={() =>
                    onPatchNoteFlags(selectedNote, {
                      isFavorite: !selectedNote.isFavorite,
                    })
                  }
                  title={
                    isEmptyUntitledDraft
                      ? "Add a title or content first"
                      : selectedNote.isFavorite
                        ? PORTAL_MESSAGES.common.unfavorite
                        : PORTAL_MESSAGES.common.favorite
                  }
                  className={`rounded-full p-1.5 transition cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                    selectedNote.isFavorite
                      ? "bg-accent/20 text-accent"
                      : "text-subtle hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Star
                    className={`h-3.5 w-3.5 ${
                      selectedNote.isFavorite ? "fill-accent" : ""
                    }`}
                  />
                </button>
                <button
                  type="button"
                  onClick={() => onSoftDeleteNote(selectedNote)}
                  title={PORTAL_MESSAGES.common.delete}
                  className="rounded-full p-1.5 text-subtle transition hover:bg-red-500/15 hover:text-red-300 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </>
            )}
          </div>
        )}
      </header>

      {/* Error banner */}
      {error && (
        <div
          role="alert"
          className="mx-4 mt-3 flex items-center justify-between gap-2 rounded-2xl border border-red-400/25 bg-red-500/15 px-4 py-2.5 text-xs text-red-200 md:mx-6"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            {error}
          </span>
          <button
            type="button"
            onClick={onDismissError}
            className="rounded-full p-0.5 text-red-200/80 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Document Writing Area */}
      <div className="order-1 flex min-h-0 flex-1 flex-col md:order-2">
        {selectedNote ? (
          isSelectedNoteLocked ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-accent/35 bg-accent/15 text-accent">
                <Lock className="h-6 w-6" />
              </div>
              <div className="space-y-1">
                <h2 className="text-base font-semibold text-white">
                  {selectedNote.title}
                </h2>
                <p className="text-xs text-muted">
                  {PORTAL_MESSAGES.noteLock.lockedDescription}
                </p>
              </div>
              <button
                type="button"
                onClick={onUnlockSelectedNote}
                className="rounded-full bg-accent px-5 py-2 text-xs font-semibold text-btn-ink transition hover:bg-accent-hover cursor-pointer"
              >
                {PORTAL_MESSAGES.noteLock.unlockNote}
              </button>
            </div>
          ) : loadingContent ? (
            <div className="flex flex-1 items-center justify-center gap-2 text-sm text-subtle">
              <Loader2 className="h-4 w-4 animate-spin" />
              {PORTAL_MESSAGES.notes.empty.loadingContent}
            </div>
          ) : (
            <NoteEditor
              key={editorKey}
              initialContent={noteContent}
              readOnly={selectedNote.isReadonly}
              onChange={handleContentChange}
              onHistoryChange={setHistoryState}
              editorRef={editorRef}
              searchOpen={searchOpen}
              onCloseSearch={() => setSearchOpen(false)}
              header={
                <div className="flex flex-col gap-2 border-b border-white/10 pb-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:pb-1">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      flushSave();
                    }}
                    className="min-w-0 flex-1"
                  >
                    <input
                      type="text"
                      value={canvasTitle}
                      readOnly={selectedNote.isReadonly}
                      onChange={(e) => {
                        const nextTitle = e.target.value;
                        onCanvasTitleChange(nextTitle);
                        if (!selectedNote.isReadonly) {
                          latestTitleRef.current = {
                            noteId: selectedNote.id,
                            title: nextTitle,
                          };
                          const changed =
                            nextTitle.trim() !== selectedNote.title;
                          isTitleDirtyRef.current = changed;
                          if (changed) {
                            onSaveStatusChange("dirty");
                          } else if (!isDirtyRef.current) {
                            onSaveStatusChange(
                              selectedNote.id === DRAFT_NOTE_ID
                                ? "idle"
                                : "saved"
                            );
                          }
                        }
                      }}
                      placeholder="Note title"
                      className="w-full bg-transparent text-2xl font-semibold tracking-tight text-white placeholder:text-dim outline-none md:text-[28px]"
                    />
                  </form>

                  {/* Inline Notebook Assignment */}
                  <div className="flex shrink-0 items-center gap-2.5 text-xs text-subtle">
                    {selectedNote.isReadonly && (
                      <span className="rounded-full border border-accent/30 bg-accent/15 px-2.5 py-0.5 text-[10px] font-medium text-accent">
                        Read-only
                      </span>
                    )}
                    {savingTitle && (
                      <span className="text-accent">
                        {PORTAL_MESSAGES.common.saving}
                      </span>
                    )}
                    <div ref={notebookMenuRef} className="relative">
                      <button
                        type="button"
                        onClick={() => setNotebookMenuOpen((prev) => !prev)}
                        title="Assign notebook"
                        className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-surface-deep px-3 py-1.5 text-xs text-text-soft transition hover:border-accent/35 hover:bg-hover-active/60 hover:text-white cursor-pointer"
                      >
                        <FolderInput className="h-3.5 w-3.5 shrink-0 text-accent" />
                        <span className="max-w-[140px] truncate">
                          {notebooks.find((n) => n.id === selectedNote.notebookId)
                            ?.name ?? PORTAL_MESSAGES.notes.defaults.noNotebook}
                        </span>
                        <ChevronDown className="h-3 w-3 shrink-0 text-faint" />
                      </button>

                      {notebookMenuOpen && (
                        <div
                          role="menu"
                          className="absolute left-0 right-auto top-full z-40 mt-1.5 w-52 max-w-[calc(100vw-1rem)] overflow-hidden rounded-2xl border border-white/10 bg-surface-elevated p-1 shadow-xl shadow-black/45 sm:left-auto sm:right-0"
                        >
                          <div className="cryptnotes-scroll-y max-h-56 overflow-y-auto space-y-0.5">
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                onMoveNote(selectedNote.id, null);
                                setNotebookMenuOpen(false);
                              }}
                              className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs transition cursor-pointer ${
                                !selectedNote.notebookId
                                  ? "bg-accent/15 font-medium text-foreground"
                                  : "text-text-soft hover:bg-hover-active hover:text-foreground"
                              }`}
                            >
                              <span className="truncate">
                                {PORTAL_MESSAGES.notes.defaults.noNotebook}
                              </span>
                              {!selectedNote.notebookId && (
                                <Check className="h-3.5 w-3.5 shrink-0 text-accent" />
                              )}
                            </button>

                            {notebooks.map((nb) => {
                              const isActive = nb.id === selectedNote.notebookId;
                              return (
                                <button
                                  key={nb.id}
                                  type="button"
                                  role="menuitem"
                                  onClick={() => {
                                    onMoveNote(selectedNote.id, nb.id);
                                    setNotebookMenuOpen(false);
                                  }}
                                  className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs transition cursor-pointer ${
                                    isActive
                                      ? "bg-accent/15 font-medium text-foreground"
                                      : "text-text-soft hover:bg-hover-active hover:text-foreground"
                                  }`}
                                >
                                  <span className="truncate">{nb.name}</span>
                                  {isActive && (
                                    <Check className="h-3.5 w-3.5 shrink-0 text-accent" />
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              }
            />
          )
        ) : (
          <div className="flex min-h-0 flex-1 flex-col items-start justify-center mx-auto max-w-md space-y-3 px-8">
            <p className="text-sm text-subtle">
              {PORTAL_MESSAGES.notes.empty.selectOrCreateHint}
            </p>
            <button
              type="button"
              onClick={onCreateNote}
              disabled={creatingNote}
              className="inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-xs font-semibold text-btn-ink transition hover:bg-accent-hover disabled:opacity-60 cursor-pointer"
            >
              <Plus className="h-4 w-4" strokeWidth={2.2} />
              {PORTAL_MESSAGES.notes.empty.newNote}
            </button>
          </div>
        )}
      </div>

      {/* Mobile Floating Back-to-Notes Button */}
      {selectedNote && (
        <button
          type="button"
          onClick={onCloseNote}
          title="Back to notes"
          aria-label="Back to notes"
          className="absolute bottom-[104px] right-4 z-30 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/15 bg-rail/95 text-text-soft shadow-lg shadow-black/40 backdrop-blur-sm transition hover:bg-hover-active hover:text-white active:scale-95 md:hidden cursor-pointer"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
      )}

      {/* Bottom Status Bar (desktop only) */}
      <footer className="order-3 hidden h-7 z-100 shrink-0 items-center justify-between border-t border-white/10 bg-rail px-3 text-[11px] text-faint md:flex">
        <div className="flex items-center gap-1.5">
          {selectedNote && statusLabel && (
            <span
              title={statusLabel}
              aria-label={statusLabel}
              className={`inline-flex items-center justify-center rounded p-1 ${
                saveStatus === "error"
                  ? "text-red-300"
                  : saveStatus === "dirty"
                    ? "text-amber-300"
                    : saveStatus === "saving"
                      ? "text-accent"
                      : "text-emerald-300"
              }`}
            >
              {saveStatus === "saved" ? (
                <CheckCheck className="h-3.5 w-3.5" />
              ) : saveStatus === "dirty" ? (
                <Clock className="h-3.5 w-3.5" />
              ) : saveStatus === "saving" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <AlertCircle className="h-3.5 w-3.5" />
              )}
            </span>
          )}
          <button
            type="button"
            onClick={onToggleFullscreen}
            title={
              isFullscreen
                ? "Exit fullscreen focus mode"
                : "Fullscreen (hide all sidebars)"
            }
            aria-label={
              isFullscreen
                ? "Exit fullscreen"
                : "Enter fullscreen and hide all sidebars"
            }
            aria-pressed={isFullscreen}
            className={`rounded p-1 transition cursor-pointer ${
              isFullscreen
                ? "bg-white/10 text-accent"
                : "text-faint hover:bg-white/10 hover:text-white"
            }`}
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
        <div className="flex min-w-0 items-center gap-3">
          {selectedNote && (
            <>
              <span className="truncate">
                {notebooks.find((n) => n.id === selectedNote.notebookId)
                  ?.name ?? PORTAL_MESSAGES.notes.defaults.noNotebook}
              </span>
              <span className="hidden sm:inline">
                {new Date(selectedNote.updatedAt).toLocaleString()}
              </span>
            </>
          )}
        </div>
      </footer>
    </main>
  );
}
