import { noteController } from "@/libs/backend/controllers/note.controller";

export async function GET(req: Request) {
  return noteController.list(req);
}

export async function POST(req: Request) {
  return noteController.create(req);
}
