"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { JSONContent } from "@tiptap/react";
import { Loader2, Lock } from "lucide-react";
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
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState(DEFAULT_SIDEBAR_WIDTH);
  const [searchQuery, setSearchQuery] = useState("");

  const [notebooks, setNotebooks] = useState<DecryptedNotebook[]>([]);
  const [selectedNotebookId, setSelectedNotebookId] = useState<string | null>(null);
  const [notes, setNotes] = useState<DecryptedNote[]>([]);
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);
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
    | { kind: "notebook"; item: DecryptedNotebook }
    | null
  >(null);
  const [confirmLoading, setConfirmLoading] = useState(false);

  const loadWorkspace = useCallback(async (key: CryptoKey) => {
    const [nbRes, notesRes] = await Promise.all([
      fetch("/api/notebooks", { cache: "no-store" }),
      fetch("/api/notes", { cache: "no-store" }),
    ]);

    if (!nbRes.ok || !notesRes.ok) {
      throw new Error(PORTAL_MESSAGES.notes.errors.loadWorkspace);
    }

    const nbData = (await nbRes.json()) as { notebooks: ApiNotebook[] };
    const notesData = (await notesRes.json()) as { notes: ApiNote[] };

    const [decryptedNotebooks, decryptedNotes] = await Promise.all([
      Promise.all(nbData.notebooks.map((row) => decryptNotebookRow(row, key))),
      Promise.all(notesData.notes.map((row) => decryptNoteRow(row, key))),
    ]);

    return { notebooks: sortNotebooks(decryptedNotebooks), notes: sortNotes(decryptedNotes) };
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
        setNotes(result.notes);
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

  const selectedNotebook = notebooks.find((nb) => nb.id === selectedNotebookId) ?? null;
  const selectedNote =
    selectedNoteId === DRAFT_NOTE_ID
      ? draftNote
      : (notes.find((n) => n.id === selectedNoteId) ?? null);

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

  function requestDeleteNotebook(nb: DecryptedNotebook) {
    setPendingDelete({ kind: "notebook", item: nb });
  }

  async function executeDeleteNotebook(nb: DecryptedNotebook) {
    setError(null);
    try {
      const res = await fetch(`/api/notebooks/${nb.id}`, { method: "DELETE" });
      const data = await res.json();

      if (res.status === 409) {
        setError( data.error || PORTAL_MESSAGES.notes.errors.deleteNotebookRestricted );
        return;
      }

      if (!res.ok) {
        setError(data.error || PORTAL_MESSAGES.notes.errors.deleteNotebook);
        return;
      }

      setNotebooks((prev) => prev.filter((item) => item.id !== nb.id));
      if (selectedNotebookId === nb.id) {
        setSelectedNotebookId(null);
      }
    } catch {
      setError(PORTAL_MESSAGES.notes.errors.deleteNotebook);
    }
  }

  function handleCreateNote() {
    if (!masterKey) return;
    if (selectedNoteId === DRAFT_NOTE_ID) return;

    setError(null);
    const now = new Date().toISOString();
    const draft: DecryptedNote = {
      id: DRAFT_NOTE_ID,
      notebookId: navView === "notebooks" ? selectedNotebookId : null,
      title: PORTAL_MESSAGES.notes.defaults.untitledNote,
      isFavorite: false,
      isPinned: false,
      isArchived: false,
      position: 0,
      updatedAt: now,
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
        PORTAL_MESSAGES.notes.defaults.untitledNote;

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

  async function handlePatchNoteFlags( note: DecryptedNote, patch: { isPinned?: boolean; isFavorite?: boolean } ) {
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
      if (selectedNoteId === note.id) {
        selectNote(null);
      }
    } catch {
      setError(PORTAL_MESSAGES.notes.errors.deleteNote);
    }
  }

  async function handleConfirmDelete() {
    if (!pendingDelete) return;
    setConfirmLoading(true);
    try {
      if (pendingDelete.kind === "notebook") {
        await executeDeleteNotebook(pendingDelete.item);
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
    } finally {
      router.replace("/auth/login");
    }
  }

  if (isRestoring) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-card text-text-soft">
        <div className="flex items-center gap-2.5 text-sm">
          <Loader2 className="h-4 w-4 animate-spin" />
          {PORTAL_MESSAGES.notes.session.restoring}
        </div>
      </main>
    );
  }

  if (!isUnlocked || !user || !masterKey) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-bg p-6 text-foreground">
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
            onClick={() => router.replace("/auth/login")}
            className="w-full rounded-lg bg-btn-light px-4 py-2.5 text-sm font-medium text-btn-ink transition hover:bg-white cursor-pointer"
          >
            {PORTAL_MESSAGES.notes.session.goToLogin}
          </button>
        </div>
      </main>
    );
  }

  return (
    <div className="flex h-screen w-full overflow-hidden bg-card text-foreground font-sans">
      <IconRail
        navView={navView}
        username={user.username}
        isSidebarCollapsed={isSidebarCollapsed}
        isMobileOpen={isMobileMenuOpen}
        onCloseMobile={() => setIsMobileMenuOpen(false)}
        onToggleSidebar={() => setIsSidebarCollapsed((prev) => !prev)}
        onSelectView={handleSelectView}
        onLogout={handleLogout}
      />

      <ListSidebar
        isCollapsed={isSidebarCollapsed}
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
        onDeleteNotebook={requestDeleteNotebook}
        pinnedNotes={pinnedNotes}
        regularNotes={regularNotes}
        selectedNoteId={selectedNoteId}
        onSelectNote={selectNote}
        onRenameNote={handleRenameNote}
        onPatchNoteFlags={handlePatchNoteFlags}
        onSoftDeleteNote={requestSoftDeleteNote}
      />

      <EditorPane
        editorKey={editorSessionKey}
        selectedNote={selectedNote}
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
      />

      <ConfirmModal
        open={pendingDelete !== null}
        title={
          pendingDelete?.kind === "notebook"
            ? PORTAL_MESSAGES.notes.confirmDelete.notebookTitle
            : PORTAL_MESSAGES.notes.confirmDelete.noteTitle
        }
        message={
          pendingDelete?.kind === "notebook"
            ? PORTAL_MESSAGES.notes.confirmDelete.notebookMessage(
                pendingDelete.item.name
              )
            : pendingDelete
              ? PORTAL_MESSAGES.notes.confirmDelete.noteMessage(
                  pendingDelete.item.title
                )
              : ""
        }
        confirmLabel={PORTAL_MESSAGES.notes.confirmDelete.confirmLabel}
        cancelLabel={PORTAL_MESSAGES.notes.confirmDelete.cancelLabel}
        variant="danger"
        loading={confirmLoading}
        onConfirm={handleConfirmDelete}
        onCancel={() => {
          if (!confirmLoading) setPendingDelete(null);
        }}
      />
    </div>
  );
}
