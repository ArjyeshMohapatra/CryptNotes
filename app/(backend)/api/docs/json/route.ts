import { NextResponse } from "next/server";
import { HTTP_STATUS } from "@/libs/backend/utils";
import { isLocalRequest } from "@/libs/local-only";
import { openApiSpec } from "@/libs/swagger";

export async function GET(req: Request) {
  if (!isLocalRequest(req.headers)) {
    return NextResponse.json(
      { error: "Not found" },
      { status: HTTP_STATUS.NOT_FOUND }
    );
  }

  return NextResponse.json(openApiSpec);
}
