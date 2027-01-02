import { preferencesController } from "@/libs/backend/controllers/preferences.controller";

export async function POST(req: Request) {
  return preferencesController.resetAppLock(req);
}
