"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { JSONContent } from "@tiptap/react";
import { Lock } from "lucide-react";
import { AuthLoader } from "@/components/AuthLoader";
import { useCrypto } from "@/libs/crypto-context";
import { useTheme } from "@/libs/theme-context";
import { decryptText, encryptText } from "@/libs/crypto-client";
import {
  clearEncryptedDraftsForUser,
  deleteEncryptedDraft,
  loadEncryptedDraftsForUser,
  saveEncryptedDraft,
} from "@/libs/draft-store";
import type {
  ApiNote,
  ApiNoteBlock,
  ApiNotebook,
  DecryptedNote,
  DecryptedNotebook,
  NavView,
  SaveStatus,
  ThemeMode,
  UserPreferencesDto,
} from "./models";
import {
  DRAFT_NOTE_ID,
  decryptNoteRow,
  decryptNotebookRow,
  formatDefaultNoteTitle,
  isTipTapContentEmpty,
  sortNotebooks,
  sortNotes,
} from "./utils";
import { IconRail } from "./IconRail";
import { DEFAULT_SIDEBAR_WIDTH, ListSidebar } from "./ListSidebar";
import { EditorPane } from "./EditorPane";
import { SettingsModal } from "./SettingsModal";
import { AppLockScreen } from "./AppLockScreen";
import { MobileTabSwitcher } from "./MobileTabSwitcher";
import { ConfirmModal } from "@/components/ConfirmModal";
import { PORTAL_MESSAGES } from "@/libs/messages/portal";

const LOCK_SYNC_CHANNEL = "cryptnotes_lock_sync";

function extractNotePreview(content: JSONContent | null): string {
  if (!content) return "";
  const parts: string[] = [];
  function walk(node: JSONContent) {
    if (parts.join(" ").length > 160) return;
    if (node.type === "text" && node.text) {
      parts.push(node.text);
    }
    if (Array.isArray(node.content)) {
      for (const child of node.content) walk(child);
    }
  }
  walk(content);
  return parts.join(" ").replace(/\s+/g, " ").trim().slice(0, 140);
}

function broadcastLockEvent(
  event:
    | { type: "NOTE_LOCKED"; noteId: string }
    | { type: "NOTE_LOCK_REMOVED"; noteId: string }
    | { type: "LOCK_ALL_NOTES" }
) {
  if (typeof window === "undefined" || !("BroadcastChannel" in window)) return;
  try {
    const channel = new BroadcastChannel(LOCK_SYNC_CHANNEL);
    channel.postMessage(event);
    channel.close();
  } catch {
    // BroadcastChannel unavailable
  }
}

