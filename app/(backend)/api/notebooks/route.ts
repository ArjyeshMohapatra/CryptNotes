import { notebookController } from "@/libs/backend/controllers/notebook.controller";

export async function GET() {
  return notebookController.list();
}

export async function POST(req: Request) {
  return notebookController.create(req);
}
