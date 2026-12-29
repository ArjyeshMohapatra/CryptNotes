import { NextResponse } from "next/server";
import { healthService } from "../services/health.service";
import { HTTP_STATUS } from "../utils";

export const healthController = {
  async check() {
    try {
      const result = await healthService.getHealthStatus();
      return NextResponse.json(result);
    } catch (err) {
      console.error("DB connection error:", err);
      return NextResponse.json(
        { ok: false, error: String(err) },
        { status: HTTP_STATUS.INTERNAL_SERVER_ERROR }
      );
    }
  },
};
