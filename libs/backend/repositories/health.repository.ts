import { sql } from "drizzle-orm";
import { db } from "@/libs/db";

export const healthRepository = {
  async checkDatabase(): Promise<boolean> {
    await db.execute(sql`SELECT 1`);
    return true;
  },
};
