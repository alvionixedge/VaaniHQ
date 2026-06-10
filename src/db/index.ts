import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

// Lazy, globally-cached client. The placeholder URL keeps `next build`
// green when DATABASE_URL is unset — postgres-js connects lazily, so no
// connection is attempted until a query actually runs.
const globalForDb = globalThis as unknown as {
  __pgClient?: ReturnType<typeof postgres>;
  __drizzleDb?: PostgresJsDatabase<typeof schema>;
};

function getClient() {
  if (!globalForDb.__pgClient) {
    const url = process.env.DATABASE_URL ?? 'postgres://build:build@127.0.0.1:5432/build';
    globalForDb.__pgClient = postgres(url, {
      max: 1, // serverless: one connection per function instance; Neon pooler multiplexes
      ssl: process.env.DATABASE_URL ? 'require' : undefined,
    });
  }
  return globalForDb.__pgClient;
}

export function getDb(): PostgresJsDatabase<typeof schema> {
  if (!globalForDb.__drizzleDb) {
    globalForDb.__drizzleDb = drizzle(getClient(), { schema });
  }
  return globalForDb.__drizzleDb;
}

export const db = new Proxy({} as PostgresJsDatabase<typeof schema>, {
  get(_target, prop) {
    return (getDb() as never)[prop];
  },
});

export { schema };
