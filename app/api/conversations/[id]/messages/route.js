import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth';
import { pool } from '@/lib/db';
import { fetchMessages, getConversation } from '@/lib/chat';
import { cleanText, parseAfter, parseLimit, readJson } from '@/lib/helpers';

export async function GET(request, { params: paramsPromise }) {
  const params = await paramsPromise;
  const guard = await requireUser();
  if (guard.response) return guard.response;

  try {
    const conversation = await getConversation(params.id, guard.session.user.id);
    if (!conversation) {
      return NextResponse.json({ error: 'Conversation not found.' }, { status: 404 });
    }

    const { searchParams } = new URL(request.url);
    const messages = await fetchMessages({
      conversationId: conversation.id,
      after: parseAfter(searchParams.get('after')),
      limit: parseLimit(searchParams.get('limit'), 50, 100),
      userId: guard.session.user.id,
    });
    return NextResponse.json({ conversation, messages });
  } catch (error) {
    console.error('Fetch DM error:', error);
    return NextResponse.json({ error: 'Could not load messages.' }, { status: 500 });
  }
}

export async function POST(request, { params: paramsPromise }) {
  const params = await paramsPromise;
  const guard = await requireUser();
  if (guard.response) return guard.response;
  const session = guard.session;

  try {
    const conversation = await getConversation(params.id, session.user.id);
    if (!conversation) {
      return NextResponse.json({ error: 'Conversation not found.' }, { status: 404 });
    }
    if (!conversation.otherActive) {
      return NextResponse.json(
        { error: 'This person is no longer active.' },
        { status: 403 }
      );
    }

    const { data: body, error } = await readJson(request);
    if (error) return NextResponse.json({ error }, { status: 400 });

    const messageBody = cleanText(body?.body, 2000);
    if (!messageBody) {
      return NextResponse.json({ error: 'Message cannot be empty.' }, { status: 400 });
    }

    const { rows } = await pool.query(
      `INSERT INTO messages (user_id, conversation_id, body)
       VALUES ($1, $2, $3)
       RETURNING id, body, created_at`,
      [session.user.id, conversation.id, messageBody]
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
    console.error('Post DM error:', error);
    return NextResponse.json({ error: 'Could not send your message.' }, { status: 500 });
  }
}
