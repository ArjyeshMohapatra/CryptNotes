import { NextResponse } from "next/server";
import { BACKEND_MESSAGES } from "@/libs/messages/backend";
import { getSession } from "@/libs/session";
import { createNoteSchema, updateNoteSchema } from "@/libs/validators/notes";
import { handleControllerError } from "../errors";
import { noteService } from "../services/note.service";
import { HTTP_STATUS } from "../utils";

export const noteController = {
  async list(req: Request) {
    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        { error: BACKEND_MESSAGES.common.unauthorized },
        { status: HTTP_STATUS.UNAUTHORIZED }
      );
    }

    try {
      const { searchParams } = new URL(req.url);
      const notebookId = searchParams.get("notebookId");
      const trashed = searchParams.get("trashed") === "true";
      const notes = await noteService.listNotes(
        session.userId,
        notebookId,
        trashed
      );
      return NextResponse.json({ notes });
    } catch (err) {
      return handleControllerError(err, BACKEND_MESSAGES.errors.notes.list);
    }
  },

  async getById(noteId: string) {
    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        { error: BACKEND_MESSAGES.common.unauthorized },
        { status: HTTP_STATUS.UNAUTHORIZED }
      );
    }

    try {
      const note = await noteService.getNoteById(session.userId, noteId);
      return NextResponse.json({ note });
    } catch (err) {
      return handleControllerError(err, BACKEND_MESSAGES.errors.notes.get);
    }
  },

  async create(req: Request) {
    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        { error: BACKEND_MESSAGES.common.unauthorized },
        { status: HTTP_STATUS.UNAUTHORIZED }
      );
    }

    try {
      const body = await req.json();
      const parsed = createNoteSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          {
            error: BACKEND_MESSAGES.common.validationFailed,
            details: parsed.error.flatten(),
          },
          { status: HTTP_STATUS.BAD_REQUEST }
        );
      }

      const note = await noteService.createNote(session.userId, parsed.data);
      return NextResponse.json({ note }, { status: HTTP_STATUS.CREATED });
    } catch (err) {
      return handleControllerError(err, BACKEND_MESSAGES.errors.notes.create);
    }
  },

  async update(req: Request, noteId: string) {
    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        { error: BACKEND_MESSAGES.common.unauthorized },
        { status: HTTP_STATUS.UNAUTHORIZED }
      );
    }

    try {
      const body = await req.json();
      const parsed = updateNoteSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          {
            error: BACKEND_MESSAGES.common.validationFailed,
            details: parsed.error.flatten(),
          },
          { status: HTTP_STATUS.BAD_REQUEST }
        );
      }

      const note = await noteService.updateNote(
        session.userId,
        noteId,
        parsed.data
      );
      return NextResponse.json({ note });
    } catch (err) {
      return handleControllerError(err, BACKEND_MESSAGES.errors.notes.update);
    }
  },

  async remove(noteId: string) {
    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        { error: BACKEND_MESSAGES.common.unauthorized },
        { status: HTTP_STATUS.UNAUTHORIZED }
      );
    }

    try {
      const result = await noteService.deleteNote(session.userId, noteId);
      return NextResponse.json(result);
    } catch (err) {
      return handleControllerError(err, BACKEND_MESSAGES.errors.notes.delete);
    }
  },
};
