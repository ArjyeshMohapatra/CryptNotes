import { eq } from "drizzle-orm";
import { db } from "@/libs/db";
import { userPreferences } from "@/libs/schema";
import type { UserPreferencesRow } from "../models/preferences.model";

export const preferencesRepository = {
  async findByUserId(userId: string): Promise<UserPreferencesRow | null> {
    const [row] = await db
      .select()
      .from(userPreferences)
      .where(eq(userPreferences.userId, userId))
      .limit(1);
    return row ?? null;
  },

  async upsertForUser(
    values: typeof userPreferences.$inferInsert
  ): Promise<UserPreferencesRow> {
    const [saved] = await db
      .insert(userPreferences)
      .values(values)
      .onConflictDoUpdate({
        target: userPreferences.userId,
        set: {
          appLockEnabled: values.appLockEnabled,
          appLockPasswordHash: values.appLockPasswordHash,
          noteLockEnabled: values.noteLockEnabled,
          noteLockMode: values.noteLockMode,
          sharedNoteLockPasswordHash: values.sharedNoteLockPasswordHash,
          openTabIds: values.openTabIds,
          theme: values.theme,
          updatedAt: values.updatedAt,
        },
      })
      .returning();
    return saved;
  },

  async resetAppLock(userId: string, now: Date): Promise<void> {
    await db
      .update(userPreferences)
      .set({
        appLockEnabled: false,
        appLockPasswordHash: null,
        updatedAt: now,
      })
      .where(eq(userPreferences.userId, userId));
  },
};
