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
    position: row.position,
    updatedAt: row.updatedAt,
  };
}
