import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as { __atharPool?: Pool };

export const pool =
  globalForDb.__atharPool ??
  new Pool({
    connectionString: process.env.DATABASE_URL ?? "postgres://athar:athar@localhost:5439/athar",
    max: 10,
  });
if (process.env.NODE_ENV !== "production") globalForDb.__atharPool = pool;

export const db = drizzle(pool, { schema });
export { schema };
