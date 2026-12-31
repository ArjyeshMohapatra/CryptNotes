import type { JSONContent } from "@tiptap/react";
import { decryptText } from "@/libs/crypto-client";
import { PORTAL_MESSAGES } from "@/libs/messages/portal";
import type { ApiNote, ApiNotebook, DecryptedNote, DecryptedNotebook } from "./models";

export const DRAFT_NOTE_ID = "__draft__";

function isTipTapNodeEmpty(node: JSONContent | null | undefined): boolean {
  if (!node) return true;
  if (node.type === "text") {
    return (node.text ?? "").trim().length === 0;
  }
  if (node.type === "horizontalRule" || node.type === "image") {
    return false;
  }
  if (Array.isArray(node.content) && node.content.length > 0) {
    return node.content.every((child) => isTipTapNodeEmpty(child));
  }
  return true;
}

export function isTipTapContentEmpty(
  content: JSONContent | string | null | undefined
): boolean {
  if (!content) return true;
  if (typeof content === "string") {
    const trimmed = content.trim();
    if (!trimmed) return true;
    try {
      return isTipTapNodeEmpty(JSON.parse(trimmed) as JSONContent);
    } catch {
      return false;
    }
  }
  return isTipTapNodeEmpty(content);
}

export function sortNotebooks(list: DecryptedNotebook[]): DecryptedNotebook[] {
  return [...list].sort((a, b) => {
    if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
    return a.position - b.position;
  });
}

export function sortNotes(list: DecryptedNote[]): DecryptedNote[] {
  return [...list].sort((a, b) => {
    if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
    return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
  });
}

export function formatDefaultNoteTitle(date: Date = new Date()): string {
  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const yyyy = date.getFullYear();

  const rawHours = date.getHours();
  const period = rawHours >= 12 ? "PM" : "AM";
  const hours12 = rawHours % 12 || 12;
  const hh = String(hours12).padStart(2, "0");
  const min = String(date.getMinutes()).padStart(2, "0");

  return `Note ${dd}-${mm}-${yyyy} ${hh}:${min} ${period}`;
}

export type NoteDateGroup = {
  label: string;
  notes: DecryptedNote[];
};

export function groupNotesByDate(notes: DecryptedNote[]): NoteDateGroup[] {
  const now = new Date();
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  );

  // Local week starts on Sunday
  const startOfThisWeek = new Date(startOfToday);
  startOfThisWeek.setDate(startOfToday.getDate() - startOfToday.getDay());

  const startOfLastWeek = new Date(startOfThisWeek);
  startOfLastWeek.setDate(startOfThisWeek.getDate() - 7);

  const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const startOfThisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const startOfLastYear = new Date(now.getFullYear() - 1, 0, 1);
  const startOfThisYear = new Date(now.getFullYear(), 0, 1);

  const buckets: Record<string, DecryptedNote[]> = {
    Today: [],
    "This Week": [],
    "Last Week": [],
    "Last Month": [],
    "Last Year": [],
    Older: [],
  };

  for (const note of notes) {
    const d = new Date(note.updatedAt);

    if (d >= startOfToday) {
      buckets.Today.push(note);
    } else if (d >= startOfThisWeek) {
      buckets["This Week"].push(note);
    } else if (d >= startOfLastWeek) {
      buckets["Last Week"].push(note);
    } else if (
      d >= startOfLastMonth &&
      (d < startOfThisMonth || d < startOfLastWeek)
    ) {
      buckets["Last Month"].push(note);
    } else if (d >= startOfLastYear && d < startOfThisYear) {
      buckets["Last Year"].push(note);
    } else {
      buckets.Older.push(note);
    }
  }

  return Object.entries(buckets)
    .filter(([, list]) => list.length > 0)
    .map(([label, list]) => ({ label, notes: list }));
}

export function formatRelativeTime(iso: string): string {
  const diffSec = Math.max( 0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000) );
  if (diffSec < 60) return "now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d`;
  const diffMo = Math.floor(diffDay / 30);
  if (diffMo < 12) return `${diffMo}mo`;
  return `${Math.floor(diffMo / 12)}yr`;
}

export async function decryptNotebookRow( row: ApiNotebook, masterKey: CryptoKey ): Promise<DecryptedNotebook> {
  let name: string = PORTAL_MESSAGES.notes.defaults.untitledNotebook;
  let description: string | null = null;

  try {
    name = await decryptText({ ciphertext: row.nameCiphertext, nonce: row.nameNonce }, masterKey);
  } catch {
    name = PORTAL_MESSAGES.notes.defaults.unableToDecrypt;
  }

  if (row.descriptionCiphertext && row.descriptionNonce) {
    try {
      description = await decryptText({ ciphertext: row.descriptionCiphertext, nonce: row.descriptionNonce }, masterKey);
    } catch {
      description = null;
    }
  }

  return { id: row.id, parentId: row.parentId, name, description, isPinned: row.isPinned, position: row.position, updatedAt: row.updatedAt };
}

export async function decryptNoteRow( row: ApiNote, masterKey: CryptoKey ): Promise<DecryptedNote> {
  let title: string = PORTAL_MESSAGES.notes.defaults.untitledNote;

  try {
    title = await decryptText({ ciphertext: row.titleCiphertext, nonce: row.titleNonce }, masterKey);
  } catch {
    title = PORTAL_MESSAGES.notes.defaults.unableToDecrypt;
  }

  return {
    id: row.id,
    notebookId: row.notebookId,
    title,
    isFavorite: row.isFavorite,
    isPinned: row.isPinned,
    isArchived: row.isArchived,
    isReadonly: row.isReadonly ?? false,
    isLocked: row.isLocked ?? false,
    position: row.position,
    updatedAt: row.updatedAt,
  };
}
