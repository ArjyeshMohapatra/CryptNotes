import { hashPassword, verifyPassword } from "@/libs/auth";
import { clearSession, createSession, getSession } from "@/libs/session";
import { BACKEND_MESSAGES } from "@/libs/messages/backend";
import type { LoginInput, SignupInput } from "@/libs/validators/auth";
import { AppError } from "../errors";
import { HTTP_STATUS } from "../utils";
import type { AuthUserDto, LoginEncryptionDto, SessionMetadata } from "../models/auth.model";
import { authRepository } from "../repositories/auth.repository";

export const authService = {
  async signup(
    input: SignupInput,
    meta: SessionMetadata
  ): Promise<{ status: true; user: AuthUserDto }> {
    const existing = await authRepository.findUserByEmailOrUsername(
      input.email,
      input.username
    );
    if (existing) {
      throw new AppError(HTTP_STATUS.CONFLICT, BACKEND_MESSAGES.auth.userAlreadyExists);
    }

    const passwordHash = await hashPassword(input.password);
    const createdUser = await authRepository.createUserWithEncryptionKeys({
      username: input.username,
      email: input.email,
      passwordHash,
      kdfSalt: Buffer.from(input.kdfSalt, "base64"),
      kdfParameters: input.kdfParameters,
      wrappedMasterKey: Buffer.from(input.wrappedMasterKey, "base64"),
      wrapNonce: Buffer.from(input.wrapNonce, "base64"),
    });

    await createSession(createdUser.id, meta.deviceName, meta.ipAddress);
    return { status: true, user: createdUser };
  },

  async login(
    input: LoginInput,
    meta: SessionMetadata
  ): Promise<{ status: true; user: AuthUserDto; encryption: LoginEncryptionDto; }> {
    const user = await authRepository.findUserByEmailAndUsername( input.email, input.username );
    if (!user) {
      throw new AppError(HTTP_STATUS.UNAUTHORIZED, BACKEND_MESSAGES.auth.invalidCredentials);
    }

    const isValid = await verifyPassword(input.password, user.passwordHash);
    if (!isValid) {
      throw new AppError(HTTP_STATUS.UNAUTHORIZED, BACKEND_MESSAGES.auth.invalidCredentials);
    }

    const keyRow = await authRepository.findEncryptionKeysByUserId(user.id);
    if (!keyRow) {
      throw new AppError(
        HTTP_STATUS.INTERNAL_SERVER_ERROR,
        BACKEND_MESSAGES.auth.encryptionKeysNotFound
      );
    }

    await createSession(user.id, meta.deviceName, meta.ipAddress);

    return {
      status: true,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
      },
      encryption: {
        kdfSalt: keyRow.kdfSalt.toString("base64"),
        kdfParameters: keyRow.kdfParameters,
        wrappedMasterKey: keyRow.wrappedMasterKey.toString("base64"),
        wrapNonce: keyRow.wrapNonce.toString("base64"),
      },
    };
  },

  async logout() {
    await clearSession();
    return { status: true };
  },

  async logoutAll(userId: string) {
    await authRepository.deleteAllSessionsByUserId(userId);
    return { status: true };
  },

  async getEncryptionKeys(userId: string): Promise<LoginEncryptionDto> {
    const keyRow = await authRepository.findEncryptionKeysByUserId(userId);
    if (!keyRow) {
      throw new AppError(
        HTTP_STATUS.INTERNAL_SERVER_ERROR,
        BACKEND_MESSAGES.auth.encryptionKeysNotFound
      );
    }

    return {
      kdfSalt: keyRow.kdfSalt.toString("base64"),
      kdfParameters: keyRow.kdfParameters,
      wrappedMasterKey: keyRow.wrappedMasterKey.toString("base64"),
      wrapNonce: keyRow.wrapNonce.toString("base64"),
    };
  },

  async changePassword(
    userId: string,
    input: {
      currentPassword: string;
      newPassword: string;
      kdfSalt: string;
      kdfParameters: {
        memorySize: number;
        iterations: number;
        parallelism: number;
      };
      wrappedMasterKey: string;
      wrapNonce: string;
    }
  ): Promise<{ status: true }> {
    const passwordHash = await authRepository.findPasswordHashByUserId(userId);
    if (!passwordHash) {
      throw new AppError(
        HTTP_STATUS.UNAUTHORIZED,
        BACKEND_MESSAGES.common.unauthorized
      );
    }

    const isValid = await verifyPassword(input.currentPassword, passwordHash);
    if (!isValid) {
      throw new AppError(
        HTTP_STATUS.UNAUTHORIZED,
        BACKEND_MESSAGES.auth.currentPasswordIncorrect
      );
    }

    const nextHash = await hashPassword(input.newPassword);
    await authRepository.updatePasswordAndKeys({
      userId,
      passwordHash: nextHash,
      kdfSalt: Buffer.from(input.kdfSalt, "base64"),
      kdfParameters: input.kdfParameters,
      wrappedMasterKey: Buffer.from(input.wrappedMasterKey, "base64"),
      wrapNonce: Buffer.from(input.wrapNonce, "base64"),
      now: new Date(),
    });

    return { status: true };
  },

  async deleteAccount(
    userId: string,
    password: string
  ): Promise<{ deleted: true }> {
    const passwordHash = await authRepository.findPasswordHashByUserId(userId);
    if (!passwordHash) {
      throw new AppError(
        HTTP_STATUS.UNAUTHORIZED,
        BACKEND_MESSAGES.common.unauthorized
      );
    }

    const isValid = await verifyPassword(password, passwordHash);
    if (!isValid) {
      throw new AppError(
        HTTP_STATUS.UNAUTHORIZED,
        BACKEND_MESSAGES.auth.incorrectPassword
      );
    }

    await authRepository.deleteUserById(userId);
    return { deleted: true };
  },

  async getCurrentSession() {
    return getSession();
  },
};
