import { healthController } from "@/libs/backend/controllers/health.controller";

export async function GET() {
  return healthController.check();
}
