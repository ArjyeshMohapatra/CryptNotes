import { BACKEND_MESSAGES } from "@/libs/messages/backend";
import { serializeNoteBlock } from "@/libs/serializers";
import { AppError } from "../errors";
import { HTTP_STATUS } from "../utils";
import type {
  NoteBlockDto,
  UpsertNoteBlockPayload,
} from "../models/note.model";
import { noteBlockRepository } from "../repositories/note-block.repository";
import { noteRepository } from "../repositories/note.repository";

export const noteBlockService = {
  async listBlocks(userId: string, noteId: string): Promise<NoteBlockDto[]> {
    const ownedNoteId = await noteRepository.findOwnedId(noteId, userId);
    if (!ownedNoteId) {
      throw new AppError(HTTP_STATUS.NOT_FOUND, BACKEND_MESSAGES.notes.notFound);
    }

    const rows = await noteBlockRepository.listByNoteId(noteId);
    return rows.map(serializeNoteBlock);
  },

  async upsertBlock(
    userId: string,
    noteId: string,
    payload: UpsertNoteBlockPayload
  ): Promise<{ block: NoteBlockDto; noteUpdatedAt: string }> {
    const ownedNoteId = await noteRepository.findOwnedId(noteId, userId);
    if (!ownedNoteId) {
      throw new AppError(HTTP_STATUS.NOT_FOUND, BACKEND_MESSAGES.notes.notFound);
    }

    const now = new Date();
    const savedBlock = await noteBlockRepository.upsertForNote({
      noteId,
      userId,
      blockId: payload.blockId,
      type: payload.type,
      contentCiphertext: Buffer.from(payload.contentCiphertext, "base64"),
      contentNonce: Buffer.from(payload.contentNonce, "base64"),
      position: payload.position ?? 0,
      encryptionVersion: payload.encryptionVersion ?? 1,
      now,
    });

    if (!savedBlock) {
      throw new AppError(HTTP_STATUS.NOT_FOUND, BACKEND_MESSAGES.notes.blockNotFound);
    }

    return {
      block: serializeNoteBlock(savedBlock),
      noteUpdatedAt: now.toISOString(),
    };
  },
};
