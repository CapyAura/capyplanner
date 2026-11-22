import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import * as schema from "../../../drizzle/schema";

declare global {
  // Reuse the pool across dev hot reloads.
  var __capyPool: Pool | undefined;
}

function createPool(): Pool {
  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error("DATABASE_URL is not set. Copy .env.example to .env and configure it.");
  }

  return new Pool({ connectionString, max: 10 });
}

export const pool = global.__capyPool ?? createPool();

if (process.env.NODE_ENV !== "production") {
  global.__capyPool = pool;
}

export const db = drizzle(pool, { schema });
