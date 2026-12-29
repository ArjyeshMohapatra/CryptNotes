import { and, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/libs/db";
import { notes } from "@/libs/schema";
import type { NoteRow } from "../models/note.model";

export const noteRepository = {
  async listByUser(
    userId: string,
    notebookId?: string | null
  ): Promise<NoteRow[]> {
    const conditions = notebookId
      ? and(
          eq(notes.userId, userId),
          eq(notes.notebookId, notebookId),
          isNull(notes.deletedAt)
        )
      : and(eq(notes.userId, userId), isNull(notes.deletedAt));

    return db
      .select()
      .from(notes)
      .where(conditions)
      .orderBy(desc(notes.isPinned), desc(notes.updatedAt));
  },

  async findByIdAndUser(
    noteId: string,
    userId: string
  ): Promise<NoteRow | null> {
    const [row] = await db
      .select()
      .from(notes)
      .where(and(eq(notes.id, noteId), eq(notes.userId, userId)))
      .limit(1);
    return row ?? null;
  },

  async findOwnedId(noteId: string, userId: string): Promise<string | null> {
    const [row] = await db
      .select({ id: notes.id })
      .from(notes)
      .where(and(eq(notes.id, noteId), eq(notes.userId, userId)))
      .limit(1);
    return row?.id ?? null;
  },

  async create(values: typeof notes.$inferInsert): Promise<NoteRow> {
    const [created] = await db.insert(notes).values(values).returning();
    return created;
  },

  async updateByIdAndUser(
    noteId: string,
    userId: string,
    updateData: Record<string, unknown>
  ): Promise<NoteRow | null> {
    const [updated] = await db
      .update(notes)
      .set(updateData)
      .where(and(eq(notes.id, noteId), eq(notes.userId, userId)))
      .returning();
    return updated ?? null;
  },

  async deleteByIdAndUser(
    noteId: string,
    userId: string
  ): Promise<string | null> {
    const [deleted] = await db
      .delete(notes)
      .where(and(eq(notes.id, noteId), eq(notes.userId, userId)))
      .returning({ id: notes.id });
    return deleted?.id ?? null;
  },
};
