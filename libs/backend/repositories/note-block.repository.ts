import { and, asc, eq, sql } from "drizzle-orm";
import { db } from "@/libs/db";
import { noteBlocks, notes } from "@/libs/schema";
import type { NoteBlockRow, NoteBlockType } from "../models/note.model";

export const noteBlockRepository = {
  async listByNoteId(noteId: string): Promise<NoteBlockRow[]> {
    return db
      .select()
      .from(noteBlocks)
      .where(eq(noteBlocks.noteId, noteId))
      .orderBy(asc(noteBlocks.position), asc(noteBlocks.createdAt));
  },

  async upsertForNote(params: {
    noteId: string;
    userId: string;
    blockId?: string;
    type: NoteBlockType;
    contentCiphertext: Buffer;
    contentNonce: Buffer;
    position: number;
    encryptionVersion: number;
    now: Date;
  }): Promise<NoteBlockRow | null> {
    return db.transaction(async (tx) => {
      // Serialize concurrent upserts for the same note so two simultaneous
      // saves cannot both see "no block" and insert duplicate text blocks.
      await tx.execute(
        sql`SELECT id FROM notes WHERE id = ${params.noteId} FOR UPDATE`
      );

      let targetBlockId: string | undefined;

      if (params.blockId) {
        const [ownedBlock] = await tx
          .select({ id: noteBlocks.id })
          .from(noteBlocks)
          .where(
            and(
              eq(noteBlocks.id, params.blockId),
              eq(noteBlocks.noteId, params.noteId)
            )
          )
          .limit(1);

        targetBlockId = ownedBlock?.id;
      }

      if (!targetBlockId) {
        const [existing] = await tx
          .select({ id: noteBlocks.id })
          .from(noteBlocks)
          .where(
            and(
              eq(noteBlocks.noteId, params.noteId),
              eq(noteBlocks.type, params.type),
              eq(noteBlocks.position, params.position)
            )
          )
          .limit(1);

        targetBlockId = existing?.id;
      }

      let block: NoteBlockRow | null;
      if (targetBlockId) {
        const [updated] = await tx
          .update(noteBlocks)
          .set({
            type: params.type,
            contentCiphertext: params.contentCiphertext,
            contentNonce: params.contentNonce,
            position: params.position,
            encryptionVersion: params.encryptionVersion,
            updatedAt: params.now,
          })
          .where(
            and(
              eq(noteBlocks.id, targetBlockId),
              eq(noteBlocks.noteId, params.noteId)
            )
          )
          .returning();

        block = updated ?? null;
      } else {
        const [inserted] = await tx
          .insert(noteBlocks)
          .values({
            noteId: params.noteId,
            type: params.type,
            contentCiphertext: params.contentCiphertext,
            contentNonce: params.contentNonce,
            position: params.position,
            encryptionVersion: params.encryptionVersion,
            updatedAt: params.now,
          })
          .returning();

        block = inserted;
      }

      if (block) {
        await tx
          .update(notes)
          .set({ updatedAt: params.now })
          .where(
            and(eq(notes.id, params.noteId), eq(notes.userId, params.userId))
          );
      }

      return block;
    });
  },
};
