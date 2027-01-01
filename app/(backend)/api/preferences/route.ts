import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/libs/db";
import { userPreferences } from "@/libs/schema";
import { hashPassword, verifyPassword } from "@/libs/auth";
import { getSession } from "@/libs/session";
import { updatePreferencesSchema } from "@/libs/validators/preferences";
import { BACKEND_MESSAGES } from "@/libs/messages/backend";
import { HTTP_STATUS } from "@/libs/backend/utils";

function toSafePreferencesDto(
  row: typeof userPreferences.$inferSelect | undefined
) {
  return {
    appLockEnabled: row?.appLockEnabled ?? false,
    hasAppLockPassword: Boolean(row?.appLockPasswordHash),
    noteLockEnabled: row?.noteLockEnabled ?? false,
    noteLockMode:
      row?.noteLockMode === "per_note" ? ("per_note" as const) : ("shared" as const),
    hasSharedNoteLockPassword: Boolean(row?.sharedNoteLockPasswordHash),
    openTabIds: Array.isArray(row?.openTabIds) ? row.openTabIds : [],
  };
}

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json(
      { error: BACKEND_MESSAGES.common.unauthorized },
      { status: HTTP_STATUS.UNAUTHORIZED }
    );
  }

  try {
    const [row] = await db
      .select()
      .from(userPreferences)
      .where(eq(userPreferences.userId, session.userId))
      .limit(1);

    return NextResponse.json({ preferences: toSafePreferencesDto(row) });
  } catch (err) {
    console.error("Get preferences error:", err);
    return NextResponse.json(
      { error: BACKEND_MESSAGES.common.internalServerError },
      { status: HTTP_STATUS.INTERNAL_SERVER_ERROR }
    );
  }
}

export async function PATCH(req: Request) {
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

    const [existing] = await db
      .select()
      .from(userPreferences)
      .where(eq(userPreferences.userId, session.userId))
      .limit(1);

    const data = parsed.data;
    const now = new Date();

    // If turning App Lock OFF while already enabled with a password, require verification.
    if (
      data.appLockEnabled === false &&
      existing?.appLockEnabled &&
      existing.appLockPasswordHash
    ) {
      if (!data.currentAppLockPassword) {
        return NextResponse.json(
          { error: BACKEND_MESSAGES.preferences.currentAppLockPasswordRequired },
          { status: HTTP_STATUS.BAD_REQUEST }
        );
      }
      const valid = await verifyPassword(
        data.currentAppLockPassword,
        existing.appLockPasswordHash
      );
      if (!valid) {
        return NextResponse.json(
          { error: BACKEND_MESSAGES.preferences.incorrectAppLockPassword },
          { status: HTTP_STATUS.UNAUTHORIZED }
        );
      }
    }

    const nextAppLockPasswordHash = data.appLockPassword
      ? await hashPassword(data.appLockPassword)
      : data.appLockEnabled === false
        ? null
        : (existing?.appLockPasswordHash ?? null);

    const nextSharedNoteLockPasswordHash = data.sharedNoteLockPassword
      ? await hashPassword(data.sharedNoteLockPassword)
      : (existing?.sharedNoteLockPasswordHash ?? null);

    const nextAppLockEnabled =
      data.appLockEnabled ?? existing?.appLockEnabled ?? false;
    const nextNoteLockEnabled =
      data.noteLockEnabled ?? existing?.noteLockEnabled ?? false;
    const nextNoteLockMode =
      data.noteLockMode ??
      (existing?.noteLockMode === "per_note" ? "per_note" : "shared");
    const nextOpenTabIds =
      data.openTabIds ??
      (Array.isArray(existing?.openTabIds) ? existing.openTabIds : []);

    if (nextAppLockEnabled && !nextAppLockPasswordHash) {
      return NextResponse.json(
        { error: BACKEND_MESSAGES.preferences.appLockPasswordRequired },
        { status: HTTP_STATUS.BAD_REQUEST }
      );
    }

    if (
      nextNoteLockEnabled &&
      nextNoteLockMode === "shared" &&
      !nextSharedNoteLockPasswordHash
    ) {
      return NextResponse.json(
        { error: BACKEND_MESSAGES.preferences.sharedNoteLockPasswordRequired },
        { status: HTTP_STATUS.BAD_REQUEST }
      );
    }

    const [saved] = await db
      .insert(userPreferences)
      .values({
        userId: session.userId,
        appLockEnabled: nextAppLockEnabled,
        appLockPasswordHash: nextAppLockPasswordHash,
        noteLockEnabled: nextNoteLockEnabled,
        noteLockMode: nextNoteLockMode,
        sharedNoteLockPasswordHash: nextSharedNoteLockPasswordHash,
        openTabIds: nextOpenTabIds,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: userPreferences.userId,
        set: {
          appLockEnabled: nextAppLockEnabled,
          appLockPasswordHash: nextAppLockPasswordHash,
          noteLockEnabled: nextNoteLockEnabled,
          noteLockMode: nextNoteLockMode,
          sharedNoteLockPasswordHash: nextSharedNoteLockPasswordHash,
          openTabIds: nextOpenTabIds,
          updatedAt: now,
        },
      })
      .returning();

    return NextResponse.json({ preferences: toSafePreferencesDto(saved) });
  } catch (err) {
    console.error("Update preferences error:", err);
    return NextResponse.json(
      { error: BACKEND_MESSAGES.common.internalServerError },
      { status: HTTP_STATUS.INTERNAL_SERVER_ERROR }
    );
  }
}
