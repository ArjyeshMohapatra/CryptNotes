import { NextResponse } from "next/server";
import { BACKEND_MESSAGES } from "@/libs/messages/backend";
import { getSession } from "@/libs/session";
import { upsertNoteBlockSchema } from "@/libs/validators/notes";
import { handleControllerError } from "../errors";
import { noteBlockService } from "../services/note-block.service";
import { HTTP_STATUS } from "../utils";

export const noteBlockController = {
  async list(noteId: string) {
    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        { error: BACKEND_MESSAGES.common.unauthorized },
        { status: HTTP_STATUS.UNAUTHORIZED }
      );
    }

    try {
      const blocks = await noteBlockService.listBlocks(session.userId, noteId);
      return NextResponse.json({ blocks });
    } catch (err) {
      return handleControllerError(err, BACKEND_MESSAGES.errors.noteBlocks.list);
    }
  },

  async upsert(req: Request, noteId: string) {
    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        { error: BACKEND_MESSAGES.common.unauthorized },
        { status: HTTP_STATUS.UNAUTHORIZED }
      );
    }

    try {
      const body = await req.json();
      const parsed = upsertNoteBlockSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          {
            error: BACKEND_MESSAGES.common.validationFailed,
            details: parsed.error.flatten(),
          },
          { status: HTTP_STATUS.BAD_REQUEST }
        );
      }

      const result = await noteBlockService.upsertBlock(
        session.userId,
        noteId,
        parsed.data
      );
      return NextResponse.json(result);
    } catch (err) {
      return handleControllerError(err, BACKEND_MESSAGES.errors.noteBlocks.upsert);
    }
  },
};
