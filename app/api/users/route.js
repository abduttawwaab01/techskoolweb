import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth';
import { pool } from '@/lib/db';
import { cleanText } from '@/lib/helpers';

export async function GET(request) {
  const guard = await requireUser();
  if (guard.response) return guard.response;

  try {
    const q = cleanText(new URL(request.url).searchParams.get('q'), 60) || '%';
    const { rows } = await pool.query(
      `SELECT id, display_name, role, last_seen
       FROM users
       WHERE id <> $1 AND is_active = TRUE AND display_name ILIKE $2
       ORDER BY display_name ASC LIMIT 200`,
      [guard.session.user.id, `%${q}%`]
    );
    return NextResponse.json({
      users: rows.map((row) => ({
        id: row.id,
        displayName: row.display_name,
        role: row.role,
        lastSeen: row.last_seen,
      })),
    });
  } catch (error) {
    console.error('List users error:', error);
    return NextResponse.json({ error: 'Could not load users.' }, { status: 500 });
  }
}
