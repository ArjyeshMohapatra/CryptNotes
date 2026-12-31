import type { noteBlocks, notes } from "@/libs/schema";
import type { serializeNote, serializeNoteBlock } from "@/libs/serializers";

export type NoteRow = typeof notes.$inferSelect;
export type NoteDto = ReturnType<typeof serializeNote>;

export type NoteBlockRow = typeof noteBlocks.$inferSelect;
export type NoteBlockDto = ReturnType<typeof serializeNoteBlock>;

export type NoteBlockType = NoteBlockRow["type"];

export type CreateNotePayload = {
  notebookId?: string | null;
  titleCiphertext: string;
  titleNonce: string;
  isFavorite?: boolean;
  isPinned?: boolean;
  isArchived?: boolean;
  isReadonly?: boolean;
  position?: number;
  encryptionVersion?: number;
};

export type UpdateNotePayload = {
  notebookId?: string | null;
  titleCiphertext?: string;
  titleNonce?: string;
  isFavorite?: boolean;
  isPinned?: boolean;
  isArchived?: boolean;
  isReadonly?: boolean;
  isLocked?: boolean;
  lockPassword?: string | null;
  position?: number;
  deletedAt?: string | null;
  encryptionVersion?: number;
};

export type UpsertNoteBlockPayload = {
  blockId?: string;
  type: NoteBlockType;
  contentCiphertext: string;
  contentNonce: string;
  position?: number;
  encryptionVersion?: number;
};
