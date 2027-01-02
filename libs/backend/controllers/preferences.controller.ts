import { NextResponse } from "next/server";
import { BACKEND_MESSAGES } from "@/libs/messages/backend";
import { getSession } from "@/libs/session";
import {
  resetAppLockSchema,
  updatePreferencesSchema,
  verifyLockPasswordSchema,
} from "@/libs/validators/preferences";
import { handleControllerError } from "../errors";
import { preferencesService } from "../services/preferences.service";
import { HTTP_STATUS } from "../utils";

export const preferencesController = {
  async get() {
    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        { error: BACKEND_MESSAGES.common.unauthorized },
        { status: HTTP_STATUS.UNAUTHORIZED }
      );
    }

    try {
      const preferences = await preferencesService.getPreferences(
        session.userId
      );
      return NextResponse.json({ preferences });
    } catch (err) {
      return handleControllerError(err, BACKEND_MESSAGES.errors.preferences.get);
    }
  },

  async update(req: Request) {
    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        { error: BACKEND_MESSAGES.common.unauthorized },
        { status: HTTP_STATUS.UNAUTHORIZED }
      );
    }

    try {
      const body = await req.json();
      const parsed = updatePreferencesSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          {
            error: BACKEND_MESSAGES.common.validationFailed,
            details: parsed.error.flatten(),
          },
          { status: HTTP_STATUS.BAD_REQUEST }
        );
      }

      const preferences = await preferencesService.updatePreferences(
        session.userId,
        parsed.data
      );
      return NextResponse.json({ preferences });
    } catch (err) {
      return handleControllerError(err, BACKEND_MESSAGES.errors.preferences.update);
    }
  },

  async verifyLock(req: Request) {
    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        { error: BACKEND_MESSAGES.common.unauthorized },
        { status: HTTP_STATUS.UNAUTHORIZED }
      );
    }

    try {
      const body = await req.json();
      const parsed = verifyLockPasswordSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: BACKEND_MESSAGES.common.validationFailed },
          { status: HTTP_STATUS.BAD_REQUEST }
        );
      }

      const result = await preferencesService.verifyLockPassword(
        session.userId,
        parsed.data
      );
      return NextResponse.json(result);
    } catch (err) {
      return handleControllerError(err, BACKEND_MESSAGES.errors.preferences.verifyLock);
    }
  },

  async resetAppLock(req: Request) {
    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        { error: BACKEND_MESSAGES.common.unauthorized },
        { status: HTTP_STATUS.UNAUTHORIZED }
      );
    }

    try {
      const body = await req.json();
      const parsed = resetAppLockSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: BACKEND_MESSAGES.common.validationFailed },
          { status: HTTP_STATUS.BAD_REQUEST }
        );
      }

      const result = await preferencesService.resetAppLock(
        session.userId,
        parsed.data.accountPassword
      );
      return NextResponse.json(result);
    } catch (err) {
      return handleControllerError(err, BACKEND_MESSAGES.errors.preferences.resetAppLock);
    }
  },
};
