import { authController } from "@/libs/backend/controllers/auth.controller";

export async function POST(req: Request) {
  return authController.signup(req);
}
