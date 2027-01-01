import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/libs/db";
import { users } from "@/libs/schema";
import { verifyPassword } from "@/libs/auth";
import { getSession, SESSION_COOKIE_NAME } from "@/libs/session";
import { deleteAccountSchema } from "@/libs/validators/preferences";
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
    const parsed = deleteAccountSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: BACKEND_MESSAGES.common.validationFailed },
        { status: HTTP_STATUS.BAD_REQUEST }
      );
    }

    const [user] = await db
      .select({ passwordHash: users.passwordHash })
      .from(users)
      .where(eq(users.id, session.userId))
      .limit(1);

    if (!user) {
      return NextResponse.json(
        { error: BACKEND_MESSAGES.common.unauthorized },
        { status: HTTP_STATUS.UNAUTHORIZED }
      );
    }

    const isValid = await verifyPassword(parsed.data.password, user.passwordHash);
    if (!isValid) {
      return NextResponse.json(
        { error: BACKEND_MESSAGES.auth.incorrectPassword },
        { status: HTTP_STATUS.UNAUTHORIZED }
      );
    }

    // Deleting the user cascades to sessions, keys, preferences, notebooks, notes & blocks.
    await db.delete(users).where(eq(users.id, session.userId));

    const res = NextResponse.json({ deleted: true });
    res.cookies.delete(SESSION_COOKIE_NAME);
    return res;
  } catch (err) {
    console.error("Delete account error:", err);
    return NextResponse.json(
      { error: BACKEND_MESSAGES.common.internalServerError },
      { status: HTTP_STATUS.INTERNAL_SERVER_ERROR }
    );
  }
}
