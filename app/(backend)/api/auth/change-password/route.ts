import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/libs/db";
import { userEncryptionKeys, users } from "@/libs/schema";
import { hashPassword, verifyPassword } from "@/libs/auth";
import { getSession } from "@/libs/session";
import { changePasswordSchema } from "@/libs/validators/preferences";
import { BACKEND_MESSAGES } from "@/libs/messages/backend";
import { HTTP_STATUS } from "@/libs/backend/utils";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json(
      { error: BACKEND_MESSAGES.common.unauthorized },
      { status: HTTP_STATUS.UNAUTHORIZED }
    );
  }

  try {
    const [keyRow] = await db
      .select({
        kdfSalt: userEncryptionKeys.kdfSalt,
        kdfParameters: userEncryptionKeys.kdfParameters,
        wrappedMasterKey: userEncryptionKeys.wrappedMasterKey,
        wrapNonce: userEncryptionKeys.wrapNonce,
      })
      .from(userEncryptionKeys)
      .where(eq(userEncryptionKeys.userId, session.userId))
      .limit(1);

    if (!keyRow) {
      return NextResponse.json(
        { error: BACKEND_MESSAGES.auth.encryptionKeysNotFound },
        { status: HTTP_STATUS.INTERNAL_SERVER_ERROR }
      );
    }

    return NextResponse.json({
      encryption: {
        kdfSalt: keyRow.kdfSalt.toString("base64"),
        kdfParameters: keyRow.kdfParameters,
        wrappedMasterKey: keyRow.wrappedMasterKey.toString("base64"),
        wrapNonce: keyRow.wrapNonce.toString("base64"),
      },
    });
  } catch (err) {
    console.error("Get encryption keys error:", err);
    return NextResponse.json(
      { error: BACKEND_MESSAGES.common.internalServerError },
      { status: HTTP_STATUS.INTERNAL_SERVER_ERROR }
    );
  }
}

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

    const isValid = await verifyPassword(
      parsed.data.currentPassword,
      user.passwordHash
    );
    if (!isValid) {
      return NextResponse.json(
        { error: BACKEND_MESSAGES.auth.currentPasswordIncorrect },
        { status: HTTP_STATUS.UNAUTHORIZED }
      );
    }

    const nextHash = await hashPassword(parsed.data.newPassword);
    const now = new Date();

    await db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({ passwordHash: nextHash, updatedAt: now })
        .where(eq(users.id, session.userId));

      await tx
        .update(userEncryptionKeys)
        .set({
          kdfSalt: Buffer.from(parsed.data.kdfSalt, "base64"),
          kdfParameters: parsed.data.kdfParameters,
          wrappedMasterKey: Buffer.from(parsed.data.wrappedMasterKey, "base64"),
          wrapNonce: Buffer.from(parsed.data.wrapNonce, "base64"),
          updatedAt: now,
        })
        .where(eq(userEncryptionKeys.userId, session.userId));
    });

    return NextResponse.json({ status: true });
  } catch (err) {
    console.error("Change password error:", err);
    return NextResponse.json(
      { error: BACKEND_MESSAGES.common.internalServerError },
      { status: HTTP_STATUS.INTERNAL_SERVER_ERROR }
    );
  }
}
