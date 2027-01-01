import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/libs/db";
import { notes, userPreferences } from "@/libs/schema";
import { verifyPassword } from "@/libs/auth";
import { getSession } from "@/libs/session";
import { verifyLockPasswordSchema } from "@/libs/validators/preferences";
import { BACKEND_MESSAGES } from "@/libs/messages/backend";
import { HTTP_STATUS } from "@/libs/backend/utils";

export async function POST(req: Request) {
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

    const { scope, password, noteId } = parsed.data;

    if (scope === "app") {
      const [prefs] = await db
        .select({ appLockPasswordHash: userPreferences.appLockPasswordHash })
        .from(userPreferences)
        .where(eq(userPreferences.userId, session.userId))
        .limit(1);

      if (!prefs?.appLockPasswordHash) {
        return NextResponse.json({ valid: true });
      }

      const valid = await verifyPassword(password, prefs.appLockPasswordHash);
      if (!valid) {
        return NextResponse.json(
          { valid: false, error: BACKEND_MESSAGES.preferences.incorrectAppLockPassword },
          { status: HTTP_STATUS.UNAUTHORIZED }
        );
      }

      return NextResponse.json({ valid: true });
    }

    // Note lock verification
    let targetHash: string | null = null;
    if (noteId) {
      const [note] = await db
        .select({ lockPasswordHash: notes.lockPasswordHash })
        .from(notes)
        .where(and(eq(notes.id, noteId), eq(notes.userId, session.userId)))
        .limit(1);

      if (!note) {
        return NextResponse.json(
          { error: BACKEND_MESSAGES.notes.notFound },
          { status: HTTP_STATUS.NOT_FOUND }
        );
      }
      targetHash = note.lockPasswordHash ?? null;
    }

    if (!targetHash) {
      const [prefs] = await db
        .select({
          sharedNoteLockPasswordHash: userPreferences.sharedNoteLockPasswordHash,
        })
        .from(userPreferences)
        .where(eq(userPreferences.userId, session.userId))
        .limit(1);

      targetHash = prefs?.sharedNoteLockPasswordHash ?? null;
    }

    if (!targetHash) {
      return NextResponse.json(
        { valid: false, error: BACKEND_MESSAGES.preferences.noLockPasswordConfigured },
        { status: HTTP_STATUS.BAD_REQUEST }
      );
    }

    const valid = await verifyPassword(password, targetHash);
    if (!valid) {
      return NextResponse.json(
        { valid: false, error: BACKEND_MESSAGES.preferences.incorrectNoteLockPassword },
        { status: HTTP_STATUS.UNAUTHORIZED }
      );
    }

    return NextResponse.json({ valid: true });
  } catch (err) {
    console.error("Verify lock error:", err);
    return NextResponse.json(
      { error: BACKEND_MESSAGES.common.internalServerError },
      { status: HTTP_STATUS.INTERNAL_SERVER_ERROR }
    );
  }
}
