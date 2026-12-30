"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { JSONContent } from "@tiptap/react";
import { Lock } from "lucide-react";
import { AuthLoader } from "@/components/AuthLoader";
import { useCrypto } from "@/libs/crypto-context";
import { decryptText, encryptText } from "@/libs/crypto-client";
import type {
  ApiNote,
  ApiNoteBlock,
  ApiNotebook,
  DecryptedNote,
  DecryptedNotebook,
  NavView,
  SaveStatus,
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
import { ConfirmModal } from "@/components/ConfirmModal";
import { PORTAL_MESSAGES } from "@/libs/messages/portal";

export default function NotesPage() {
  const router = useRouter();
  const { user, masterKey, isUnlocked, isRestoring, logout } = useCrypto();

  const [navView, setNavView] = useState<NavView>("all");
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isFocusMode, setIsFocusMode] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Keep app shell height synced with the visual viewport so mobile keyboards
  // push the bottom bars cleanly above the keyboard without hiding lists/notes.
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;

    function syncViewportHeight() {
      const nextHeight = `${Math.round(vv!.height)}px`;
      document.documentElement.style.setProperty("--app-height", nextHeight);
    }

    syncViewportHeight();
    vv.addEventListener("resize", syncViewportHeight);
    vv.addEventListener("scroll", syncViewportHeight);
    window.addEventListener("orientationchange", syncViewportHeight);

    return () => {
      vv.removeEventListener("resize", syncViewportHeight);
      vv.removeEventListener("scroll", syncViewportHeight);
      window.removeEventListener("orientationchange", syncViewportHeight);
      document.documentElement.style.removeProperty("--app-height");
    };
  }, []);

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
  const [openTabIds, setOpenTabIds] = useState<string[]>([]);
  const [draftNote, setDraftNote] = useState<DecryptedNote | null>(null);
  const draftNoteRef = useRef<DecryptedNote | null>(null);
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
    | null
  >(null);
  const [affectLinkedNotes, setAffectLinkedNotes] = useState(false);
  const [confirmLoading, setConfirmLoading] = useState(false);

  const loadWorkspace = useCallback(async (key: CryptoKey) => {
    const [nbRes, trashedNbRes, notesRes, trashedRes] = await Promise.all([
      fetch("/api/notebooks", { cache: "no-store" }),
      fetch("/api/notebooks?trashed=true", { cache: "no-store" }),
      fetch("/api/notes", { cache: "no-store" }),
      fetch("/api/notes?trashed=true", { cache: "no-store" }),
    ]);

    if (!nbRes.ok || !trashedNbRes.ok || !notesRes.ok || !trashedRes.ok) {
      throw new Error(PORTAL_MESSAGES.notes.errors.loadWorkspace);
    }

    const nbData = (await nbRes.json()) as { notebooks: ApiNotebook[] };
    const trashedNbData = (await trashedNbRes.json()) as { notebooks: ApiNotebook[] };
    const notesData = (await notesRes.json()) as { notes: ApiNote[] };
    const trashedData = (await trashedRes.json()) as { notes: ApiNote[] };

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
    };
  }, []);

  useEffect(() => {
    if (!masterKey) return;
    let active = true;

    Promise.resolve()
      .then(() => {
        if (active) setLoadingWorkspace(true);
        return loadWorkspace(masterKey);
      })
      .then((result) => {
        if (!active) return;
        setNotebooks(result.notebooks);
        setTrashedNotebooks(result.trashedNotebooks);
        setNotes(result.notes);
        setTrashedNotes(result.trashedNotes);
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
  }, [masterKey, loadWorkspace]);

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

  // Load and decrypt the selected note's primary text block
  useEffect(() => {
    if (!masterKey || !selectedNoteId || selectedNoteId === DRAFT_NOTE_ID) return;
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
  }, [masterKey, selectedNoteId]);

  function selectNote(note: DecryptedNote | null) {
    if (note?.id !== DRAFT_NOTE_ID) {
      setDraftNote(null);
      draftNoteRef.current = null;
      setOpenTabIds((prev) => prev.filter((id) => id !== DRAFT_NOTE_ID));
    }
    if (note) {
      setOpenTabIds((prev) =>
        prev.includes(note.id) ? prev : [...prev, note.id]
      );
    }
    setSelectedNoteId(note?.id ?? null);
    setCanvasTitle(note?.title ?? "");
    activeTextBlockIdRef.current = null;
    setNoteContent(null);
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

  function handleSelectView(view: NavView) {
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
      const currentDraft = draftNoteRef.current;
      if (!currentDraft) return null;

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
      setNotes((prev) => sortNotes([decrypted, ...prev]));
      setOpenTabIds((prev) => {
        if (prev.includes(DRAFT_NOTE_ID)) {
          return prev.map((id) => (id === DRAFT_NOTE_ID ? decrypted.id : id));
        }
        return prev.includes(decrypted.id) ? prev : [...prev, decrypted.id];
      });

      if (selectedNoteId === DRAFT_NOTE_ID) {
        skipNextContentLoadRef.current = true;
        setSelectedNoteId(decrypted.id);
        setCanvasTitle(decrypted.title);
      }

      return decrypted;
    },
    [masterKey, selectedNoteId]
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
      if (selectedNoteId === noteId) {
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
        const body = JSON.stringify({
          blockId:
            selectedNoteId === targetNoteId
              ? (activeTextBlockIdRef.current ?? undefined)
              : undefined,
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
    [masterKey, persistDraft, selectedNoteId]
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

  async function handleConfirmDelete() {
    if (!pendingDelete) return;
    setConfirmLoading(true);
    try {
      if (pendingDelete.kind === "notebook-trash") {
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
    try {
      await logout();
    } catch (err) {
      console.error("Logout error:", err);
    } finally {
      router.replace("/auth/login");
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

  return (
    <div className="flex h-[var(--app-height,100dvh)] w-full overflow-hidden bg-card text-foreground font-sans md:h-dvh">
      {!isFocusMode && (
        <>
          <IconRail
            navView={navView}
            username={user.username}
            isMobileOpen={isMobileMenuOpen}
            onCloseMobile={() => setIsMobileMenuOpen(false)}
            onSelectView={handleSelectView}
            onLogout={handleLogout}
          />

          <ListSidebar
            isCollapsed={isSidebarCollapsed}
            onToggleCollapse={() => setIsSidebarCollapsed((prev) => !prev)}
            hasSelectedNote={selectedNote !== null}
            creatingNote={creatingNote}
            onCreateNote={handleCreateNote}
            onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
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
            trashedNotes={trashedNotes}
            trashedNotebooks={trashedNotebooks}
            onSelectTrashedNote={selectNote}
            onRestoreNote={handleRestoreNote}
            onPermanentDeleteNote={requestPermanentDeleteNote}
            selectedNoteId={selectedNoteId}
            onSelectNote={selectNote}
            onRenameNote={handleRenameNote}
            onPatchNoteFlags={handlePatchNoteFlags}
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
        onCloseNote={() => selectNote(null)}
        onRenameNote={handleRenameNote}
        onSaveContent={handleSaveNoteContent}
        onMoveNote={handleMoveNote}
        onPatchNoteFlags={handlePatchNoteFlags}
        onSoftDeleteNote={requestSoftDeleteNote}
        isFullscreen={isFullscreen}
        onToggleFullscreen={handleToggleFullscreen}
      />

      <ConfirmModal
        open={pendingDelete !== null}
        title={
          pendingDelete?.kind === "notebook-trash"
            ? "Move notebook to bin?"
            : pendingDelete?.kind === "notebook-permanent"
              ? "Delete notebook permanently?"
              : pendingDelete?.kind === "note-permanent"
                ? "Delete note permanently?"
                : PORTAL_MESSAGES.notes.confirmDelete.noteTitle
        }
        message={
          pendingDelete?.kind === "notebook-trash"
            ? `Move "${pendingDelete.item.name}" to the bin? You can restore it later.`
            : pendingDelete?.kind === "notebook-permanent"
              ? `Permanently delete "${pendingDelete.item.name}"? This action cannot be undone.`
              : pendingDelete?.kind === "note-permanent"
                ? `Permanently delete "${pendingDelete.item.title}"? This action cannot be undone.`
                : pendingDelete
                  ? PORTAL_MESSAGES.notes.confirmDelete.noteMessage(
                      pendingDelete.item.title
                    )
                  : ""
        }
        confirmLabel={
          pendingDelete?.kind === "note-permanent" ||
          pendingDelete?.kind === "notebook-permanent"
            ? "Delete permanently"
            : pendingDelete?.kind === "notebook-trash"
              ? "Move to bin"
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
                ? "Also move all notes inside this notebook to the bin"
                : "Also permanently delete all notes inside this notebook"}
            </span>
          </label>
        )}
      </ConfirmModal>
    </div>
  );
}
