import { noteBlockController } from "@/libs/backend/controllers/note-block.controller";

export async function GET( _req: Request, { params }: { params: Promise<{ id: string }> } ) {
  const { id } = await params;
  return noteBlockController.list(id);
}

export async function PUT( req: Request, { params }: { params: Promise<{ id: string }> } ) {
  const { id } = await params;
  return noteBlockController.upsert(req, id);
}
