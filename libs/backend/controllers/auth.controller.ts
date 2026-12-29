import { NextResponse } from "next/server";
import { BACKEND_MESSAGES } from "@/libs/messages/backend";
import { loginSchema, signupSchema } from "@/libs/validators/auth";
import { handleControllerError } from "../errors";
import type { SessionMetadata } from "../models/auth.model";
import { authService } from "../services/auth.service";
import { SESSION_COOKIE_NAME } from "@/libs/session";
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
      return handleControllerError(err, "Signup error");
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
      return handleControllerError(err, "Login error");
    }
  },

  async logout() {
    try {
      const result = await authService.logout();
      return NextResponse.json(result);
    } catch (err) {
      return handleControllerError(err, "Logout error");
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
