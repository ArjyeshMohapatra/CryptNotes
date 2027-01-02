import type { userPreferences } from "@/libs/schema";

export type UserPreferencesRow = typeof userPreferences.$inferSelect;

export type NoteLockMode = "shared" | "per_note";

export type ThemeMode = "system" | "dark" | "light";

export type SafePreferencesDto = {
  appLockEnabled: boolean;
  hasAppLockPassword: boolean;
  noteLockEnabled: boolean;
  noteLockMode: NoteLockMode;
  hasSharedNoteLockPassword: boolean;
  openTabIds: string[];
  theme: ThemeMode;
};

export type UpdatePreferencesPayload = {
  appLockEnabled?: boolean;
  appLockPassword?: string;
  currentAppLockPassword?: string;
  noteLockEnabled?: boolean;
  noteLockMode?: NoteLockMode;
  sharedNoteLockPassword?: string;
  openTabIds?: string[];
  theme?: ThemeMode;
};

export type VerifyLockPayload = {
  scope: "app" | "note";
  password: string;
  noteId?: string;
};
