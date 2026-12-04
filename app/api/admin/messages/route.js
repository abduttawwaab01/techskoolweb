import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { pool } from '@/lib/db';
import { parseLimit } from '@/lib/helpers';

export async function GET(request) {
  const guard = await requireAdmin();
  if (guard.response) return guard.response;

  try {
    const limit = parseLimit(new URL(request.url).searchParams.get('limit'), 50, 100);
    const { rows } = await pool.query(
      `SELECT m.id, m.body, m.created_at, m.deleted_at, m.conversation_id,
              u.display_name AS author, u.email AS author_email,
              CASE WHEN m.conversation_id IS NULL THEN 'general' ELSE 'direct' END AS channel
       FROM messages m JOIN users u ON u.id = m.user_id
       ORDER BY m.id DESC LIMIT $1`,
      [limit]
    );
    return NextResponse.json({ messages: rows });
  } catch (error) {
    console.error('Admin messages error:', error);
    return NextResponse.json({ error: 'Could not load messages.' }, { status: 500 });
  }
}
