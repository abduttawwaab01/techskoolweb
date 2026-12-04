import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth';
import { pool } from '@/lib/db';
import { getConversation } from '@/lib/chat';
import { isValidUuid, readJson } from '@/lib/helpers';

export async function GET() {
  const guard = await requireUser();
  if (guard.response) return guard.response;

  try {
    const me = guard.session.user.id;
    const { rows } = await pool.query(
      `SELECT c.id, u.id AS "otherId", u.display_name AS "otherName",
              last.body AS "lastBody", last.created_at AS "lastAt"
       FROM conversations c
       JOIN users u ON u.id = CASE WHEN c.user_low = $1 THEN c.user_high ELSE c.user_low END
       LEFT JOIN LATERAL (
         SELECT body, created_at FROM messages m
         WHERE m.conversation_id = c.id AND m.deleted_at IS NULL
         ORDER BY m.id DESC LIMIT 1
       ) last ON TRUE
       WHERE c.user_low = $1 OR c.user_high = $1
       ORDER BY last.created_at DESC NULLS LAST, c.created_at DESC`,
      [me]
    );
    return NextResponse.json({ conversations: rows });
  } catch (error) {
    console.error('List conversations error:', error);
    return NextResponse.json({ error: 'Could not load conversations.' }, { status: 500 });
  }
}

export async function POST(request) {
  const guard = await requireUser();
  if (guard.response) return guard.response;
  const me = guard.session.user.id;

  try {
    const { data: body, error } = await readJson(request);
    if (error) return NextResponse.json({ error }, { status: 400 });

    const { userId } = body || {};
    if (!isValidUuid(userId)) {
      return NextResponse.json({ error: 'Invalid user.' }, { status: 400 });
    }
    if (userId === me) {
      return NextResponse.json({ error: 'You cannot message yourself.' }, { status: 400 });
    }

    const other = await pool.query(
      'SELECT id FROM users WHERE id = $1 AND is_active = TRUE',
      [userId]
    );
    if (!other.rowCount) {
      return NextResponse.json({ error: 'User not found.' }, { status: 404 });
    }

    const [low, high] = [me, userId].sort();
    await pool.query(
      `INSERT INTO conversations (user_low, user_high) VALUES ($1, $2)
       ON CONFLICT (user_low, user_high) DO NOTHING`,
      [low, high]
    );
    const found = await pool.query(
      'SELECT id FROM conversations WHERE user_low = $1 AND user_high = $2',
      [low, high]
    );
    const conversation = await getConversation(found.rows[0].id, me);
    return NextResponse.json({ conversation }, { status: 201 });
  } catch (error) {
    console.error('Create conversation error:', error);
    return NextResponse.json({ error: 'Could not start the conversation.' }, { status: 500 });
  }
}
