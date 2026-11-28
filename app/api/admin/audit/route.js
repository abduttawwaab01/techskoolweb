import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { pool } from '@/lib/db';

export async function GET() {
  const guard = await requireAdmin();
  if (guard.response) return guard.response;

  try {
    const { rows } = await pool.query(
      `SELECT a.id, a.action, a.target, a.details, a.created_at, u.display_name AS admin
       FROM audit_log a JOIN users u ON u.id = a.admin_id
       ORDER BY a.id DESC LIMIT 100`
    );
    return NextResponse.json({ entries: rows });
  } catch (error) {
    console.error('Admin audit error:', error);
    return NextResponse.json({ error: 'Could not load the audit log.' }, { status: 500 });
  }
}
