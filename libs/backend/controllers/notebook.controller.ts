import { NextResponse } from "next/server";
import { BACKEND_MESSAGES } from "@/libs/messages/backend";
import { getSession } from "@/libs/session";
import {
  createNotebookSchema,
  updateNotebookSchema,
} from "@/libs/validators/notes";
import { handleControllerError } from "../errors";
import { notebookService } from "../services/notebook.service";
import { HTTP_STATUS } from "../utils";

export const notebookController = {
  async list() {
    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        { error: BACKEND_MESSAGES.common.unauthorized },
        { status: HTTP_STATUS.UNAUTHORIZED }
      );
    }

    try {
      const notebooks = await notebookService.listNotebooks(session.userId);
      return NextResponse.json({ notebooks });
    } catch (err) {
      return handleControllerError(err, "List notebooks error");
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
      const parsed = createNotebookSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          {
            error: BACKEND_MESSAGES.common.validationFailed,
            details: parsed.error.flatten(),
          },
          { status: HTTP_STATUS.BAD_REQUEST }
        );
      }

      const notebook = await notebookService.createNotebook(
        session.userId,
        parsed.data
      );
      return NextResponse.json({ notebook }, { status: HTTP_STATUS.CREATED });
    } catch (err) {
      return handleControllerError(err, "Create notebook error");
    }
  },

  async update(req: Request, notebookId: string) {
    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        { error: BACKEND_MESSAGES.common.unauthorized },
        { status: HTTP_STATUS.UNAUTHORIZED }
      );
    }

    try {
      const body = await req.json();
      const parsed = updateNotebookSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          {
            error: BACKEND_MESSAGES.common.validationFailed,
            details: parsed.error.flatten(),
          },
          { status: HTTP_STATUS.BAD_REQUEST }
        );
      }

      const notebook = await notebookService.updateNotebook(
        session.userId,
        notebookId,
        parsed.data
      );
      return NextResponse.json({ notebook });
    } catch (err) {
      return handleControllerError(err, "Update notebook error");
    }
  },

  async remove(notebookId: string) {
    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        { error: BACKEND_MESSAGES.common.unauthorized },
        { status: HTTP_STATUS.UNAUTHORIZED }
      );
    }

    try {
      const result = await notebookService.deleteNotebook(
        session.userId,
        notebookId
      );
      return NextResponse.json(result);
    } catch (err) {
      return handleControllerError(err, "Delete notebook error");
    }
  },
};
