import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { pool } from '@/lib/db';
import { fetchMessages } from '@/lib/chat';
import { cleanText, parseAfter, parseLimit } from '@/lib/helpers';

export async function GET(request) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: 'Please log in to continue.' }, { status: 401 });

  try {
    const { searchParams } = new URL(request.url);
    const messages = await fetchMessages({
      after: parseAfter(searchParams.get('after')),
      limit: parseLimit(searchParams.get('limit'), 50, 100),
      userId: session.user.id,
    });
    return NextResponse.json({ messages });
  } catch (error) {
    console.error('Fetch messages error:', error);
    return NextResponse.json({ error: 'Could not load messages.' }, { status: 500 });
  }
}

export async function POST(request) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: 'Please log in to continue.' }, { status: 401 });

  try {
    const body = await request.json();
    const messageBody = cleanText(body?.body, 2000);
    if (!messageBody) {
      return NextResponse.json({ error: 'Message cannot be empty.' }, { status: 400 });
    }

    const { rows } = await pool.query(
      `INSERT INTO messages (user_id, conversation_id, body)
       VALUES ($1, NULL, $2)
       RETURNING id, body, created_at`,
      [session.user.id, messageBody]
    );
    return NextResponse.json(
      {
        message: {
          id: String(rows[0].id),
          body: rows[0].body,
          createdAt: rows[0].created_at,
          mine: true,
          author: {
            id: session.user.id,
            displayName: session.user.name,
            role: session.user.role,
          },
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Post message error:', error);
    return NextResponse.json({ error: 'Could not send your message.' }, { status: 500 });
  }
}
