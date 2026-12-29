import { healthRepository } from "../repositories/health.repository";

export const healthService = {
  async getHealthStatus() {
    const dbOk = await healthRepository.checkDatabase();
    return { ok: dbOk };
  },
};
