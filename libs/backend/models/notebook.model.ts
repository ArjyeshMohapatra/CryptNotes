import type { notebooks } from "@/libs/schema";
import type { serializeNotebook } from "@/libs/serializers";

export type NotebookRow = typeof notebooks.$inferSelect;
export type NotebookDto = ReturnType<typeof serializeNotebook>;

export type CreateNotebookPayload = {
  parentId?: string | null;
  nameCiphertext: string;
  nameNonce: string;
  descriptionCiphertext?: string | null;
  descriptionNonce?: string | null;
  color?: string | null;
  icon?: string | null;
  isPinned?: boolean;
  position?: number;
  encryptionVersion?: number;
};

export type NotebookNotesAction = "unassign" | "trash" | "delete";

export type UpdateNotebookPayload = {
  parentId?: string | null;
  nameCiphertext?: string;
  nameNonce?: string;
  descriptionCiphertext?: string | null;
  descriptionNonce?: string | null;
  color?: string | null;
  icon?: string | null;
  isPinned?: boolean;
  position?: number;
  deletedAt?: string | null;
  trashLinkedNotes?: boolean;
  encryptionVersion?: number;
};
