import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { pool } from '@/lib/db';

export async function GET() {
  const guard = await requireAdmin();
  if (guard.response) return guard.response;

  try {
    const { rows } = await pool.query(
      `SELECT
        (SELECT count(*)::int FROM users) AS users,
        (SELECT count(*)::int FROM users WHERE is_active = TRUE) AS active_users,
        (SELECT count(*)::int FROM messages) AS messages,
        (SELECT count(*)::int FROM messages WHERE conversation_id IS NULL) AS global_messages,
        (SELECT count(*)::int FROM messages WHERE conversation_id IS NOT NULL) AS direct_messages,
        (SELECT count(*)::int FROM messages WHERE deleted_at IS NOT NULL) AS deleted_messages,
        (SELECT count(*)::int FROM messages WHERE created_at > now() - interval '1 day') AS messages_today,
        (SELECT count(*)::int FROM conversations) AS conversations
       `
    );
    return NextResponse.json({ stats: rows[0] });
  } catch (error) {
    console.error('Admin stats error:', error);
    return NextResponse.json({ error: 'Could not load statistics.' }, { status: 500 });
  }
}
