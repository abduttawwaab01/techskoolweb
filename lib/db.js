import { Pool } from 'pg';

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL is missing. Set it in .env or in your Vercel project settings.');
}

function createPool() {
  return new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: true },
    max: 3,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
  });
}

// Reuse the pool across hot reloads in development.
const globalForPool = globalThis;
export const pool = globalForPool.__techskoolPool || createPool();

if (process.env.NODE_ENV !== 'production') {
  globalForPool.__techskoolPool = pool;
}
