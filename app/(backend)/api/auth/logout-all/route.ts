import { authController } from "@/libs/backend/controllers/auth.controller";

export async function POST() {
  return authController.logoutAll();
}
