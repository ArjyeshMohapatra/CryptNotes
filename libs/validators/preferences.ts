import { z } from "zod";

export const noteLockModeSchema = z.enum(["shared", "per_note"]);

export const themeModeSchema = z.enum(["system", "dark", "light"]);

export const updatePreferencesSchema = z.object({
  appLockEnabled: z.boolean().optional(),
  appLockPassword: z.string().min(6).max(200).optional(),
  currentAppLockPassword: z.string().min(6).max(200).optional(),
  noteLockEnabled: z.boolean().optional(),
  noteLockMode: noteLockModeSchema.optional(),
  sharedNoteLockPassword: z.string().min(6).max(200).optional(),
  openTabIds: z.array(z.string().uuid()).max(100).optional(),
  theme: themeModeSchema.optional(),
});

export const verifyLockPasswordSchema = z.object({
  scope: z.enum(["app", "note"]),
  password: z.string().min(6).max(200),
  noteId: z.string().uuid().optional(),
});

export const resetAppLockSchema = z.object({
  accountPassword: z.string().min(6),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(6),
  newPassword: z.string().min(6),
  kdfSalt: z.base64(),
  kdfParameters: z.object({
    memorySize: z.number().int().positive(),
    iterations: z.number().int().positive(),
    parallelism: z.number().int().positive(),
  }),
  wrappedMasterKey: z.base64(),
  wrapNonce: z.base64(),
});

export const deleteAccountSchema = z.object({
  password: z.string().min(6),
});
