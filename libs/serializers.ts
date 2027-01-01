import { noteBlocks, notebooks, notes } from "@/libs/schema";

export function serializeNotebook(row: typeof notebooks.$inferSelect) {
  return {
    ...row,
    nameCiphertext: row.nameCiphertext.toString("base64"),
    nameNonce: row.nameNonce.toString("base64"),
    descriptionCiphertext: row.descriptionCiphertext?.toString("base64") ?? null,
    descriptionNonce: row.descriptionNonce?.toString("base64") ?? null,
  };
}

export function serializeNote(row: typeof notes.$inferSelect) {
  const { lockPasswordHash: _lockPasswordHash, ...safeRow } = row;
  void _lockPasswordHash;
  return {
    ...safeRow,
    titleCiphertext: row.titleCiphertext.toString("base64"),
    titleNonce: row.titleNonce.toString("base64"),
  };
}

export function serializeNoteBlock(row: typeof noteBlocks.$inferSelect) {
  return {
    ...row,
    contentCiphertext: row.contentCiphertext.toString("base64"),
    contentNonce: row.contentNonce.toString("base64"),
  };
}
