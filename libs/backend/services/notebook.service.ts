import { and, eq } from "drizzle-orm";
import { db } from "@/libs/db";
import { notebooks, notes } from "@/libs/schema";
import { BACKEND_MESSAGES } from "@/libs/messages/backend";
import { serializeNotebook } from "@/libs/serializers";
import { AppError } from "../errors";
import { HTTP_STATUS } from "../utils";
import type {
  CreateNotebookPayload,
  NotebookDto,
  NotebookNotesAction,
  UpdateNotebookPayload,
} from "../models/notebook.model";
import { notebookRepository } from "../repositories/notebook.repository";

export const notebookService = {
  async listNotebooks(
    userId: string,
    trashed = false
  ): Promise<NotebookDto[]> {
    const rows = await notebookRepository.listByUser(userId, trashed);
    return rows.map(serializeNotebook);
  },

  async createNotebook(
    userId: string,
    payload: CreateNotebookPayload
  ): Promise<NotebookDto> {
    if (payload.parentId) {
      const parentId = await notebookRepository.findOwnedId(
        payload.parentId,
        userId
      );
      if (!parentId) {
        throw new AppError(HTTP_STATUS.NOT_FOUND, BACKEND_MESSAGES.notebooks.parentNotFound);
      }
    }

    const created = await notebookRepository.create({
      userId,
      parentId: payload.parentId ?? null,
      nameCiphertext: Buffer.from(payload.nameCiphertext, "base64"),
      nameNonce: Buffer.from(payload.nameNonce, "base64"),
      descriptionCiphertext: payload.descriptionCiphertext
        ? Buffer.from(payload.descriptionCiphertext, "base64")
        : null,
      descriptionNonce: payload.descriptionNonce
        ? Buffer.from(payload.descriptionNonce, "base64")
        : null,
      color: payload.color ?? null,
      icon: payload.icon ?? null,
      isPinned: payload.isPinned ?? false,
      position: payload.position ?? 0,
      encryptionVersion: payload.encryptionVersion ?? 1,
    });

    return serializeNotebook(created);
  },

  async updateNotebook(
    userId: string,
    notebookId: string,
    payload: UpdateNotebookPayload
  ): Promise<NotebookDto> {
    if (payload.parentId !== undefined && payload.parentId !== null) {
      if (payload.parentId === notebookId) {
        throw new AppError(HTTP_STATUS.BAD_REQUEST, BACKEND_MESSAGES.notebooks.cannotBeOwnParent);
      }

      const parentId = await notebookRepository.findOwnedId(
        payload.parentId,
        userId
      );
      if (!parentId) {
        throw new AppError(HTTP_STATUS.NOT_FOUND, BACKEND_MESSAGES.notebooks.parentNotFound);
      }
    }

    const {
      nameCiphertext,
      nameNonce,
      descriptionCiphertext,
      descriptionNonce,
      deletedAt,
      trashLinkedNotes,
      ...rest
    } = payload;

    const now = new Date();
    const updateData: Record<string, unknown> = {
      ...rest,
      updatedAt: now,
    };

    if (nameCiphertext !== undefined) {
      updateData.nameCiphertext = Buffer.from(nameCiphertext, "base64");
    }
    if (nameNonce !== undefined) {
      updateData.nameNonce = Buffer.from(nameNonce, "base64");
    }
    if (descriptionCiphertext !== undefined) {
      updateData.descriptionCiphertext = descriptionCiphertext
        ? Buffer.from(descriptionCiphertext, "base64")
        : null;
    }
    if (descriptionNonce !== undefined) {
      updateData.descriptionNonce = descriptionNonce
        ? Buffer.from(descriptionNonce, "base64")
        : null;
    }
    if (deletedAt !== undefined) {
      updateData.deletedAt = deletedAt ? new Date(deletedAt) : null;
    }

    const updated = await db.transaction(async (tx) => {
      const [row] = await tx
        .update(notebooks)
        .set(updateData)
        .where(and(eq(notebooks.id, notebookId), eq(notebooks.userId, userId)))
        .returning();

      if (!row) return null;

      if (deletedAt && trashLinkedNotes) {
        await tx
          .update(notes)
          .set({ deletedAt: new Date(deletedAt), updatedAt: now })
          .where(
            and(eq(notes.notebookId, notebookId), eq(notes.userId, userId))
          );
      }

      return row;
    });

    if (!updated) {
      throw new AppError(HTTP_STATUS.NOT_FOUND, BACKEND_MESSAGES.notebooks.notFound);
    }

    return serializeNotebook(updated);
  },

  async deleteNotebook(
    userId: string,
    notebookId: string,
    notesAction: NotebookNotesAction = "unassign"
  ): Promise<{ deleted: true; id: string }> {
    try {
      const deletedId = await db.transaction(async (tx) => {
        const ownedId = await tx
          .select({ id: notebooks.id })
          .from(notebooks)
          .where(and(eq(notebooks.id, notebookId), eq(notebooks.userId, userId)))
          .limit(1);

        if (!ownedId[0]) return null;

        if (notesAction === "delete") {
          await tx
            .delete(notes)
            .where(
              and(eq(notes.notebookId, notebookId), eq(notes.userId, userId))
            );
        } else if (notesAction === "trash") {
          await tx
            .update(notes)
            .set({
              notebookId: null,
              deletedAt: new Date(),
              updatedAt: new Date(),
            })
            .where(
              and(eq(notes.notebookId, notebookId), eq(notes.userId, userId))
            );
        } else {
          await tx
            .update(notes)
            .set({ notebookId: null, updatedAt: new Date() })
            .where(
              and(eq(notes.notebookId, notebookId), eq(notes.userId, userId))
            );
        }

        // Detach child notebooks so ON DELETE RESTRICT never blocks parent deletion.
        await tx
          .update(notebooks)
          .set({ parentId: null, updatedAt: new Date() })
          .where(
            and(
              eq(notebooks.parentId, notebookId),
              eq(notebooks.userId, userId)
            )
          );

        const [deleted] = await tx
          .delete(notebooks)
          .where(and(eq(notebooks.id, notebookId), eq(notebooks.userId, userId)))
          .returning({ id: notebooks.id });

        return deleted?.id ?? null;
      });

      if (!deletedId) {
        throw new AppError(HTTP_STATUS.NOT_FOUND, BACKEND_MESSAGES.notebooks.notFound);
      }
      return { deleted: true, id: deletedId };
    } catch (err: unknown) {
      if (err instanceof AppError) throw err;
      const pgErr = err as { code?: string; cause?: { code?: string } };
      const code = pgErr.code ?? pgErr.cause?.code;
      if (code === "23503" || code === "23001") {
        throw new AppError(HTTP_STATUS.CONFLICT, BACKEND_MESSAGES.notebooks.deleteRestricted);
      }
      throw err;
    }
  },
};
