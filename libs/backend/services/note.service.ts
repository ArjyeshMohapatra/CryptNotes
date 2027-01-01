import { hashPassword } from "@/libs/auth";
import { BACKEND_MESSAGES } from "@/libs/messages/backend";
import { serializeNote } from "@/libs/serializers";
import { AppError } from "../errors";
import { HTTP_STATUS } from "../utils";
import type {
  CreateNotePayload,
  NoteDto,
  UpdateNotePayload,
} from "../models/note.model";
import { noteRepository } from "../repositories/note.repository";
import { notebookRepository } from "../repositories/notebook.repository";

export const noteService = {
  async listNotes(
    userId: string,
    notebookId?: string | null,
    trashed = false
  ): Promise<NoteDto[]> {
    const rows = await noteRepository.listByUser(userId, notebookId, trashed);
    return rows.map(serializeNote);
  },

  async getNoteById(userId: string, noteId: string): Promise<NoteDto> {
    const note = await noteRepository.findByIdAndUser(noteId, userId);
    if (!note) {
      throw new AppError(HTTP_STATUS.NOT_FOUND, BACKEND_MESSAGES.notes.notFound);
    }
    return serializeNote(note);
  },

  async createNote(
    userId: string,
    payload: CreateNotePayload
  ): Promise<NoteDto> {
    if (payload.notebookId) {
      const ownedNotebook = await notebookRepository.findOwnedId(
        payload.notebookId,
        userId
      );
      if (!ownedNotebook) {
        throw new AppError(HTTP_STATUS.NOT_FOUND, BACKEND_MESSAGES.notebooks.notFound);
      }
    }

    const created = await noteRepository.create({
      userId,
      notebookId: payload.notebookId ?? null,
      titleCiphertext: Buffer.from(payload.titleCiphertext, "base64"),
      titleNonce: Buffer.from(payload.titleNonce, "base64"),
      isFavorite: payload.isFavorite ?? false,
      isPinned: payload.isPinned ?? false,
      isArchived: payload.isArchived ?? false,
      isReadonly: payload.isReadonly ?? false,
      position: payload.position ?? 0,
      encryptionVersion: payload.encryptionVersion ?? 1,
    });

    return serializeNote(created);
  },

  async updateNote(
    userId: string,
    noteId: string,
    payload: UpdateNotePayload
  ): Promise<NoteDto> {
    if (payload.notebookId) {
      const ownedNotebook = await notebookRepository.findOwnedId(
        payload.notebookId,
        userId
      );
      if (!ownedNotebook) {
        throw new AppError(HTTP_STATUS.NOT_FOUND, BACKEND_MESSAGES.notebooks.notFound);
      }
    }

    const { titleCiphertext, titleNonce, deletedAt, lockPassword, ...rest } =
      payload;

    const updateData: Record<string, unknown> = {
      ...rest,
      updatedAt: new Date(),
    };

    if (titleCiphertext !== undefined) {
      updateData.titleCiphertext = Buffer.from(titleCiphertext, "base64");
    }
    if (titleNonce !== undefined) {
      updateData.titleNonce = Buffer.from(titleNonce, "base64");
    }
    if (deletedAt !== undefined) {
      updateData.deletedAt = deletedAt ? new Date(deletedAt) : null;
    }
    if (lockPassword !== undefined) {
      updateData.lockPasswordHash = lockPassword
        ? await hashPassword(lockPassword)
        : null;
    } else if (payload.isLocked === false) {
      updateData.lockPasswordHash = null;
    }

    const updated = await noteRepository.updateByIdAndUser(
      noteId,
      userId,
      updateData
    );
    if (!updated) {
      throw new AppError(HTTP_STATUS.NOT_FOUND, BACKEND_MESSAGES.notes.notFound);
    }

    return serializeNote(updated);
  },

  async deleteNote(
    userId: string,
    noteId: string
  ): Promise<{ deleted: true; id: string }> {
    const deletedId = await noteRepository.deleteByIdAndUser(noteId, userId);
    if (!deletedId) {
      throw new AppError(HTTP_STATUS.NOT_FOUND, BACKEND_MESSAGES.notes.notFound);
    }
    return { deleted: true, id: deletedId };
  },
};
