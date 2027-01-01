import { z } from "zod";
import { BACKEND_MESSAGES } from "@/libs/messages/backend";

export const createNotebookSchema = z
  .object({
    parentId: z.string().uuid().nullable().optional(),
    nameCiphertext: z.string().min(1),
    nameNonce: z.string().min(1),
    descriptionCiphertext: z.string().min(1).nullable().optional(),
    descriptionNonce: z.string().min(1).nullable().optional(),
    color: z.string().max(50).nullable().optional(),
    icon: z.string().max(100).nullable().optional(),
    isPinned: z.boolean().optional(),
    position: z.number().int().min(0).optional(),
    encryptionVersion: z.number().int().min(1).optional(),
  })
  .refine(
    (d) => (d.nameCiphertext === undefined) === (d.nameNonce === undefined),
    { message: BACKEND_MESSAGES.validation.namePairRequired }
  )
  .refine(
    (d) => (d.descriptionCiphertext == null) === (d.descriptionNonce == null),
    { message: BACKEND_MESSAGES.validation.descriptionPairRequired }
  );

export const updateNotebookSchema = z
  .object({
    parentId: z.string().uuid().nullable().optional(),
    nameCiphertext: z.string().min(1).optional(),
    nameNonce: z.string().min(1).optional(),
    descriptionCiphertext: z.string().min(1).nullable().optional(),
    descriptionNonce: z.string().min(1).nullable().optional(),
    color: z.string().max(50).nullable().optional(),
    icon: z.string().max(100).nullable().optional(),
    isPinned: z.boolean().optional(),
    position: z.number().int().min(0).optional(),
    deletedAt: z.string().datetime().nullable().optional(),
    trashLinkedNotes: z.boolean().optional(),
    encryptionVersion: z.number().int().min(1).optional(),
  })
  .refine(
    (d) => (d.nameCiphertext === undefined) === (d.nameNonce === undefined),
    { message: BACKEND_MESSAGES.validation.namePairRequired }
  )
  .refine(
    (d) =>
      (d.descriptionCiphertext === undefined && d.descriptionNonce === undefined) ||
      (d.descriptionCiphertext == null) === (d.descriptionNonce == null),
    { message: BACKEND_MESSAGES.validation.descriptionPairRequired }
  );

export const createNoteSchema = z.object({
  notebookId: z.string().uuid().nullable().optional(),
  titleCiphertext: z.string().min(1),
  titleNonce: z.string().min(1),
  isFavorite: z.boolean().optional(),
  isPinned: z.boolean().optional(),
  isArchived: z.boolean().optional(),
  isReadonly: z.boolean().optional(),
  isLocked: z.boolean().optional(),
  lockPassword: z.string().min(6).max(200).nullable().optional(),
  position: z.number().int().min(0).optional(),
  encryptionVersion: z.number().int().min(1).optional(),
})
.refine(
  (d) => (d.titleCiphertext === undefined) === (d.titleNonce === undefined),
  { message: BACKEND_MESSAGES.validation.titlePairRequired }
);

export const updateNoteSchema = z.object({
  notebookId: z.string().uuid().nullable().optional(),
  titleCiphertext: z.string().min(1).optional(),
  titleNonce: z.string().min(1).optional(),
  isFavorite: z.boolean().optional(),
  isPinned: z.boolean().optional(),
  isArchived: z.boolean().optional(),
  isReadonly: z.boolean().optional(),
  isLocked: z.boolean().optional(),
  lockPassword: z.string().min(6).max(200).nullable().optional(),
  position: z.number().int().min(0).optional(),
  deletedAt: z.string().datetime().nullable().optional(),
  encryptionVersion: z.number().int().min(1).optional(),
})
.refine(
  (d) => (d.titleCiphertext === undefined) === (d.titleNonce === undefined),
  { message: BACKEND_MESSAGES.validation.titlePairRequired }
);

export const noteBlockTypeSchema = z.enum([
  "text",
  "drawing",
  "code",
  "image",
  "attachment",
  "other",
]);

export const upsertNoteBlockSchema = z
  .object({
    blockId: z.string().uuid().optional(),
    type: noteBlockTypeSchema.default("text"),
    contentCiphertext: z.string().min(1),
    contentNonce: z.string().min(1),
    position: z.number().int().min(0).optional(),
    encryptionVersion: z.number().int().min(1).optional(),
  })
  .refine(
    (d) => (d.contentCiphertext === undefined) === (d.contentNonce === undefined),
    { message: BACKEND_MESSAGES.validation.contentPairRequired }
  );