import { and, asc, eq, isNotNull, isNull } from "drizzle-orm";
import { db } from "@/libs/db";
import { notebooks } from "@/libs/schema";
import type { NotebookRow } from "../models/notebook.model";

export const notebookRepository = {
  async listByUser(userId: string, trashed = false): Promise<NotebookRow[]> {
    return db
      .select()
      .from(notebooks)
      .where(
        and(
          eq(notebooks.userId, userId),
          trashed ? isNotNull(notebooks.deletedAt) : isNull(notebooks.deletedAt)
        )
      )
      .orderBy(asc(notebooks.position), asc(notebooks.createdAt));
  },

  async findOwnedId(notebookId: string, userId: string): Promise<string | null> {
    const [row] = await db
      .select({ id: notebooks.id })
      .from(notebooks)
      .where(and(eq(notebooks.id, notebookId), eq(notebooks.userId, userId)))
      .limit(1);
    return row?.id ?? null;
  },

  async create(values: typeof notebooks.$inferInsert): Promise<NotebookRow> {
    const [created] = await db.insert(notebooks).values(values).returning();
    return created;
  },

  async updateByIdAndUser(
    notebookId: string,
    userId: string,
    updateData: Record<string, unknown>
  ): Promise<NotebookRow | null> {
    const [updated] = await db
      .update(notebooks)
      .set(updateData)
      .where(and(eq(notebooks.id, notebookId), eq(notebooks.userId, userId)))
      .returning();
    return updated ?? null;
  },

  async deleteByIdAndUser(
    notebookId: string,
    userId: string
  ): Promise<string | null> {
    const [deleted] = await db
      .delete(notebooks)
      .where(and(eq(notebooks.id, notebookId), eq(notebooks.userId, userId)))
      .returning({ id: notebooks.id });
    return deleted?.id ?? null;
  },
};
