import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { pool } from '@/lib/db';

export async function GET() {
  const guard = await requireAdmin();
  if (guard.response) return guard.response;

  try {
    const { rows } = await pool.query(
      `SELECT u.id, u.email, u.display_name, u.role, u.is_active, u.last_seen, u.created_at,
              (SELECT count(*)::int FROM messages m WHERE m.user_id = u.id) AS message_count
       FROM users u
       ORDER BY u.created_at DESC LIMIT 200`
    );
    return NextResponse.json({ users: rows });
  } catch (error) {
    console.error('Admin users error:', error);
    return NextResponse.json({ error: 'Could not load users.' }, { status: 500 });
  }
}