export default function NotesPage() {
  const router = useRouter();
  const { user, masterKey, isUnlocked, isRestoring, logout } = useCrypto();

  const [navView, setNavView] = useState<NavView>("all");
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isFocusMode, setIsFocusMode] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    function handleFullscreenChange() {
      const active = Boolean(document.fullscreenElement);
      setIsFullscreen(active);
      if (!active) {
        setIsFocusMode(false);
      }
    }
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () =>
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, []);

  async function handleToggleFullscreen() {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFocusMode(true);
      } else {
        await document.exitFullscreen();
        setIsFocusMode(false);
      }
    } catch {
      setIsFocusMode((prev) => !prev);
    }
  }
  const [sidebarWidth, setSidebarWidth] = useState(DEFAULT_SIDEBAR_WIDTH);
  const [searchQuery, setSearchQuery] = useState("");

  const [notebooks, setNotebooks] = useState<DecryptedNotebook[]>([]);
  const [trashedNotebooks, setTrashedNotebooks] = useState<DecryptedNotebook[]>([]);
  const [selectedNotebookId, setSelectedNotebookId] = useState<string | null>(null);
  const [notes, setNotes] = useState<DecryptedNote[]>([]);
  const [trashedNotes, setTrashedNotes] = useState<DecryptedNote[]>([]);
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);
  const selectedNoteIdRef = useRef<string | null>(null);
  useEffect(() => {
    selectedNoteIdRef.current = selectedNoteId;
  }, [selectedNoteId]);
  const [openTabIds, setOpenTabIds] = useState<string[]>([]);
  const [draftNote, setDraftNote] = useState<DecryptedNote | null>(null);
  const draftNoteRef = useRef<DecryptedNote | null>(null);
  const persistDraftPromiseRef = useRef<Promise<DecryptedNote | null> | null>(
    null
  );
  const [editorSessionKey, setEditorSessionKey] = useState("none");
  const skipNextContentLoadRef = useRef(false);

  const [loadingWorkspace, setLoadingWorkspace] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const creatingNote = false;
  const [canvasTitle, setCanvasTitle] = useState("");
  const canvasTitleRef = useRef(canvasTitle);
  const [savingTitle, setSavingTitle] = useState(false);

  useEffect(() => {
    canvasTitleRef.current = canvasTitle;
  }, [canvasTitle]);

  const [loadingContent, setLoadingContent] = useState(false);
  const [noteContent, setNoteContent] = useState<JSONContent | null>(null);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const activeTextBlockIdRef = useRef<string | null>(null);

  const [pendingDelete, setPendingDelete] = useState<
    | { kind: "note"; item: DecryptedNote }
    | { kind: "note-permanent"; item: DecryptedNote }
    | { kind: "notebook-trash"; item: DecryptedNotebook }
    | { kind: "notebook-permanent"; item: DecryptedNotebook }
    | { kind: "empty-bin" }
    | null
  >(null);
  const [affectLinkedNotes, setAffectLinkedNotes] = useState(false);
  const [confirmLoading, setConfirmLoading] = useState(false);

  // Settings, App Lock, Note Lock, and mobile tab switcher state
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [mobileTabSwitcherOpen, setMobileTabSwitcherOpen] = useState(false);
  const [isEditorClosing, setIsEditorClosing] = useState(false);
  const [animateListBackIn, setAnimateListBackIn] = useState(false);
  const editorCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const listBackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mobileBackStateRef = useRef({
    isMobileMenuOpen: false,
    mobileTabSwitcherOpen: false,
    settingsOpen: false,
    selectedNoteId: null as string | null,
    selectedNotebookId: null as string | null,
    navView: "all" as NavView,
  });
  const [tabPreviews, setTabPreviews] = useState<Record<string, string>>({});
  const tabsLoadedFromDbRef = useRef(false);
  const [preferences, setPreferences] = useState<UserPreferencesDto>({
    appLockEnabled: false,
    hasAppLockPassword: false,
    noteLockEnabled: false,
    noteLockMode: "shared",
    hasSharedNoteLockPassword: false,
    openTabIds: [],
    theme: "system",
  });
  const { setTheme } = useTheme();
  const [isAppLocked, setIsAppLocked] = useState(false);
  const [unlockedNoteIds, setUnlockedNoteIds] = useState<Set<string>>(
    () => new Set()
  );
  const [noteLockModal, setNoteLockModal] = useState<
    | null
    | { kind: "set-per-note"; note: DecryptedNote }
    | { kind: "unlock"; note: DecryptedNote }
    | { kind: "remove"; note: DecryptedNote }
  >(null);
  const [noteLockPwd1, setNoteLockPwd1] = useState("");
  const [noteLockPwd2, setNoteLockPwd2] = useState("");
  const [noteLockError, setNoteLockError] = useState<string | null>(null);
  const [noteLockLoading, setNoteLockLoading] = useState(false);

  const loadWorkspace = useCallback(async (key: CryptoKey) => {
    const [nbRes, trashedNbRes, notesRes, trashedRes, prefsRes] =
      await Promise.all([
        fetch("/api/notebooks", { cache: "no-store" }),
        fetch("/api/notebooks?trashed=true", { cache: "no-store" }),
        fetch("/api/notes", { cache: "no-store" }),
        fetch("/api/notes?trashed=true", { cache: "no-store" }),
        fetch("/api/preferences", { cache: "no-store" }),
      ]);

    if (!nbRes.ok || !trashedNbRes.ok || !notesRes.ok || !trashedRes.ok) {
      throw new Error(PORTAL_MESSAGES.notes.errors.loadWorkspace);
    }

    const nbData = (await nbRes.json()) as { notebooks: ApiNotebook[] };
    const trashedNbData = (await trashedNbRes.json()) as { notebooks: ApiNotebook[] };
    const notesData = (await notesRes.json()) as { notes: ApiNote[] };
    const trashedData = (await trashedRes.json()) as { notes: ApiNote[] };
    const prefsData = prefsRes.ok
      ? ((await prefsRes.json()) as { preferences: UserPreferencesDto })
      : null;

    const [
      decryptedNotebooks,
      decryptedTrashedNotebooks,
      decryptedNotes,
      decryptedTrashed,
    ] = await Promise.all([
      Promise.all(nbData.notebooks.map((row) => decryptNotebookRow(row, key))),
      Promise.all(
        trashedNbData.notebooks.map((row) => decryptNotebookRow(row, key))
      ),
      Promise.all(
        notesData.notes
          .filter((row) => row.deletedAt == null)
          .map((row) => decryptNoteRow(row, key))
      ),
      Promise.all(
        trashedData.notes
          .filter((row) => row.deletedAt != null)
          .map((row) => decryptNoteRow(row, key))
      ),
    ]);

    return {
      notebooks: sortNotebooks(decryptedNotebooks),
      trashedNotebooks: sortNotebooks(decryptedTrashedNotebooks),
      notes: sortNotes(decryptedNotes),
      trashedNotes: sortNotes(decryptedTrashed),
      preferences: prefsData?.preferences ?? null,
    };
  }, []);

  // Flush any encrypted drafts saved in IndexedDB (e.g. from a large note whose
  // save was interrupted by a page refresh or browser close), then delete them.
  const flushPendingEncryptedDrafts = useCallback(async (userId: string) => {
    try {
      const pending = await loadEncryptedDraftsForUser(userId);
      if (pending.length === 0) return;

      for (const draft of pending) {
        try {
          const res = await fetch(
            `/api/notes/${encodeURIComponent(draft.noteId)}/blocks`,
            {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                blockId: draft.blockId,
                type: "text",
                position: 0,
                contentCiphertext: draft.contentCiphertext,
                contentNonce: draft.contentNonce,
              }),
            }
          );

          if (res.ok) {
            const data = (await res.json()) as { noteUpdatedAt?: string };
            await deleteEncryptedDraft(userId, draft.noteId);
            if (data.noteUpdatedAt) {
              setNotes((prev) =>
                sortNotes(
                  prev.map((n) =>
                    n.id === draft.noteId
                      ? { ...n, updatedAt: data.noteUpdatedAt! }
                      : n
                  )
                )
              );
            }
          } else if (res.status === 404) {
            // Note was deleted on the server — drop the orphaned draft
            await deleteEncryptedDraft(userId, draft.noteId);
          }
        } catch {
          // Keep draft in IndexedDB to retry on next load
        }
      }
    } catch {
      // IndexedDB unavailable
    }
  }, []);

  useEffect(() => {
    if (!masterKey) return;
    let active = true;

    Promise.resolve()
      .then(async () => {
        if (active) setLoadingWorkspace(true);
        if (user?.id) {
          await flushPendingEncryptedDrafts(user.id);
        }
        return loadWorkspace(masterKey);
      })
      .then((result) => {
        if (!active) return;
        setNotebooks(result.notebooks);
        setTrashedNotebooks(result.trashedNotebooks);
        setNotes(result.notes);
        setTrashedNotes(result.trashedNotes);
        if (result.preferences) {
          setPreferences(result.preferences);
          setTheme(result.preferences.theme ?? "system");
          if (result.preferences.appLockEnabled) {
            setIsAppLocked(true);
          }
          const validIds = new Set([
            ...result.notes.map((n) => n.id),
            ...result.trashedNotes.map((n) => n.id),
          ]);
          const restoredTabs = (result.preferences.openTabIds ?? []).filter(
            (id) => validIds.has(id)
          );
          if (restoredTabs.length > 0) {
            setOpenTabIds(restoredTabs);
          }
        }
        tabsLoadedFromDbRef.current = true;
      })
      .catch((err) => {
        if (!active) return;
        setError( err instanceof Error ? err.message : PORTAL_MESSAGES.notes.errors.loadWorkspace );
      })
      .finally(() => {
        if (active) setLoadingWorkspace(false);
      });

    return () => {
      active = false;
    };
  }, [masterKey, user?.id, loadWorkspace, flushPendingEncryptedDrafts, setTheme]);

  const openTabs = useMemo(() => {
    const noteMap = new Map<string, DecryptedNote>();
    for (const n of notes) noteMap.set(n.id, n);
    for (const n of trashedNotes) noteMap.set(n.id, n);
    const result: DecryptedNote[] = [];
    for (const id of openTabIds) {
      if (id === DRAFT_NOTE_ID && draftNote) {
        result.push(draftNote);
      } else {
        const found = noteMap.get(id);
        if (found) result.push(found);
      }
    }
    return result;
  }, [openTabIds, notes, trashedNotes, draftNote]);

  const selectedNotebook = notebooks.find((nb) => nb.id === selectedNotebookId) ?? null;
  const isSelectedNoteTrashed =
    selectedNoteId !== null &&
    !notes.some((n) => n.id === selectedNoteId) &&
    trashedNotes.some((n) => n.id === selectedNoteId);
  const rawSelectedNote =
    selectedNoteId === DRAFT_NOTE_ID
      ? draftNote
      : (notes.find((n) => n.id === selectedNoteId) ??
        trashedNotes.find((n) => n.id === selectedNoteId) ??
        null);
  const selectedNote =
    rawSelectedNote && isSelectedNoteTrashed
      ? { ...rawSelectedNote, isReadonly: true }
      : rawSelectedNote;

  const noteCountByNotebook = useMemo(() => {
    const map = new Map<string, number>();
    for (const note of notes) {
      if (note.notebookId) {
        map.set(note.notebookId, (map.get(note.notebookId) ?? 0) + 1);
      }
    }
    return map;
  }, [notes]);

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notes.filter((n) => {
      if (navView === "favorites" && !n.isFavorite) return false;
      if (navView === "notebooks" && selectedNotebookId) {
        if (n.notebookId !== selectedNotebookId) return false;
      }
      if (q && !n.title.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [notes, navView, selectedNotebookId, searchQuery]);

  const pinnedNotes = useMemo(() => filteredNotes.filter((n) => n.isPinned), [filteredNotes]);
  const regularNotes = useMemo(() => filteredNotes.filter((n) => !n.isPinned), [filteredNotes]);

  const filteredNotebooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return notebooks;
    return notebooks.filter((nb) => nb.name.toLowerCase().includes(q));
  }, [notebooks, searchQuery]);

  const filteredTrashedNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return trashedNotes;
    return trashedNotes.filter((n) => n.title.toLowerCase().includes(q));
  }, [trashedNotes, searchQuery]);

  const filteredTrashedNotebooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return trashedNotebooks;
    return trashedNotebooks.filter((nb) => nb.name.toLowerCase().includes(q));
  }, [trashedNotebooks, searchQuery]);

  // Lock the app and re-lock all temporarily unlocked notes when switching browser
  // tabs, minimizing, closing, or navigating/tampering with the URL.
  useEffect(() => {
    function lockAllLocal() {
      setUnlockedNoteIds((prev) => (prev.size === 0 ? prev : new Set()));
      if (preferences.appLockEnabled) {
        setIsAppLocked(true);
      }
    }

    function handleVisibilityChange() {
      if (document.hidden) {
        lockAllLocal();
      }
    }

    window.addEventListener("pagehide", lockAllLocal);
    window.addEventListener("beforeunload", lockAllLocal);
    window.addEventListener("popstate", lockAllLocal);
    window.addEventListener("hashchange", lockAllLocal);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      window.removeEventListener("pagehide", lockAllLocal);
      window.removeEventListener("beforeunload", lockAllLocal);
      window.removeEventListener("popstate", lockAllLocal);
      window.removeEventListener("hashchange", lockAllLocal);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [preferences.appLockEnabled]);

  // Sync note lock/unlock events across browser tabs
  useEffect(() => {
    if (typeof window === "undefined" || !("BroadcastChannel" in window)) return;
    const channel = new BroadcastChannel(LOCK_SYNC_CHANNEL);

    channel.onmessage = (e: MessageEvent) => {
      const msg = e.data as
        | { type: "NOTE_LOCKED"; noteId?: string }
        | { type: "NOTE_LOCK_REMOVED"; noteId?: string }
        | { type: "LOCK_ALL_NOTES" }
        | null;
      if (!msg) return;

      if (msg.type === "LOCK_ALL_NOTES") {
        setUnlockedNoteIds(new Set());
        setNoteContent(null);
      } else if (msg.type === "NOTE_LOCKED" && msg.noteId) {
        const targetId = msg.noteId;
        setNotes((prev) =>
          prev.map((n) => (n.id === targetId ? { ...n, isLocked: true } : n))
        );
        setUnlockedNoteIds((prev) => {
          const next = new Set(prev);
          next.delete(targetId);
          return next;
        });
        if (selectedNoteId === targetId) {
          setNoteContent(null);
        }
      } else if (msg.type === "NOTE_LOCK_REMOVED" && msg.noteId) {
        const targetId = msg.noteId;
        setNotes((prev) =>
          prev.map((n) => (n.id === targetId ? { ...n, isLocked: false } : n))
        );
        setUnlockedNoteIds((prev) => {
          const next = new Set(prev);
          next.delete(targetId);
          return next;
        });
      }
    };

    return () => channel.close();
  }, [selectedNoteId]);

  // Persist open tab order to DB (debounced so drag-reordering doesn't spam API)
  useEffect(() => {
    if (!tabsLoadedFromDbRef.current || !masterKey) return;
    const persistableIds = openTabIds.filter((id) => id !== DRAFT_NOTE_ID);

    const timer = setTimeout(() => {
      fetch("/api/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ openTabIds: persistableIds }),
      }).catch(() => {
        // Ignore transient network errors for tab order persistence
      });
    }, 300);

    return () => clearTimeout(timer);
  }, [openTabIds, masterKey]);

  const isSelectedNoteLocked = Boolean(
    selectedNote?.isLocked && !unlockedNoteIds.has(selectedNote.id)
  );

  // Load and decrypt the selected note's primary text block
  useEffect(() => {
    if (!masterKey || !selectedNoteId || selectedNoteId === DRAFT_NOTE_ID) return;
    if (isSelectedNoteLocked) return;
    if (skipNextContentLoadRef.current) {
      skipNextContentLoadRef.current = false;
      return;
    }
    let active = true;

    Promise.resolve()
      .then(async () => {
        if (active) {
          setLoadingContent(true);
          setSaveStatus("idle");
        }
        const res = await fetch(
          `/api/notes/${encodeURIComponent(selectedNoteId)}/blocks`,
          { cache: "no-store" }
        );
        if (!res.ok) {
          throw new Error(PORTAL_MESSAGES.notes.errors.loadContent);
        }
        const data = (await res.json()) as { blocks: ApiNoteBlock[] };
        const textBlock = data.blocks.find((b) => b.type === "text") ?? null;

        if (!textBlock) {
          return { blockId: null, content: null as JSONContent | null };
        }

        const plaintext = await decryptText(
          {
            ciphertext: textBlock.contentCiphertext,
            nonce: textBlock.contentNonce,
          },
          masterKey
        );
        return {
          blockId: textBlock.id,
          content: JSON.parse(plaintext) as JSONContent,
        };
      })
      .then((result) => {
        if (!active) return;
        activeTextBlockIdRef.current = result.blockId;
        setNoteContent(result.content);
        const snippet = extractNotePreview(result.content);
        if (selectedNoteId) {
          setTabPreviews((prev) => ({ ...prev, [selectedNoteId]: snippet }));
        }
      })
      .catch((err) => {
        if (!active) return;
        activeTextBlockIdRef.current = null;
        setNoteContent(null);
        setError(
          err instanceof Error
            ? err.message
            : PORTAL_MESSAGES.notes.errors.loadContent
        );
      })
      .finally(() => {
        if (active) setLoadingContent(false);
      });

    return () => {
      active = false;
    };
  }, [masterKey, selectedNoteId, isSelectedNoteLocked]);

  function selectNote(note: DecryptedNote | null) {
    // Re-lock the previously open note when switching tabs inside CryptNotes
    if (selectedNoteId && selectedNoteId !== note?.id) {
      setUnlockedNoteIds((prev) => {
        if (!prev.has(selectedNoteId)) return prev;
        const next = new Set(prev);
        next.delete(selectedNoteId);
        return next;
      });
    }
    if (note?.id !== DRAFT_NOTE_ID) {
      setDraftNote(null);
      draftNoteRef.current = null;
      setOpenTabIds((prev) => prev.filter((id) => id !== DRAFT_NOTE_ID));
    }
    if (note) {
      setOpenTabIds((prev) =>
        prev.includes(note.id) ? prev : [...prev, note.id]
      );
      if (
        typeof window !== "undefined" &&
        window.innerWidth < 768 &&
        !selectedNoteId
      ) {
        window.history.pushState({ cnLayer: "note" }, "");
      }
    }
    if (editorCloseTimerRef.current) {
      clearTimeout(editorCloseTimerRef.current);
      editorCloseTimerRef.current = null;
    }
    setIsEditorClosing(false);
    setSelectedNoteId(note?.id ?? null);
    setCanvasTitle(note?.title ?? "");
    activeTextBlockIdRef.current = null;
    setNoteContent(null);
    setLoadingContent(Boolean(note && note.id !== DRAFT_NOTE_ID));
    setSaveStatus("idle");
    setEditorSessionKey(
      note ? (note.id === DRAFT_NOTE_ID ? `draft-${Date.now()}` : note.id) : "none"
    );
  }

  function handleCloseTab(tabId: string) {
    setOpenTabIds((prev) => {
      const idx = prev.indexOf(tabId);
      if (idx === -1) return prev;
      const next = prev.filter((id) => id !== tabId);

      if (selectedNoteId === tabId) {
        const fallbackId = next[idx] ?? next[idx - 1] ?? null;
        if (fallbackId) {
          const fallbackNote =
            fallbackId === DRAFT_NOTE_ID
              ? draftNoteRef.current
              : notes.find((n) => n.id === fallbackId) ?? null;
          setSelectedNoteId(fallbackNote?.id ?? null);
          setCanvasTitle(fallbackNote?.title ?? "");
          activeTextBlockIdRef.current = null;
          setNoteContent(null);
          setLoadingContent(
            Boolean(fallbackNote && fallbackNote.id !== DRAFT_NOTE_ID)
          );
          setSaveStatus("idle");
          setEditorSessionKey(
            fallbackNote
              ? fallbackNote.id === DRAFT_NOTE_ID
                ? `draft-${Date.now()}`
                : fallbackNote.id
              : "none"
          );
        } else {
          setDraftNote(null);
          draftNoteRef.current = null;
          setSelectedNoteId(null);
          setCanvasTitle("");
          activeTextBlockIdRef.current = null;
          setNoteContent(null);
          setSaveStatus("idle");
          setEditorSessionKey("none");
        }
      }
      return next;
    });
  }

  function handleReorderTabs(fromId: string, toId: string) {
    if (fromId === toId) return;
    setOpenTabIds((prev) => {
      const fromIdx = prev.indexOf(fromId);
      const toIdx = prev.indexOf(toId);
      if (fromIdx === -1 || toIdx === -1) return prev;
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    });
  }

  const triggerListBackIn = useCallback(() => {
    setAnimateListBackIn(true);
    if (listBackTimerRef.current) clearTimeout(listBackTimerRef.current);
    listBackTimerRef.current = setTimeout(() => {
      setAnimateListBackIn(false);
    }, 280);
  }, []);

  const closeNoteWithSlide = useCallback(() => {
    const clearSelectedNote = () => {
      setDraftNote(null);
      draftNoteRef.current = null;
      setSelectedNoteId(null);
      setCanvasTitle("");
      activeTextBlockIdRef.current = null;
      setNoteContent(null);
      setSaveStatus("idle");
      setEditorSessionKey("none");
    };

    if (typeof window !== "undefined" && window.innerWidth >= 768) {
      clearSelectedNote();
      return;
    }
    if (editorCloseTimerRef.current) return;
    setIsEditorClosing(true);
    editorCloseTimerRef.current = setTimeout(() => {
      editorCloseTimerRef.current = null;
      setIsEditorClosing(false);
      triggerListBackIn();
      clearSelectedNote();
    }, 220);
  }, [triggerListBackIn]);

  // Keep latest mobile navigation state for hardware/gesture Back (popstate)
  useEffect(() => {
    mobileBackStateRef.current = {
      isMobileMenuOpen,
      mobileTabSwitcherOpen,
      settingsOpen,
      selectedNoteId,
      selectedNotebookId,
      navView,
    };
  }, [
    isMobileMenuOpen,
    mobileTabSwitcherOpen,
    settingsOpen,
    selectedNoteId,
    selectedNotebookId,
    navView,
  ]);

  useEffect(() => {
    function handlePopState() {
      if (window.innerWidth >= 768) return;
      const state = mobileBackStateRef.current;

      if (state.isMobileMenuOpen) {
        setIsMobileMenuOpen(false);
      } else if (state.mobileTabSwitcherOpen) {
        setMobileTabSwitcherOpen(false);
      } else if (state.settingsOpen) {
        setSettingsOpen(false);
      } else if (state.selectedNoteId) {
        closeNoteWithSlide();
      } else if (state.selectedNotebookId) {
        triggerListBackIn();
        setSelectedNotebookId(null);
      } else if (state.navView !== "all") {
        triggerListBackIn();
        setNavView("all");
      }
    }

    window.addEventListener("popstate", handlePopState);
    return () => {
      window.removeEventListener("popstate", handlePopState);
      if (editorCloseTimerRef.current) clearTimeout(editorCloseTimerRef.current);
      if (listBackTimerRef.current) clearTimeout(listBackTimerRef.current);
    };
  }, [closeNoteWithSlide, triggerListBackIn]);

  function handleSelectView(view: NavView) {
    if (
      typeof window !== "undefined" &&
      window.innerWidth < 768 &&
      view !== navView &&
      view !== "all"
    ) {
      window.history.pushState({ cnLayer: `view-${view}` }, "");
    }
    setNavView(view);
    if (view !== "notebooks") {
      setSelectedNotebookId(null);
    }
  }

  async function handleCreateNotebook( name: string, description: string ): Promise<boolean> {
    if (!masterKey) return false;
    const trimmedName = name.trim();
    const trimmedDesc = description.trim();
    if (!trimmedName) return false;

    setError(null);
    try {
      const encName = await encryptText(trimmedName, masterKey);
      const encDesc = trimmedDesc ? await encryptText(trimmedDesc, masterKey) : null;

      const res = await fetch("/api/notebooks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nameCiphertext: encName.ciphertext,
          nameNonce: encName.nonce,
          descriptionCiphertext: encDesc?.ciphertext ?? null,
          descriptionNonce: encDesc?.nonce ?? null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || PORTAL_MESSAGES.notes.errors.createNotebook);
        return false;
      }

      const decrypted = await decryptNotebookRow(data.notebook, masterKey);
      setNotebooks((prev) => sortNotebooks([...prev, decrypted]));
      return true;
    } catch {
      setError(PORTAL_MESSAGES.notes.errors.createNotebook);
      return false;
    }
  }

  async function handleRenameNotebook( notebookId: string, name: string ): Promise<boolean> {
    if (!masterKey) return false;
    const trimmedName = name.trim();
    if (!trimmedName) return false;

    setError(null);
    try {
      const encName = await encryptText(trimmedName, masterKey);
      const res = await fetch(`/api/notebooks/${notebookId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nameCiphertext: encName.ciphertext,
          nameNonce: encName.nonce,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || PORTAL_MESSAGES.notes.errors.renameNotebook);
        return false;
      }

      const decrypted = await decryptNotebookRow(data.notebook, masterKey);
      setNotebooks((prev) =>
        sortNotebooks(
          prev.map((nb) => (nb.id === notebookId ? decrypted : nb))
        )
      );
      return true;
    } catch {
      setError(PORTAL_MESSAGES.notes.errors.renameNotebook);
      return false;
    }
  }

  async function handleTogglePinNotebook(nb: DecryptedNotebook) {
    setError(null);
    try {
      const res = await fetch(`/api/notebooks/${nb.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPinned: !nb.isPinned }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || PORTAL_MESSAGES.notes.errors.updateNotebook);
        return;
      }
      setNotebooks((prev) =>
        sortNotebooks(
          prev.map((item) =>
            item.id === nb.id ? { ...item, isPinned: !nb.isPinned } : item
          )
        )
      );
    } catch {
      setError(PORTAL_MESSAGES.notes.errors.updateNotebook);
    }
  }

  function handleAddNoteToNotebook(notebookId: string) {
    if (!masterKey) return;
    setError(null);
    setNavView("notebooks");
    setSelectedNotebookId(notebookId);

    const now = new Date();
    const draft: DecryptedNote = {
      id: DRAFT_NOTE_ID,
      notebookId,
      title: formatDefaultNoteTitle(now),
      isFavorite: false,
      isPinned: false,
      isArchived: false,
      isReadonly: false,
      isLocked: false,
      position: 0,
      updatedAt: now.toISOString(),
    };

    setDraftNote(draft);
    draftNoteRef.current = draft;
    selectNote(draft);
  }

  function requestSoftDeleteNotebook(nb: DecryptedNotebook) {
    setAffectLinkedNotes(false);
    setPendingDelete({ kind: "notebook-trash", item: nb });
  }

  async function executeSoftDeleteNotebook(
    nb: DecryptedNotebook,
    trashLinkedNotes: boolean
  ) {
    setError(null);
    try {
      const res = await fetch(`/api/notebooks/${nb.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deletedAt: new Date().toISOString(),
          trashLinkedNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || PORTAL_MESSAGES.notes.errors.deleteNotebook);
        return;
      }

      setNotebooks((prev) => prev.filter((item) => item.id !== nb.id));
      setTrashedNotebooks((prev) =>
        sortNotebooks([nb, ...prev.filter((item) => item.id !== nb.id)])
      );
      if (selectedNotebookId === nb.id) {
        setSelectedNotebookId(null);
      }

      if (trashLinkedNotes) {
        const linked = notes.filter((n) => n.notebookId === nb.id);
        if (linked.length > 0) {
          const linkedIds = new Set(linked.map((n) => n.id));
          setNotes((prev) => prev.filter((n) => !linkedIds.has(n.id)));
          setTrashedNotes((prev) =>
            sortNotes([
              ...linked,
              ...prev.filter((n) => !linkedIds.has(n.id)),
            ])
          );
          if (selectedNoteId && linkedIds.has(selectedNoteId)) {
            handleCloseTab(selectedNoteId);
          }
        }
      }
    } catch {
      setError(PORTAL_MESSAGES.notes.errors.deleteNotebook);
    }
  }

  async function handleRestoreNotebook(nb: DecryptedNotebook) {
    setError(null);
    try {
      const res = await fetch(`/api/notebooks/${nb.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deletedAt: null }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || PORTAL_MESSAGES.notes.errors.updateNotebook);
        return;
      }

      setTrashedNotebooks((prev) => prev.filter((item) => item.id !== nb.id));
      setNotebooks((prev) =>
        sortNotebooks([nb, ...prev.filter((item) => item.id !== nb.id)])
      );
    } catch {
      setError(PORTAL_MESSAGES.notes.errors.updateNotebook);
    }
  }

  function requestPermanentDeleteNotebook(nb: DecryptedNotebook) {
    setAffectLinkedNotes(false);
    setPendingDelete({ kind: "notebook-permanent", item: nb });
  }

  async function executePermanentDeleteNotebook(
    nb: DecryptedNotebook,
    deleteLinkedNotes: boolean
  ) {
    setError(null);
    try {
      const notesAction = deleteLinkedNotes ? "delete" : "unassign";
      const res = await fetch(
        `/api/notebooks/${nb.id}?notesAction=${notesAction}`,
        { method: "DELETE" }
      );
      const data = await res.json();

      if (res.status === 409) {
        setError(
          data.error || PORTAL_MESSAGES.notes.errors.deleteNotebookRestricted
        );
        return;
      }

      if (!res.ok) {
        setError(data.error || PORTAL_MESSAGES.notes.errors.deleteNotebook);
        return;
      }

      setNotebooks((prev) => prev.filter((item) => item.id !== nb.id));
      setTrashedNotebooks((prev) => prev.filter((item) => item.id !== nb.id));
      if (selectedNotebookId === nb.id) {
        setSelectedNotebookId(null);
      }

      if (deleteLinkedNotes) {
        const linkedIds = new Set([
          ...notes.filter((n) => n.notebookId === nb.id).map((n) => n.id),
          ...trashedNotes
            .filter((n) => n.notebookId === nb.id)
            .map((n) => n.id),
        ]);
        setNotes((prev) => prev.filter((n) => n.notebookId !== nb.id));
        setTrashedNotes((prev) => prev.filter((n) => n.notebookId !== nb.id));
        if (selectedNoteId && linkedIds.has(selectedNoteId)) {
          handleCloseTab(selectedNoteId);
        }
      } else {
        setNotes((prev) =>
          prev.map((n) =>
            n.notebookId === nb.id ? { ...n, notebookId: null } : n
          )
        );
        setTrashedNotes((prev) =>
          prev.map((n) =>
            n.notebookId === nb.id ? { ...n, notebookId: null } : n
          )
        );
      }
    } catch {
      setError(PORTAL_MESSAGES.notes.errors.deleteNotebook);
    }
  }

  function handleCreateNote() {
    if (!masterKey) return;
    if (selectedNoteId === DRAFT_NOTE_ID) return;

    setError(null);
    const now = new Date();
    const draft: DecryptedNote = {
      id: DRAFT_NOTE_ID,
      notebookId: navView === "notebooks" ? selectedNotebookId : null,
      title: formatDefaultNoteTitle(now),
      isFavorite: false,
      isPinned: false,
      isArchived: false,
      isReadonly: false,
      isLocked: false,
      position: 0,
      updatedAt: now.toISOString(),
    };

    setDraftNote(draft);
    draftNoteRef.current = draft;
    selectNote(draft);
  }

  const persistDraft = useCallback(
    async (
      titleOverride?: string,
      options?: { keepalive?: boolean }
    ): Promise<DecryptedNote | null> => {
      if (!masterKey) return null;
      if (persistDraftPromiseRef.current) {
        return persistDraftPromiseRef.current;
      }
      const currentDraft = draftNoteRef.current;
      if (!currentDraft) return null;

      const task = (async (): Promise<DecryptedNote | null> => {
        const resolvedTitle =
          titleOverride?.trim() ||
          canvasTitleRef.current.trim() ||
          formatDefaultNoteTitle();

        const encTitle = await encryptText(resolvedTitle, masterKey);
        const body = JSON.stringify({
          notebookId: currentDraft.notebookId,
          titleCiphertext: encTitle.ciphertext,
          titleNonce: encTitle.nonce,
        });

        const res = await fetch("/api/notes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body,
          keepalive: Boolean(options?.keepalive && body.length < 60000),
        });

        const data = await res.json();
        if (!res.ok) {
          setError(data.error || PORTAL_MESSAGES.notes.errors.createNote);
          return null;
        }

        let decrypted = await decryptNoteRow(data.note, masterKey);

        if (currentDraft.isPinned || currentDraft.isFavorite) {
          const patchRes = await fetch(`/api/notes/${decrypted.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              isPinned: currentDraft.isPinned,
              isFavorite: currentDraft.isFavorite,
            }),
            keepalive: Boolean(options?.keepalive),
          });
          if (patchRes.ok) {
            decrypted = {
              ...decrypted,
              isPinned: currentDraft.isPinned,
              isFavorite: currentDraft.isFavorite,
            };
          }
        }

        draftNoteRef.current = null;
        setDraftNote(null);
        setNotes((prev) =>
          sortNotes([decrypted, ...prev.filter((n) => n.id !== decrypted.id)])
        );
        setOpenTabIds((prev) => {
          if (prev.includes(DRAFT_NOTE_ID)) {
            return prev.map((id) => (id === DRAFT_NOTE_ID ? decrypted.id : id));
          }
          return prev.includes(decrypted.id) ? prev : [...prev, decrypted.id];
        });

        if (selectedNoteIdRef.current === DRAFT_NOTE_ID) {
          skipNextContentLoadRef.current = true;
          setSelectedNoteId(decrypted.id);
          setCanvasTitle(decrypted.title);
        }

        return decrypted;
      })();

      persistDraftPromiseRef.current = task;
      try {
        return await task;
      } finally {
        if (persistDraftPromiseRef.current === task) {
          persistDraftPromiseRef.current = null;
        }
      }
    },
    [masterKey]
  );

  async function handleRenameNote( noteId: string, nextTitle: string ): Promise<boolean> {
    if (!masterKey) return false;
    const trimmedName = nextTitle.trim();
    if (!trimmedName) return false;

    if (noteId === DRAFT_NOTE_ID) {
      if (trimmedName === PORTAL_MESSAGES.notes.defaults.untitledNote) {
        return false;
      }
      setSavingTitle(true);
      setError(null);
      try {
        const created = await persistDraft(trimmedName);
        return Boolean(created);
      } catch {
        setError(PORTAL_MESSAGES.notes.errors.createNote);
        return false;
      } finally {
        setSavingTitle(false);
      }
    }

    setSavingTitle(true);
    setError(null);

    try {
      const encTitle = await encryptText(trimmedName, masterKey);
      const res = await fetch(`/api/notes/${noteId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          titleCiphertext: encTitle.ciphertext,
          titleNonce: encTitle.nonce,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || PORTAL_MESSAGES.notes.errors.renameNote);
        return false;
      }

      const decrypted = await decryptNoteRow(data.note, masterKey);
      setNotes((prev) =>
        sortNotes(prev.map((n) => (n.id === noteId ? decrypted : n)))
      );
      if (selectedNoteIdRef.current === noteId) {
        setCanvasTitle(decrypted.title);
      }
      return true;
    } catch {
      setError(PORTAL_MESSAGES.notes.errors.renameNote);
      return false;
    } finally {
      setSavingTitle(false);
    }
  }

  const handleSaveNoteContent = useCallback(
    async (
      noteId: string,
      jsonString: string,
      options?: { keepalive?: boolean }
    ): Promise<boolean> => {
      if (!masterKey) return false;

      let targetNoteId = noteId;
      if (noteId === DRAFT_NOTE_ID) {
        const currentTitle =
          canvasTitleRef.current.trim() || PORTAL_MESSAGES.notes.defaults.untitledNote;
        if (
          isTipTapContentEmpty(jsonString) &&
          currentTitle === PORTAL_MESSAGES.notes.defaults.untitledNote
        ) {
          setSaveStatus("idle");
          return false;
        }

        setSaveStatus("saving");
        try {
          const created = await persistDraft(currentTitle, options);
          if (!created) {
            setSaveStatus("error");
            return false;
          }
          targetNoteId = created.id;
        } catch {
          setSaveStatus("error");
          setError(PORTAL_MESSAGES.notes.errors.createNote);
          return false;
        }
      } else {
        setSaveStatus("saving");
      }

      try {
        const encrypted = await encryptText(jsonString, masterKey);
        const blockId =
          selectedNoteId === targetNoteId
            ? (activeTextBlockIdRef.current ?? undefined)
            : undefined;

        // Await persisting the encrypted draft in IndexedDB before sending so
        // large or interrupted saves are safely backed up even if aborted.
        if (user?.id) {
          try {
            await saveEncryptedDraft({
              userId: user.id,
              noteId: targetNoteId,
              blockId,
              contentCiphertext: encrypted.ciphertext,
              contentNonce: encrypted.nonce,
              updatedAt: new Date().toISOString(),
            });
          } catch {
            // Non-fatal if IndexedDB is unavailable
          }
        }

        const body = JSON.stringify({
          blockId,
          type: "text",
          position: 0,
          contentCiphertext: encrypted.ciphertext,
          contentNonce: encrypted.nonce,
        });

        const res = await fetch(
          `/api/notes/${encodeURIComponent(targetNoteId)}/blocks`,
          {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body,
            keepalive: Boolean(options?.keepalive && body.length < 60000),
          }
        );

        const data = await res.json();
        if (!res.ok) {
          setSaveStatus("error");
          setError(data.error || PORTAL_MESSAGES.notes.errors.saveContent);
          return false;
        }

        if (user?.id) {
          deleteEncryptedDraft(user.id, targetNoteId).catch(() => {
            // Non-fatal if IndexedDB is unavailable
          });
        }

        if (selectedNoteId === targetNoteId && data.block?.id) {
          activeTextBlockIdRef.current = data.block.id;
        }

        if (data.noteUpdatedAt) {
          setNotes((prev) =>
            sortNotes(
              prev.map((n) =>
                n.id === targetNoteId ? { ...n, updatedAt: data.noteUpdatedAt } : n
              )
            )
          );
        }

        setSaveStatus("saved");
        return true;
      } catch {
        setSaveStatus("error");
        setError(PORTAL_MESSAGES.notes.errors.saveContent);
        return false;
      }
    },
    [masterKey, user, persistDraft, selectedNoteId]
  );

  async function handleMoveNote(noteId: string, notebookId: string | null) {
    if (noteId === DRAFT_NOTE_ID) {
      setDraftNote((prev) => {
        const updated = prev ? { ...prev, notebookId } : null;
        draftNoteRef.current = updated;
        return updated;
      });
      return;
    }
    setError(null);
    try {
      const res = await fetch(`/api/notes/${noteId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notebookId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || PORTAL_MESSAGES.notes.errors.moveNote);
        return;
      }
      setNotes((prev) =>
        prev.map((n) => (n.id === noteId ? { ...n, notebookId } : n))
      );
    } catch {
      setError(PORTAL_MESSAGES.notes.errors.moveNote);
    }
  }

  async function handlePatchNoteFlags(
    note: DecryptedNote,
    patch: { isPinned?: boolean; isFavorite?: boolean; isReadonly?: boolean }
  ) {
    if (note.id === DRAFT_NOTE_ID) {
      setDraftNote((prev) => {
        const updated = prev ? { ...prev, ...patch } : null;
        draftNoteRef.current = updated;
        return updated;
      });
      return;
    }
    setError(null);
    try {
      const res = await fetch(`/api/notes/${note.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || PORTAL_MESSAGES.notes.errors.updateNote);
        return;
      }
      setNotes((prev) =>
        sortNotes(prev.map((n) => (n.id === note.id ? { ...n, ...patch } : n)))
      );
    } catch {
      setError(PORTAL_MESSAGES.notes.errors.updateNote);
    }
  }

  function requestSoftDeleteNote(note: DecryptedNote) {
    if (note.id === DRAFT_NOTE_ID) {
      selectNote(null);
      return;
    }
    setPendingDelete({ kind: "note", item: note });
  }

  async function executeSoftDeleteNote(note: DecryptedNote) {
    setError(null);
    try {
      const res = await fetch(`/api/notes/${note.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deletedAt: new Date().toISOString() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || PORTAL_MESSAGES.notes.errors.deleteNote);
        return;
      }
      setNotes((prev) => prev.filter((n) => n.id !== note.id));
      setTrashedNotes((prev) => sortNotes([note, ...prev.filter((n) => n.id !== note.id)]));
      handleCloseTab(note.id);
    } catch {
      setError(PORTAL_MESSAGES.notes.errors.deleteNote);
    }
  }

  function requestPermanentDeleteNote(note: DecryptedNote) {
    if (note.id === DRAFT_NOTE_ID) {
      selectNote(null);
      return;
    }
    setPendingDelete({ kind: "note-permanent", item: note });
  }

  async function executePermanentDeleteNote(note: DecryptedNote) {
    setError(null);
    try {
      const res = await fetch(`/api/notes/${note.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || PORTAL_MESSAGES.notes.errors.deleteNote);
        return;
      }
      setNotes((prev) => prev.filter((n) => n.id !== note.id));
      setTrashedNotes((prev) => prev.filter((n) => n.id !== note.id));
      handleCloseTab(note.id);
    } catch {
      setError(PORTAL_MESSAGES.notes.errors.deleteNote);
    }
  }

  async function handleRestoreNote(note: DecryptedNote) {
    setError(null);
    try {
      const res = await fetch(`/api/notes/${note.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deletedAt: null }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || PORTAL_MESSAGES.notes.errors.updateNote);
        return;
      }
      setTrashedNotes((prev) => prev.filter((n) => n.id !== note.id));
      setNotes((prev) => sortNotes([note, ...prev]));
    } catch {
      setError(PORTAL_MESSAGES.notes.errors.updateNote);
    }
  }

  async function executeEmptyBin() {
    setError(null);
    try {
      const noteResults = await Promise.all(
        trashedNotes.map(async (n) => {
          try {
            const res = await fetch(`/api/notes/${n.id}`, { method: "DELETE" });
            return { id: n.id, ok: res.ok };
          } catch {
            return { id: n.id, ok: false };
          }
        })
      );

      const notebookResults = await Promise.all(
        trashedNotebooks.map(async (nb) => {
          try {
            // Unassign any active notes still pointing to this trashed notebook
            // so emptying the bin never permanently deletes active notes.
            const res = await fetch(
              `/api/notebooks/${nb.id}?notesAction=unassign`,
              { method: "DELETE" }
            );
            return { id: nb.id, ok: res.ok };
          } catch {
            return { id: nb.id, ok: false };
          }
        })
      );

      const deletedNoteIds = new Set(
        noteResults.filter((r) => r.ok).map((r) => r.id)
      );
      const deletedNotebookIds = new Set(
        notebookResults.filter((r) => r.ok).map((r) => r.id)
      );
      const failedCount =
        noteResults.filter((r) => !r.ok).length +
        notebookResults.filter((r) => !r.ok).length;

      setTrashedNotes((prev) => prev.filter((n) => !deletedNoteIds.has(n.id)));
      setTrashedNotebooks((prev) =>
        prev.filter((nb) => !deletedNotebookIds.has(nb.id))
      );
      if (deletedNotebookIds.size > 0) {
        setNotes((prev) =>
          prev.map((n) =>
            n.notebookId && deletedNotebookIds.has(n.notebookId)
              ? { ...n, notebookId: null }
              : n
          )
        );
      }
      if (deletedNoteIds.size > 0) {
        setOpenTabIds((prev) => prev.filter((id) => !deletedNoteIds.has(id)));
        if (selectedNoteId && deletedNoteIds.has(selectedNoteId)) {
          selectNote(null);
        }
      }

      if (failedCount > 0) {
        setError(PORTAL_MESSAGES.notes.bin.emptyBinPartialFailure(failedCount));
      }
    } catch {
      setError(PORTAL_MESSAGES.notes.errors.deleteNote);
    }
  }

  async function handleConfirmDelete() {
    if (!pendingDelete) return;
    setConfirmLoading(true);
    try {
      if (pendingDelete.kind === "empty-bin") {
        await executeEmptyBin();
      } else if (pendingDelete.kind === "notebook-trash") {
        await executeSoftDeleteNotebook(
          pendingDelete.item,
          affectLinkedNotes
        );
      } else if (pendingDelete.kind === "notebook-permanent") {
        await executePermanentDeleteNotebook(
          pendingDelete.item,
          affectLinkedNotes
        );
      } else if (pendingDelete.kind === "note-permanent") {
        await executePermanentDeleteNote(pendingDelete.item);
      } else {
        await executeSoftDeleteNote(pendingDelete.item);
      }
      setPendingDelete(null);
    } finally {
      setConfirmLoading(false);
    }
  }

  async function handleLogout() {
    setUnlockedNoteIds(new Set());
    broadcastLockEvent({ type: "LOCK_ALL_NOTES" });
    if (user?.id) {
      clearEncryptedDraftsForUser(user.id).catch(() => {
        // Non-fatal
      });
    }
    try {
      await logout();
    } catch (err) {
      console.error("Logout error:", err);
    } finally {
      router.replace("/auth/login");
    }
  }

  async function handleLogoutAllDevices() {
    setError(null);
    try {
      const res = await fetch("/api/auth/logout-all", { method: "POST" });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        setError(
          data?.error || PORTAL_MESSAGES.notes.session.logoutAllFailed
        );
        return;
      }
      await handleLogout();
    } catch (err) {
      console.error("Logout all error:", err);
      setError(PORTAL_MESSAGES.notes.session.logoutAllFailed);
    }
  }

  async function handleToggleLockNote(note: DecryptedNote) {
    if (note.id === DRAFT_NOTE_ID) return;

    if (note.isLocked) {
      setNoteLockPwd1("");
      setNoteLockPwd2("");
      setNoteLockError(null);
      setNoteLockModal({ kind: "remove", note });
      return;
    }

    if (!preferences.noteLockEnabled) {
      setError(PORTAL_MESSAGES.noteLock.enableNoteLockFirst);
      return;
    }

    if (
      preferences.noteLockMode === "shared" &&
      !preferences.hasSharedNoteLockPassword
    ) {
      setError(PORTAL_MESSAGES.noteLock.setSharedPasswordFirst);
      return;
    }

    if (preferences.noteLockMode === "per_note") {
      setNoteLockPwd1("");
      setNoteLockPwd2("");
      setNoteLockError(null);
      setNoteLockModal({ kind: "set-per-note", note });
      return;
    }

    // Shared password mode: lock instantly
    try {
      const res = await fetch(`/api/notes/${note.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isLocked: true }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || PORTAL_MESSAGES.noteLock.lockFailed);
        return;
      }
      setNotes((prev) =>
        prev.map((n) => (n.id === note.id ? { ...n, isLocked: true } : n))
      );
      setUnlockedNoteIds((prev) => {
        const next = new Set(prev);
        next.delete(note.id);
        return next;
      });
      broadcastLockEvent({ type: "NOTE_LOCKED", noteId: note.id });
    } catch {
      setError(PORTAL_MESSAGES.noteLock.lockFailed);
    }
  }

  function handleCloseAllTabs() {
    setOpenTabIds([]);
    setDraftNote(null);
    draftNoteRef.current = null;
    setSelectedNoteId(null);
    setCanvasTitle("");
    activeTextBlockIdRef.current = null;
    setNoteContent(null);
    setUnlockedNoteIds(new Set());
    setSaveStatus("idle");
    setEditorSessionKey("none");
  }

  async function handleConfirmNoteLockModal() {
    if (!noteLockModal) return;
    setNoteLockError(null);
    setNoteLockLoading(true);

    try {
      if (noteLockModal.kind === "set-per-note") {
        if (noteLockPwd1.length < 6) {
          setNoteLockError(PORTAL_MESSAGES.noteLock.minPasswordError);
          return;
        }
        if (noteLockPwd1 !== noteLockPwd2) {
          setNoteLockError(PORTAL_MESSAGES.noteLock.passwordMismatch);
          return;
        }
        const res = await fetch(`/api/notes/${noteLockModal.note.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ isLocked: true, lockPassword: noteLockPwd1 }),
        });
        const data = await res.json();
        if (!res.ok) {
          setNoteLockError(data.error || PORTAL_MESSAGES.noteLock.lockFailed);
          return;
        }
        setNotes((prev) =>
          prev.map((n) =>
            n.id === noteLockModal.note.id ? { ...n, isLocked: true } : n
          )
        );
        setUnlockedNoteIds((prev) => {
          const next = new Set(prev);
          next.delete(noteLockModal.note.id);
          return next;
        });
        broadcastLockEvent({
          type: "NOTE_LOCKED",
          noteId: noteLockModal.note.id,
        });
        setNoteLockModal(null);
      } else {
        if (!noteLockPwd1) {
          setNoteLockError(PORTAL_MESSAGES.noteLock.enterPasswordRequired);
          return;
        }
        const verifyRes = await fetch("/api/preferences/verify-lock", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            scope: "note",
            noteId: noteLockModal.note.id,
            password: noteLockPwd1,
          }),
        });
        const verifyData = await verifyRes.json();
        if (!verifyRes.ok || !verifyData.valid) {
          setNoteLockError(
            verifyData.error || PORTAL_MESSAGES.noteLock.incorrectPassword
          );
          return;
        }

        if (noteLockModal.kind === "unlock") {
          setUnlockedNoteIds((prev) => {
            const next = new Set(prev);
            next.add(noteLockModal.note.id);
            return next;
          });
        } else {
          const patchRes = await fetch(`/api/notes/${noteLockModal.note.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ isLocked: false }),
          });
          if (!patchRes.ok) {
            setNoteLockError(PORTAL_MESSAGES.noteLock.removeLockFailed);
            return;
          }
          setNotes((prev) =>
            prev.map((n) =>
              n.id === noteLockModal.note.id ? { ...n, isLocked: false } : n
            )
          );
          setUnlockedNoteIds((prev) => {
            const next = new Set(prev);
            next.delete(noteLockModal.note.id);
            return next;
          });
          broadcastLockEvent({
            type: "NOTE_LOCK_REMOVED",
            noteId: noteLockModal.note.id,
          });
        }
        setNoteLockModal(null);
      }
    } catch {
      setNoteLockError(PORTAL_MESSAGES.noteLock.genericError);
    } finally {
      setNoteLockLoading(false);
    }
  }

  if (isRestoring) {
    return <AuthLoader />;
  }

  if (!isUnlocked || !user || !masterKey) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-bg p-6 text-foreground">
        <div className="w-full max-w-sm space-y-4 rounded-xl border border-white/10 bg-card p-8 text-center shadow-xl shadow-black/20">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-input">
            <Lock className="h-4 w-4 text-text-secondary" />
          </div>
          <div className="space-y-1">
            <h1 className="text-lg font-semibold text-white">
              {PORTAL_MESSAGES.notes.session.loggedOutTitle}
            </h1>
            <p className="text-sm text-muted">
              {PORTAL_MESSAGES.notes.session.loggedOutDescription}
            </p>
          </div>
          <button
            onClick={handleLogout}
            className="w-full rounded-lg bg-btn-light px-4 py-2.5 text-sm font-medium text-btn-ink transition hover:bg-white cursor-pointer"
          >
            {PORTAL_MESSAGES.notes.session.goToLogin}
          </button>
        </div>
      </main>
    );
  }

  if (isAppLocked) {
    return (
      <AppLockScreen
        username={user.username}
        email={user.email}
        onUnlocked={() => setIsAppLocked(false)}
        onResetDisabled={() => {
          setPreferences((prev) => ({
            ...prev,
            appLockEnabled: false,
            hasAppLockPassword: false,
          }));
          setIsAppLocked(false);
        }}
        onLogout={handleLogout}
      />
    );
  }

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-card text-foreground font-sans">
      {!isFocusMode && (
        <>
          <IconRail
            navView={navView}
            username={user.username}
            email={user.email}
            theme={preferences.theme}
            onThemeChange={(nextTheme: ThemeMode) => {
              setPreferences((prev) => ({ ...prev, theme: nextTheme }));
              setTheme(nextTheme, { syncRemote: true });
            }}
            isMobileOpen={isMobileMenuOpen}
            onCloseMobile={() => setIsMobileMenuOpen(false)}
            onSelectView={handleSelectView}
            onOpenSettings={() => {
              if (typeof window !== "undefined" && window.innerWidth < 768) {
                window.history.pushState({ cnLayer: "settings" }, "");
              }
              setSettingsOpen(true);
            }}
            onLogout={handleLogout}
          />

          <ListSidebar
            isCollapsed={isSidebarCollapsed}
            onToggleCollapse={() => setIsSidebarCollapsed((prev) => !prev)}
            hasSelectedNote={selectedNote !== null}
            animateBackIn={animateListBackIn}
            creatingNote={creatingNote}
            onCreateNote={handleCreateNote}
            onOpenMobileMenu={() => {
              if (typeof window !== "undefined" && window.innerWidth < 768) {
                window.history.pushState({ cnLayer: "drawer" }, "");
              }
              setIsMobileMenuOpen(true);
            }}
            width={sidebarWidth}
            onWidthChange={setSidebarWidth}
            navView={navView}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            loadingWorkspace={loadingWorkspace}
            notebooks={filteredNotebooks}
            noteCountByNotebook={noteCountByNotebook}
            selectedNotebook={selectedNotebook}
            onSelectNotebook={setSelectedNotebookId}
            onCreateNotebook={handleCreateNotebook}
            onRenameNotebook={handleRenameNotebook}
            onTogglePinNotebook={handleTogglePinNotebook}
            onAddNoteToNotebook={handleAddNoteToNotebook}
            onSoftDeleteNotebook={requestSoftDeleteNotebook}
            onPermanentDeleteNotebook={requestPermanentDeleteNotebook}
            onRestoreNotebook={handleRestoreNotebook}
            pinnedNotes={pinnedNotes}
            regularNotes={regularNotes}
            trashedNotes={filteredTrashedNotes}
            trashedNotebooks={filteredTrashedNotebooks}
            onSelectTrashedNote={selectNote}
            onRestoreNote={handleRestoreNote}
            onPermanentDeleteNote={requestPermanentDeleteNote}
            hasBinItems={trashedNotes.length > 0 || trashedNotebooks.length > 0}
            onEmptyBin={() => setPendingDelete({ kind: "empty-bin" })}
            selectedNoteId={selectedNoteId}
            onSelectNote={selectNote}
            onRenameNote={handleRenameNote}
            onPatchNoteFlags={handlePatchNoteFlags}
            noteLockEnabled={preferences.noteLockEnabled}
            onToggleLockNote={handleToggleLockNote}
            onSoftDeleteNote={requestSoftDeleteNote}
          />
        </>
      )}

      <EditorPane
        editorKey={editorSessionKey}
        selectedNote={selectedNote}
        openTabs={openTabs}
        onSelectTab={selectNote}
        onCloseTab={handleCloseTab}
        onReorderTabs={handleReorderTabs}
        notebooks={notebooks}
        canvasTitle={canvasTitle}
        onCanvasTitleChange={setCanvasTitle}
        savingTitle={savingTitle}
        creatingNote={creatingNote}
        loadingContent={loadingContent}
        noteContent={noteContent}
        saveStatus={saveStatus}
        onSaveStatusChange={setSaveStatus}
        error={error}
        onDismissError={() => setError(null)}
        onCreateNote={handleCreateNote}
        onCloseNote={closeNoteWithSlide}
        isMobileClosing={isEditorClosing}
        onRenameNote={handleRenameNote}
        onSaveContent={handleSaveNoteContent}
        onMoveNote={handleMoveNote}
        onPatchNoteFlags={handlePatchNoteFlags}
        noteLockEnabled={preferences.noteLockEnabled}
        onToggleLockNote={handleToggleLockNote}
        isSelectedNoteLocked={isSelectedNoteLocked}
        onUnlockSelectedNote={() => {
          if (!selectedNote) return;
          setNoteLockPwd1("");
          setNoteLockPwd2("");
          setNoteLockError(null);
          setNoteLockModal({ kind: "unlock", note: selectedNote });
        }}
        onOpenMobileTabSwitcher={() => {
          if (typeof window !== "undefined" && window.innerWidth < 768) {
            window.history.pushState({ cnLayer: "tabs" }, "");
          }
          setMobileTabSwitcherOpen(true);
        }}
        onSoftDeleteNote={requestSoftDeleteNote}
        isFullscreen={isFullscreen}
        onToggleFullscreen={handleToggleFullscreen}
      />

      <ConfirmModal
        open={pendingDelete !== null}
        title={
          pendingDelete?.kind === "empty-bin"
            ? PORTAL_MESSAGES.notes.confirmDelete.emptyBinTitle
            : pendingDelete?.kind === "notebook-trash"
              ? PORTAL_MESSAGES.notes.confirmDelete.notebookTrashTitle
              : pendingDelete?.kind === "notebook-permanent"
                ? PORTAL_MESSAGES.notes.confirmDelete.notebookPermanentTitle
                : pendingDelete?.kind === "note-permanent"
                  ? PORTAL_MESSAGES.notes.confirmDelete.notePermanentTitle
                  : PORTAL_MESSAGES.notes.confirmDelete.noteTitle
        }
        message={
          pendingDelete?.kind === "empty-bin"
            ? PORTAL_MESSAGES.notes.confirmDelete.emptyBinMessage
            : pendingDelete?.kind === "notebook-trash"
              ? PORTAL_MESSAGES.notes.confirmDelete.notebookTrashMessage(
                  pendingDelete.item.name
                )
              : pendingDelete?.kind === "notebook-permanent"
                ? PORTAL_MESSAGES.notes.confirmDelete.notebookPermanentMessage(
                    pendingDelete.item.name
                  )
                : pendingDelete?.kind === "note-permanent"
                  ? PORTAL_MESSAGES.notes.confirmDelete.notePermanentMessage(
                      pendingDelete.item.title
                    )
                  : pendingDelete
                    ? PORTAL_MESSAGES.notes.confirmDelete.noteMessage(
                        pendingDelete.item.title
                      )
                    : ""
        }
        confirmLabel={
          pendingDelete?.kind === "empty-bin" ||
          pendingDelete?.kind === "note-permanent" ||
          pendingDelete?.kind === "notebook-permanent"
            ? PORTAL_MESSAGES.notes.confirmDelete.deletePermanentlyLabel
            : pendingDelete?.kind === "notebook-trash"
              ? PORTAL_MESSAGES.notes.confirmDelete.moveToBinLabel
              : PORTAL_MESSAGES.notes.confirmDelete.confirmLabel
        }
        cancelLabel={PORTAL_MESSAGES.notes.confirmDelete.cancelLabel}
        variant="danger"
        loading={confirmLoading}
        onConfirm={handleConfirmDelete}
        onCancel={() => {
          if (!confirmLoading) setPendingDelete(null);
        }}
      >
        {(pendingDelete?.kind === "notebook-trash" ||
          pendingDelete?.kind === "notebook-permanent") && (
          <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-white/10 bg-rail/60 p-3 text-xs text-text-soft transition hover:border-white/20">
            <input
              type="checkbox"
              checked={affectLinkedNotes}
              onChange={(e) => setAffectLinkedNotes(e.target.checked)}
              className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-accent cursor-pointer"
            />
            <span>
              {pendingDelete.kind === "notebook-trash"
                ? PORTAL_MESSAGES.notes.confirmDelete.notebookTrashCheckbox
                : PORTAL_MESSAGES.notes.confirmDelete.notebookPermanentCheckbox}
            </span>
          </label>
        )}
      </ConfirmModal>

      <ConfirmModal
        open={noteLockModal !== null}
        title={
          noteLockModal?.kind === "set-per-note"
            ? PORTAL_MESSAGES.noteLock.setPerNoteTitle
            : noteLockModal?.kind === "unlock"
              ? PORTAL_MESSAGES.noteLock.unlockNote
              : PORTAL_MESSAGES.noteLock.removeLockTitle
        }
        message={
          noteLockModal?.kind === "set-per-note"
            ? PORTAL_MESSAGES.noteLock.setPerNoteMessage(
                noteLockModal.note.title
              )
            : noteLockModal?.kind === "unlock"
              ? PORTAL_MESSAGES.noteLock.unlockMessage(noteLockModal.note.title)
              : noteLockModal
                ? PORTAL_MESSAGES.noteLock.removeLockMessage(
                    noteLockModal.note.title
                  )
                : ""
        }
        confirmLabel={
          noteLockModal?.kind === "set-per-note"
            ? PORTAL_MESSAGES.noteLock.lockNote
            : noteLockModal?.kind === "unlock"
              ? PORTAL_MESSAGES.appLock.unlockButton
              : PORTAL_MESSAGES.noteLock.removeLock
        }
        cancelLabel={PORTAL_MESSAGES.common.cancel}
        variant="default"
        loading={noteLockLoading}
        onConfirm={handleConfirmNoteLockModal}
        onCancel={() => {
          if (!noteLockLoading) setNoteLockModal(null);
        }}
      >
        <div className="space-y-2.5">
          <input
            type="password"
            value={noteLockPwd1}
            onChange={(e) => setNoteLockPwd1(e.target.value)}
            placeholder={PORTAL_MESSAGES.noteLock.enterPasswordPlaceholder}
            autoFocus
            className="w-full rounded-lg border border-white/10 bg-input px-3 py-2 text-xs text-white placeholder:text-dim outline-none focus:border-accent"
          />
          {noteLockModal?.kind === "set-per-note" && (
            <input
              type="password"
              value={noteLockPwd2}
              onChange={(e) => setNoteLockPwd2(e.target.value)}
              placeholder={PORTAL_MESSAGES.noteLock.confirmPasswordPlaceholder}
              className="w-full rounded-lg border border-white/10 bg-input px-3 py-2 text-xs text-white placeholder:text-dim outline-none focus:border-accent"
            />
          )}
          {noteLockError && (
            <p className="text-xs text-red-300">{noteLockError}</p>
          )}
        </div>
      </ConfirmModal>

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        user={user}
        preferences={preferences}
        onPreferencesChange={setPreferences}
        onLogout={handleLogout}
        onLogoutAllDevices={handleLogoutAllDevices}
        onAccountDeleted={handleLogout}
      />

      <MobileTabSwitcher
        open={mobileTabSwitcherOpen}
        tabs={openTabs}
        activeTabId={selectedNoteId}
        tabPreviews={tabPreviews}
        onSelectTab={selectNote}
        onCloseTab={handleCloseTab}
        onCloseAll={handleCloseAllTabs}
        onCreateNote={handleCreateNote}
        onClose={() => setMobileTabSwitcherOpen(false)}
      />
    </div>
  );
}
