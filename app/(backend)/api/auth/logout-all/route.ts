import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/libs/db";
import { userSessions } from "@/libs/schema";
import { getSession, SESSION_COOKIE_NAME } from "@/libs/session";
import { BACKEND_MESSAGES } from "@/libs/messages/backend";

export async function POST() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json(
      { error: BACKEND_MESSAGES.common.unauthorized },
      { status: 401 }
    );
  }

  try {
    await db
      .delete(userSessions)
      .where(eq(userSessions.userId, session.userId));

    const res = NextResponse.json({ status: true });
    res.cookies.delete(SESSION_COOKIE_NAME);
    return res;
  } catch (err) {
    console.error("Logout all devices error:", err);
    return NextResponse.json(
      { error: BACKEND_MESSAGES.common.internalServerError },
      { status: 500 }
    );
  }
}
