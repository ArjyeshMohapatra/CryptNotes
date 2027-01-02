import { authController } from "@/libs/backend/controllers/auth.controller";

export async function GET() {
  return authController.getEncryptionKeys();
}

export async function POST(req: Request) {
  return authController.changePassword(req);
}
