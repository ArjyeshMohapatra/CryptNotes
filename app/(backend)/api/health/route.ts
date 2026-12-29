import { healthController } from "@/libs/backend/controllers/health.controller";
import { connection } from "next/server";

export async function GET() {
  await connection();
  return healthController.check();
}
