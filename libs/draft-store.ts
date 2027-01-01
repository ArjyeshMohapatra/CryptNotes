const DB_NAME = "cryptnotes_drafts";
const STORE_NAME = "pending_blocks";

export type PendingEncryptedDraft = {
  userId: string;
  noteId: string;
  blockId?: string;
  contentCiphertext: string;
  contentNonce: string;
  updatedAt: string;
};

const draftKeyFor = (userId: string, noteId: string) => `${userId}:${noteId}`;

function openDraftDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);

    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) {
        request.result.createObjectStore(STORE_NAME);
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// Save an already-encrypted note draft in IndexedDB so large or interrupted
// edits survive page refreshes and browser restarts.
export async function saveEncryptedDraft(
  draft: PendingEncryptedDraft
): Promise<void> {
  const db = await openDraftDb();

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(
      draft,
      draftKeyFor(draft.userId, draft.noteId)
    );

    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
    tx.onabort = () => {
      db.close();
      reject(tx.error);
    };
  });
}

// Load all pending encrypted drafts belonging to the given user.
export async function loadEncryptedDraftsForUser(
  userId: string
): Promise<PendingEncryptedDraft[]> {
  const db = await openDraftDb();

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const request = tx.objectStore(STORE_NAME).getAll();

    request.onsuccess = () => {
      const all = (request.result as PendingEncryptedDraft[]) ?? [];
      resolve(all.filter((d) => d && d.userId === userId && d.noteId));
    };
    request.onerror = () => reject(request.error);

    tx.oncomplete = () => db.close();
    tx.onerror = () => db.close();
  });
}

// Delete a single encrypted draft once the backend confirms it is saved.
export async function deleteEncryptedDraft(
  userId: string,
  noteId: string
): Promise<void> {
  const db = await openDraftDb();

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).delete(draftKeyFor(userId, noteId));

    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
    tx.onabort = () => {
      db.close();
      reject(tx.error);
    };
  });
}

// Clear all pending drafts for a user on explicit logout.
export async function clearEncryptedDraftsForUser(
  userId: string
): Promise<void> {
  const drafts = await loadEncryptedDraftsForUser(userId);
  if (drafts.length === 0) return;

  const db = await openDraftDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    for (const draft of drafts) {
      store.delete(draftKeyFor(userId, draft.noteId));
    }

    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
    tx.onabort = () => {
      db.close();
      reject(tx.error);
    };
  });
}
