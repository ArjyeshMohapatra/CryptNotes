import { notebookController } from "@/libs/backend/controllers/notebook.controller";

export async function GET(req: Request) {
  return notebookController.list(req);
}

export async function POST(req: Request) {
  return notebookController.create(req);
}
