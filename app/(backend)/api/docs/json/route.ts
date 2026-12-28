import { NextResponse } from "next/server";
import { isLocalRequest } from "@/libs/local-only";
import { openApiSpec } from "@/libs/swagger";

export async function GET(req: Request) {
  if (!isLocalRequest(req.headers)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json(openApiSpec);
}
