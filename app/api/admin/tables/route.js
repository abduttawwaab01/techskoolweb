import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { pool } from '@/lib/db';
import { publicTables, quoteIdent } from '@/lib/admin';

export async function GET() {
  const guard = await requireAdmin();
  if (guard.response) return guard.response;

  try {
    const names = await publicTables();
    const tables = [];
    for (const name of names) {
      const { rows } = await pool.query(`SELECT count(*)::int AS count FROM ${quoteIdent(name)}`);
      tables.push({ name, rowCount: rows[0].count });
    }
    return NextResponse.json({ tables });
  } catch (error) {
    console.error('Admin tables error:', error);
    return NextResponse.json({ error: 'Could not list database tables.' }, { status: 500 });
  }
}
