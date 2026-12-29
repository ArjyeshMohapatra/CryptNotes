import { noteController } from "@/libs/backend/controllers/note.controller";

export async function GET( _req: Request, { params }: { params: Promise<{ id: string }> } ) {
  const { id } = await params;
  return noteController.getById(id);
}

export async function PATCH( req: Request, { params }: { params: Promise<{ id: string }> } ) {
  const { id } = await params;
  return noteController.update(req, id);
}

export async function DELETE( _req: Request, { params }: { params: Promise<{ id: string }> } ) {
  const { id } = await params;
  return noteController.remove(id);
}
