import { preferencesController } from "@/libs/backend/controllers/preferences.controller";

export async function GET() {
  return preferencesController.get();
}

export async function PATCH(req: Request) {
  return preferencesController.update(req);
}
