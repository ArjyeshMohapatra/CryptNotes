import { z } from "zod";

export const noteLockModeSchema = z.enum(["shared", "per_note"]);

export const updatePreferencesSchema = z.object({
  appLockEnabled: z.boolean().optional(),
  appLockPassword: z.string().min(4).max(200).optional(),
  currentAppLockPassword: z.string().min(1).max(200).optional(),
  noteLockEnabled: z.boolean().optional(),
  noteLockMode: noteLockModeSchema.optional(),
  sharedNoteLockPassword: z.string().min(4).max(200).optional(),
  openTabIds: z.array(z.string().uuid()).max(100).optional(),
});

export const verifyLockPasswordSchema = z.object({
  scope: z.enum(["app", "note"]),
  password: z.string().min(1).max(200),
  noteId: z.string().uuid().optional(),
});

export const resetAppLockSchema = z.object({
  accountPassword: z.string().min(1),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(1),
  kdfSalt: z.string().min(1),
  kdfParameters: z.object({
    memorySize: z.number().int().positive(),
    iterations: z.number().int().positive(),
    parallelism: z.number().int().positive(),
  }),
  wrappedMasterKey: z.string().min(1),
  wrapNonce: z.string().min(1),
});

export const deleteAccountSchema = z.object({
  password: z.string().min(1),
});
