import { and, eq, or } from "drizzle-orm";
import { db } from "@/libs/db";
import { userEncryptionKeys, users, userSessions } from "@/libs/schema";
import type { AuthUserDto } from "../models/auth.model";

export const authRepository = {
  async findUserByEmailOrUsername(email: string, username: string) {
    const [row] = await db
      .select({ id: users.id })
      .from(users)
      .where(or(eq(users.email, email), eq(users.username, username)))
      .limit(1);
    return row ?? null;
  },

  async findUserByEmailAndUsername(email: string, username: string) {
    const [row] = await db
      .select({
        id: users.id,
        username: users.username,
        email: users.email,
        passwordHash: users.passwordHash,
      })
      .from(users)
      .where(and(eq(users.email, email), eq(users.username, username)))
      .limit(1);
    return row ?? null;
  },

  async findEncryptionKeysByUserId(userId: string) {
    const [row] = await db
      .select({
        kdfSalt: userEncryptionKeys.kdfSalt,
        kdfParameters: userEncryptionKeys.kdfParameters,
        wrappedMasterKey: userEncryptionKeys.wrappedMasterKey,
        wrapNonce: userEncryptionKeys.wrapNonce,
      })
      .from(userEncryptionKeys)
      .where(eq(userEncryptionKeys.userId, userId))
      .limit(1);
    return row ?? null;
  },

  async createUserWithEncryptionKeys(params: {
    username: string;
    email: string;
    passwordHash: string;
    kdfSalt: Buffer;
    kdfParameters: {
      memorySize: number;
      iterations: number;
      parallelism: number;
    };
    wrappedMasterKey: Buffer;
    wrapNonce: Buffer;
  }): Promise<AuthUserDto> {
    return db.transaction(async (tx) => {
      const [newUser] = await tx
        .insert(users)
        .values({
          username: params.username,
          email: params.email,
          passwordHash: params.passwordHash,
        })
        .returning({
          id: users.id,
          username: users.username,
          email: users.email,
        });

      await tx.insert(userEncryptionKeys).values({
        userId: newUser.id,
        kdfSalt: params.kdfSalt,
        kdfParameters: params.kdfParameters,
        wrappedMasterKey: params.wrappedMasterKey,
        wrapNonce: params.wrapNonce,
      });

      return newUser;
    });
  },

  async findPasswordHashByUserId(userId: string): Promise<string | null> {
    const [row] = await db
      .select({ passwordHash: users.passwordHash })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    return row?.passwordHash ?? null;
  },

  async updatePasswordAndKeys(params: {
    userId: string;
    passwordHash: string;
    kdfSalt: Buffer;
    kdfParameters: {
      memorySize: number;
      iterations: number;
      parallelism: number;
    };
    wrappedMasterKey: Buffer;
    wrapNonce: Buffer;
    now: Date;
  }): Promise<void> {
    await db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({ passwordHash: params.passwordHash, updatedAt: params.now })
        .where(eq(users.id, params.userId));

      await tx
        .update(userEncryptionKeys)
        .set({
          kdfSalt: params.kdfSalt,
          kdfParameters: params.kdfParameters,
          wrappedMasterKey: params.wrappedMasterKey,
          wrapNonce: params.wrapNonce,
          updatedAt: params.now,
        })
        .where(eq(userEncryptionKeys.userId, params.userId));
    });
  },

  async deleteUserById(userId: string): Promise<void> {
    await db.delete(users).where(eq(users.id, userId));
  },

  async deleteAllSessionsByUserId(userId: string): Promise<void> {
    await db.delete(userSessions).where(eq(userSessions.userId, userId));
  },
};
