import { notebookController } from "@/libs/backend/controllers/notebook.controller";

export async function PATCH( req: Request, { params }: { params: Promise<{ id: string }> } ) {
  const { id } = await params;
  return notebookController.update(req, id);
}

export async function DELETE( req: Request, { params }: { params: Promise<{ id: string }> } ) {
  const { id } = await params;
  return notebookController.remove(req, id);
}
