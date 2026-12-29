import type { userEncryptionKeys, users } from "@/libs/schema";

export type UserRow = typeof users.$inferSelect;
export type UserEncryptionKeyRow = typeof userEncryptionKeys.$inferSelect;

export type AuthUserDto = {
  id: string;
  username: string;
  email: string;
};

export type LoginEncryptionDto = {
  kdfSalt: string;
  kdfParameters: UserEncryptionKeyRow["kdfParameters"];
  wrappedMasterKey: string;
  wrapNonce: string;
};

export type SessionMetadata = {
  deviceName?: string;
  ipAddress?: string;
};
