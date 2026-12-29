import { authController } from "@/libs/backend/controllers/auth.controller";

export async function GET() {
  return authController.me();
}
