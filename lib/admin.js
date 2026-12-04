import { pool } from './db';

const SENSITIVE_COLUMNS = new Set([
  'password',
  'password_hash',
  'sess',
  'sid',
  'secret',
  'token',
]);

export function quoteIdent(name) {
  return `"${String(name).replace(/"/g, '""')}"`;
}

export async function logAction(adminId, action, target, details) {
  await pool.query(
    'INSERT INTO audit_log (admin_id, action, target, details) VALUES ($1, $2, $3, $4)',
    [adminId, action, target || null, details ? JSON.stringify(details) : null]
  );
}

export async function publicTables() {
  const { rows } = await pool.query(
    `SELECT table_name FROM information_schema.tables
     WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
     ORDER BY table_name`
  );
  return rows.map((row) => row.table_name);
}

export function redactRow(row, columns) {
  const safe = {};
  for (const column of columns) {
    safe[column] = SENSITIVE_COLUMNS.has(column.toLowerCase())
      ? '[redacted]'
      : row[column] instanceof Date
        ? row[column].toISOString()
        : row[column];
  }
  return safe;
}
