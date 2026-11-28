import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { pool } from '@/lib/db';
import { logAction } from '@/lib/admin';
import { isValidUuid } from '@/lib/helpers';

export async function DELETE(request, { params: paramsPromise }) {
  const params = await paramsPromise;
  const guard = await requireAdmin();
  if (guard.response) return guard.response;

  try {
    if (!isValidUuid(params.id) && !/^\d+$/.test(params.id)) {
      return NextResponse.json({ error: 'Invalid message id.' }, { status: 400 });
    }
    const { rows } = await pool.query(
      'UPDATE messages SET deleted_at = now() WHERE id = $1 AND deleted_at IS NULL RETURNING id',
      [params.id]
    );
    if (!rows.length) {
      return NextResponse.json(
        { error: 'Message not found or already deleted.' },
        { status: 404 }
      );
    }

    await logAction(guard.session.user.id, 'delete_message', `message ${params.id}`, {
      reason: 'Admin moderation',
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Admin delete message error:', error);
    return NextResponse.json({ error: 'Could not delete the message.' }, { status: 500 });
  }
}
