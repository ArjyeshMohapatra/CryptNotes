import { hashPassword, verifyPassword } from "@/libs/auth";
import { BACKEND_MESSAGES } from "@/libs/messages/backend";
import { AppError } from "../errors";
import { HTTP_STATUS } from "../utils";
import type {
  SafePreferencesDto,
  ThemeMode,
  UpdatePreferencesPayload,
  UserPreferencesRow,
  VerifyLockPayload,
} from "../models/preferences.model";
import { authRepository } from "../repositories/auth.repository";
import { noteRepository } from "../repositories/note.repository";
import { preferencesRepository } from "../repositories/preferences.repository";

function normalizeTheme(raw: string | null | undefined): ThemeMode {
  if (raw === "dark" || raw === "light" || raw === "system") return raw;
  return "system";
}

function toSafePreferencesDto(
  row: UserPreferencesRow | null
): SafePreferencesDto {
  return {
    appLockEnabled: row?.appLockEnabled ?? false,
    hasAppLockPassword: Boolean(row?.appLockPasswordHash),
    noteLockEnabled: row?.noteLockEnabled ?? false,
    noteLockMode: row?.noteLockMode === "per_note" ? "per_note" : "shared",
    hasSharedNoteLockPassword: Boolean(row?.sharedNoteLockPasswordHash),
    openTabIds: Array.isArray(row?.openTabIds) ? row.openTabIds : [],
    theme: normalizeTheme(row?.theme),
  };
}

export const preferencesService = {
  async getPreferences(userId: string): Promise<SafePreferencesDto> {
    const row = await preferencesRepository.findByUserId(userId);
    return toSafePreferencesDto(row);
  },

  async updatePreferences(
    userId: string,
    data: UpdatePreferencesPayload
  ): Promise<SafePreferencesDto> {
    const existing = await preferencesRepository.findByUserId(userId);
    const now = new Date();

    if (
      data.appLockEnabled === false &&
      existing?.appLockEnabled &&
      existing.appLockPasswordHash
    ) {
      if (!data.currentAppLockPassword) {
        throw new AppError(
          HTTP_STATUS.BAD_REQUEST,
          BACKEND_MESSAGES.preferences.currentAppLockPasswordRequired
        );
      }
      const valid = await verifyPassword(
        data.currentAppLockPassword,
        existing.appLockPasswordHash
      );
      if (!valid) {
        throw new AppError(
          HTTP_STATUS.UNAUTHORIZED,
          BACKEND_MESSAGES.preferences.incorrectAppLockPassword
        );
      }
    }

    const nextAppLockPasswordHash = data.appLockPassword
      ? await hashPassword(data.appLockPassword)
      : data.appLockEnabled === false
        ? null
        : (existing?.appLockPasswordHash ?? null);

    const nextSharedNoteLockPasswordHash = data.sharedNoteLockPassword
      ? await hashPassword(data.sharedNoteLockPassword)
      : (existing?.sharedNoteLockPasswordHash ?? null);

    const nextAppLockEnabled =
      data.appLockEnabled ?? existing?.appLockEnabled ?? false;
    const nextNoteLockEnabled =
      data.noteLockEnabled ?? existing?.noteLockEnabled ?? false;
    const nextNoteLockMode =
      data.noteLockMode ??
      (existing?.noteLockMode === "per_note" ? "per_note" : "shared");
    const nextOpenTabIds =
      data.openTabIds ??
      (Array.isArray(existing?.openTabIds) ? existing.openTabIds : []);
    const nextTheme = data.theme ?? normalizeTheme(existing?.theme);

    if (nextAppLockEnabled && !nextAppLockPasswordHash) {
      throw new AppError(
        HTTP_STATUS.BAD_REQUEST,
        BACKEND_MESSAGES.preferences.appLockPasswordRequired
      );
    }

    if (
      nextNoteLockEnabled &&
      nextNoteLockMode === "shared" &&
      !nextSharedNoteLockPasswordHash
    ) {
      throw new AppError(
        HTTP_STATUS.BAD_REQUEST,
        BACKEND_MESSAGES.preferences.sharedNoteLockPasswordRequired
      );
    }

    const saved = await preferencesRepository.upsertForUser({
      userId,
      appLockEnabled: nextAppLockEnabled,
      appLockPasswordHash: nextAppLockPasswordHash,
      noteLockEnabled: nextNoteLockEnabled,
      noteLockMode: nextNoteLockMode,
      sharedNoteLockPasswordHash: nextSharedNoteLockPasswordHash,
      openTabIds: nextOpenTabIds,
      theme: nextTheme,
      updatedAt: now,
    });

    return toSafePreferencesDto(saved);
  },

  async verifyLockPassword(
    userId: string,
    payload: VerifyLockPayload
  ): Promise<{ valid: true }> {
    const { scope, password, noteId } = payload;

    if (scope === "app") {
      const prefs = await preferencesRepository.findByUserId(userId);
      if (!prefs?.appLockPasswordHash) {
        return { valid: true };
      }

      const valid = await verifyPassword(password, prefs.appLockPasswordHash);
      if (!valid) {
        throw new AppError(
          HTTP_STATUS.UNAUTHORIZED,
          BACKEND_MESSAGES.preferences.incorrectAppLockPassword
        );
      }

      return { valid: true };
    }

    let targetHash: string | null = null;
    if (noteId) {
      const note = await noteRepository.findByIdAndUser(noteId, userId);
      if (!note) {
        throw new AppError(
          HTTP_STATUS.NOT_FOUND,
          BACKEND_MESSAGES.notes.notFound
        );
      }
      targetHash = note.lockPasswordHash ?? null;
    }

    if (!targetHash) {
      const prefs = await preferencesRepository.findByUserId(userId);
      targetHash = prefs?.sharedNoteLockPasswordHash ?? null;
    }

    if (!targetHash) {
      throw new AppError(
        HTTP_STATUS.BAD_REQUEST,
        BACKEND_MESSAGES.preferences.noLockPasswordConfigured
      );
    }

    const valid = await verifyPassword(password, targetHash);
    if (!valid) {
      throw new AppError(
        HTTP_STATUS.UNAUTHORIZED,
        BACKEND_MESSAGES.preferences.incorrectNoteLockPassword
      );
    }

    return { valid: true };
  },

  async resetAppLock(
    userId: string,
    accountPassword: string
  ): Promise<{ status: true }> {
    const passwordHash = await authRepository.findPasswordHashByUserId(userId);
    if (!passwordHash) {
      throw new AppError(
        HTTP_STATUS.UNAUTHORIZED,
        BACKEND_MESSAGES.common.unauthorized
      );
    }

    const valid = await verifyPassword(accountPassword, passwordHash);
    if (!valid) {
      throw new AppError(
        HTTP_STATUS.UNAUTHORIZED,
        BACKEND_MESSAGES.auth.incorrectAccountPassword
      );
    }

    await preferencesRepository.resetAppLock(userId, new Date());
    return { status: true };
  },
};
