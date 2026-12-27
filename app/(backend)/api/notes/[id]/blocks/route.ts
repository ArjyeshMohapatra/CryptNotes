import { NextResponse } from "next/server";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/libs/db";
import { noteBlocks, notes } from "@/libs/schema";
import { getSession } from "@/libs/session";
import { upsertNoteBlockSchema } from "@/libs/validators/notes";
import { serializeNoteBlock } from "@/libs/serializers";
import { BACKEND_MESSAGES } from "@/libs/messages/backend";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json(
      { error: BACKEND_MESSAGES.common.unauthorized },
      { status: 401 }
    );
  }

  const { id } = await params;

  const [note] = await db
    .select({ id: notes.id })
    .from(notes)
    .where(and(eq(notes.id, id), eq(notes.userId, session.userId)))
    .limit(1);

  if (!note) {
    return NextResponse.json(
      { error: BACKEND_MESSAGES.notes.notFound },
      { status: 404 }
    );
  }

  const rows = await db
    .select()
    .from(noteBlocks)
    .where(eq(noteBlocks.noteId, id))
    .orderBy(asc(noteBlocks.position), asc(noteBlocks.createdAt));

  return NextResponse.json({ blocks: rows.map(serializeNoteBlock) });
}

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json(
      { error: BACKEND_MESSAGES.common.unauthorized },
      { status: 401 }
    );
  }

  const { id } = await params;
  const body = await req.json();
  const parsed = upsertNoteBlockSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      {
        error: BACKEND_MESSAGES.common.validationFailed,
        details: parsed.error.flatten(),
      },
      { status: 400 }
    );
  }

  const [note] = await db
    .select({ id: notes.id })
    .from(notes)
    .where(and(eq(notes.id, id), eq(notes.userId, session.userId)))
    .limit(1);

  if (!note) {
    return NextResponse.json(
      { error: BACKEND_MESSAGES.notes.notFound },
      { status: 404 }
    );
  }

  const now = new Date();
  const ciphertext = Buffer.from(parsed.data.contentCiphertext, "base64");
  const nonce = Buffer.from(parsed.data.contentNonce, "base64");
  const blockType = parsed.data.type;
  const position = parsed.data.position ?? 0;
  const encryptionVersion = parsed.data.encryptionVersion ?? 1;

  const savedBlock = await db.transaction(async (tx) => {
    let targetBlockId = parsed.data.blockId;

    // When no blockId is supplied, reuse the note's primary block of this type at this position.
    if (!targetBlockId) {
      const [existing] = await tx
        .select({ id: noteBlocks.id })
        .from(noteBlocks)
        .where(
          and(
            eq(noteBlocks.noteId, id),
            eq(noteBlocks.type, blockType),
            eq(noteBlocks.position, position)
          )
        )
        .limit(1);

      targetBlockId = existing?.id;
    }

    let block;
    if (targetBlockId) {
      const [updated] = await tx
        .update(noteBlocks)
        .set({
          type: blockType,
          contentCiphertext: ciphertext,
          contentNonce: nonce,
          position,
          encryptionVersion,
          updatedAt: now,
        })
        .where(and(eq(noteBlocks.id, targetBlockId), eq(noteBlocks.noteId, id)))
        .returning();

      block = updated ?? null;
    } else {
      const [inserted] = await tx
        .insert(noteBlocks)
        .values({
          noteId: id,
          type: blockType,
          contentCiphertext: ciphertext,
          contentNonce: nonce,
          position,
          encryptionVersion,
          updatedAt: now,
        })
        .returning();

      block = inserted;
    }

    if (block) {
      await tx
        .update(notes)
        .set({ updatedAt: now })
        .where(and(eq(notes.id, id), eq(notes.userId, session.userId)));
    }

    return block;
  });

  if (!savedBlock) {
    return NextResponse.json(
      { error: BACKEND_MESSAGES.notes.blockNotFound },
      { status: 404 }
    );
  }

  return NextResponse.json({
    block: serializeNoteBlock(savedBlock),
    noteUpdatedAt: now.toISOString(),
  });
}
