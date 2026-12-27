import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/libs/db";
import { notebooks, notes } from "@/libs/schema";
import { getSession } from "@/libs/session";
import { updateNoteSchema } from "@/libs/validators/notes";
import { serializeNote } from "@/libs/serializers";
import { BACKEND_MESSAGES } from "@/libs/messages/backend";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: BACKEND_MESSAGES.common.unauthorized }, { status: 401 });
  }

  const { id } = await params;
  const [note] = await db
    .select()
    .from(notes)
    .where(and(eq(notes.id, id), eq(notes.userId, session.userId)))
    .limit(1);

  if (!note) {
    return NextResponse.json({ error: BACKEND_MESSAGES.notes.notFound }, { status: 404 });
  }

  return NextResponse.json({ note: serializeNote(note) });
}

export async function PATCH(req: Request,{ params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: BACKEND_MESSAGES.common.unauthorized }, { status: 401 });
  }

  const { id } = await params;
  const body = await req.json();
  const parsed = updateNoteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: BACKEND_MESSAGES.common.validationFailed, details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  if (parsed.data.notebookId) {
    const [nb] = await db
      .select({ id: notebooks.id })
      .from(notebooks)
      .where(
        and(
          eq(notebooks.id, parsed.data.notebookId),
          eq(notebooks.userId, session.userId)
        )
      )
      .limit(1);

    if (!nb) {
      return NextResponse.json({ error: BACKEND_MESSAGES.notebooks.notFound }, { status: 404 });
    }
  }

  const { titleCiphertext, titleNonce, deletedAt, ...rest } = parsed.data;

  const updateData: Record<string, unknown> = {
    ...rest,
    updatedAt: new Date(),
  };

  if (titleCiphertext !== undefined) {
    updateData.titleCiphertext = Buffer.from(titleCiphertext, "base64");
  }
  if (titleNonce !== undefined) {
    updateData.titleNonce = Buffer.from(titleNonce, "base64");
  }
  if (deletedAt !== undefined) {
    updateData.deletedAt = deletedAt ? new Date(deletedAt) : null;
  }

  const [updated] = await db
    .update(notes)
    .set(updateData)
    .where(and(eq(notes.id, id), eq(notes.userId, session.userId)))
    .returning();

  if (!updated) {
    return NextResponse.json({ error: BACKEND_MESSAGES.notes.notFound }, { status: 404 });
  }

  return NextResponse.json({ note: serializeNote(updated) });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: BACKEND_MESSAGES.common.unauthorized }, { status: 401 });
  }

  const { id } = await params;
  const [deleted] = await db
    .delete(notes)
    .where(and(eq(notes.id, id), eq(notes.userId, session.userId)))
    .returning({ id: notes.id });

  if (!deleted) {
    return NextResponse.json({ error: BACKEND_MESSAGES.notes.notFound }, { status: 404 });
  }

  return NextResponse.json({ deleted: true, id: deleted.id });
}
