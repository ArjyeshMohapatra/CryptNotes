import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/libs/db";
import { userPreferences, users } from "@/libs/schema";
import { verifyPassword } from "@/libs/auth";
import { getSession } from "@/libs/session";
import { resetAppLockSchema } from "@/libs/validators/preferences";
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
    const parsed = resetAppLockSchema.safeParse(body);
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

    const valid = await verifyPassword(
      parsed.data.accountPassword,
      user.passwordHash
    );
    if (!valid) {
      return NextResponse.json(
        { error: BACKEND_MESSAGES.auth.incorrectAccountPassword },
        { status: HTTP_STATUS.UNAUTHORIZED }
      );
    }

    await db
      .update(userPreferences)
      .set({
        appLockEnabled: false,
        appLockPasswordHash: null,
        updatedAt: new Date(),
      })
      .where(eq(userPreferences.userId, session.userId));

    return NextResponse.json({ status: true });
  } catch (err) {
    console.error("Reset app lock error:", err);
    return NextResponse.json(
      { error: BACKEND_MESSAGES.common.internalServerError },
      { status: HTTP_STATUS.INTERNAL_SERVER_ERROR }
    );
  }
}
