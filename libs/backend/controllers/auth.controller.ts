import { NextResponse } from "next/server";
import { BACKEND_MESSAGES } from "@/libs/messages/backend";
import { loginSchema, signupSchema } from "@/libs/validators/auth";
import {
  changePasswordSchema,
  deleteAccountSchema,
} from "@/libs/validators/preferences";
import { getSession, SESSION_COOKIE_NAME } from "@/libs/session";
import { handleControllerError } from "../errors";
import type { SessionMetadata } from "../models/auth.model";
import { authService } from "../services/auth.service";
import { HTTP_STATUS } from "../utils";

function extractSessionMetadata(req: Request): SessionMetadata {
  const forwardedFor = req.headers.get("x-forwarded-for");
  const ipAddress =
    forwardedFor?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    undefined;
  const deviceName = req.headers.get("user-agent")?.slice(0, 255) ?? undefined;
  return { deviceName, ipAddress };
}

export const authController = {
  async signup(req: Request) {
    try {
      const body = await req.json();
      const parsed = signupSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          {
            error: BACKEND_MESSAGES.common.validationFailed,
            details: parsed.error.flatten(),
          },
          { status: HTTP_STATUS.BAD_REQUEST }
        );
      }

      const result = await authService.signup(
        parsed.data,
        extractSessionMetadata(req)
      );
      return NextResponse.json(result, { status: HTTP_STATUS.CREATED });
    } catch (err) {
      return handleControllerError(err, BACKEND_MESSAGES.errors.auth.signup);
    }
  },

  async login(req: Request) {
    try {
      const body = await req.json();
      const parsed = loginSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          {
            error: BACKEND_MESSAGES.common.validationFailed,
            details: parsed.error.flatten(),
          },
          { status: HTTP_STATUS.BAD_REQUEST }
        );
      }

      const result = await authService.login(
        parsed.data,
        extractSessionMetadata(req)
      );
      return NextResponse.json(result);
    } catch (err) {
      return handleControllerError(err, BACKEND_MESSAGES.errors.auth.login);
    }
  },

  async logout() {
    try {
      const result = await authService.logout();
      return NextResponse.json(result);
    } catch (err) {
      return handleControllerError(err, BACKEND_MESSAGES.errors.auth.logout);
    }
  },

  async logoutAll() {
    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        { error: BACKEND_MESSAGES.common.unauthorized },
        { status: HTTP_STATUS.UNAUTHORIZED }
      );
    }

    try {
      const result = await authService.logoutAll(session.userId);
      const res = NextResponse.json(result);
      res.cookies.delete(SESSION_COOKIE_NAME);
      return res;
    } catch (err) {
      return handleControllerError(err, BACKEND_MESSAGES.errors.auth.logoutAll);
    }
  },

  async getEncryptionKeys() {
    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        { error: BACKEND_MESSAGES.common.unauthorized },
        { status: HTTP_STATUS.UNAUTHORIZED }
      );
    }

    try {
      const encryption = await authService.getEncryptionKeys(session.userId);
      return NextResponse.json({ encryption });
    } catch (err) {
      return handleControllerError(err, BACKEND_MESSAGES.errors.auth.getEncryptionKeys);
    }
  },

  async changePassword(req: Request) {
    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        { error: BACKEND_MESSAGES.common.unauthorized },
        { status: HTTP_STATUS.UNAUTHORIZED }
      );
    }

    try {
      const body = await req.json();
      const parsed = changePasswordSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          {
            error: BACKEND_MESSAGES.common.validationFailed,
            details: parsed.error.flatten(),
          },
          { status: HTTP_STATUS.BAD_REQUEST }
        );
      }

      const result = await authService.changePassword(
        session.userId,
        parsed.data
      );
      return NextResponse.json(result);
    } catch (err) {
      return handleControllerError(err, BACKEND_MESSAGES.errors.auth.changePassword);
    }
  },

  async deleteAccount(req: Request) {
    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        { error: BACKEND_MESSAGES.common.unauthorized },
        { status: HTTP_STATUS.UNAUTHORIZED }
      );
    }

    try {
      const body = await req.json();
      const parsed = deleteAccountSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: BACKEND_MESSAGES.common.validationFailed },
          { status: HTTP_STATUS.BAD_REQUEST }
        );
      }

      const result = await authService.deleteAccount(
        session.userId,
        parsed.data.password
      );
      const res = NextResponse.json(result);
      res.cookies.delete(SESSION_COOKIE_NAME);
      return res;
    } catch (err) {
      return handleControllerError(err, BACKEND_MESSAGES.errors.auth.deleteAccount);
    }
  },

  async me() {
    const session = await authService.getCurrentSession();
    if (!session) {
      const res = NextResponse.json(
        { authenticated: false },
        { status: HTTP_STATUS.UNAUTHORIZED }
      );
      res.cookies.delete(SESSION_COOKIE_NAME);
      return res;
    }
    return NextResponse.json({ authenticated: true, user: session });
  },
};
