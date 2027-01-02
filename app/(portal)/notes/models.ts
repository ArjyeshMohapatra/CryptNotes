export type ApiNotebook = {
  id: string;
  userId: string;
  parentId: string | null;
  nameCiphertext: string;
  nameNonce: string;
  descriptionCiphertext: string | null;
  descriptionNonce: string | null;
  color: string | null;
  icon: string | null;
  isPinned: boolean;
  position: number;
  encryptionVersion: number;
  createdAt: string;
  updatedAt: string;
};

export type DecryptedNotebook = {
  id: string;
  parentId: string | null;
  name: string;
  description: string | null;
  isPinned: boolean;
  position: number;
  updatedAt: string;
};

export type ApiNote = {
  id: string;
  userId: string;
  notebookId: string | null;
  titleCiphertext: string;
  titleNonce: string;
  isFavorite: boolean;
  isPinned: boolean;
  isArchived: boolean;
  isReadonly: boolean;
  isLocked: boolean;
  position: number;
  deletedAt: string | null;
  encryptionVersion: number;
  createdAt: string;
  updatedAt: string;
};

export type DecryptedNote = {
  id: string;
  notebookId: string | null;
  title: string;
  isFavorite: boolean;
  isPinned: boolean;
  isArchived: boolean;
  isReadonly: boolean;
  isLocked: boolean;
  position: number;
  updatedAt: string;
};

export type ThemeMode = "system" | "dark" | "light";

export type UserPreferencesDto = {
  appLockEnabled: boolean;
  hasAppLockPassword: boolean;
  noteLockEnabled: boolean;
  noteLockMode: "shared" | "per_note";
  hasSharedNoteLockPassword: boolean;
  openTabIds: string[];
  theme: ThemeMode;
};

export type NavView = "all" | "notebooks" | "favorites" | "bin";

export type NoteBlockType =
  | "text"
  | "drawing"
  | "code"
  | "image"
  | "attachment"
  | "other";

export type ApiNoteBlock = {
  id: string;
  noteId: string;
  type: NoteBlockType;
  contentCiphertext: string;
  contentNonce: string;
  position: number;
  encryptionVersion: number;
  createdAt: string;
  updatedAt: string;
};

export type SaveStatus = "idle" | "dirty" | "saving" | "saved" | "error";
