import { NextResponse } from "next/server";
import { BACKEND_MESSAGES } from "@/libs/messages/backend";
import { HTTP_STATUS } from "./utils";

export class AppError extends Error {
  readonly status: number;
  readonly details?: unknown;

  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.details = details;
  }
}

export function handleControllerError(err: unknown, context: string) {
  if (err instanceof AppError) {
    return NextResponse.json(
      err.details !== undefined
        ? { error: err.message, details: err.details }
        : { error: err.message },
      { status: err.status }
    );
  }

  console.error(`${context}:`, err);
  return NextResponse.json(
    { error: BACKEND_MESSAGES.common.internalServerError },
    { status: HTTP_STATUS.INTERNAL_SERVER_ERROR }
  );
}
