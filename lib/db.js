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

function getPool() {
  const existing = globalForPool.__techskoolPool;
  if (existing) return existing;
  const created = createPool();
  created.on('error', (error) => {
    console.error('Unexpected idle database client error:', error.message);
  });
  return created;
}

export const pool = getPool();

if (process.env.NODE_ENV !== 'production') {
  globalForPool.__techskoolPool = pool;
}
