import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { pool } from '@/lib/db';
import { logAction } from '@/lib/admin';
import { isValidUuid, readJson } from '@/lib/helpers';

export async function PATCH(request, { params: paramsPromise }) {
  const params = await paramsPromise;
  const guard = await requireAdmin();
  if (guard.response) return guard.response;

  try {
    if (!isValidUuid(params.id)) {
      return NextResponse.json({ error: 'Invalid user id.' }, { status: 400 });
    }
    if (params.id === guard.session.user.id) {
      return NextResponse.json(
        { error: 'You cannot change your own account status.' },
        { status: 400 }
      );
    }

    const target = await pool.query('SELECT role FROM users WHERE id = $1', [params.id]);
    if (!target.rowCount) {
      return NextResponse.json({ error: 'User not found.' }, { status: 404 });
    }
    if (target.rows[0].role === 'admin') {
      return NextResponse.json(
        { error: 'Admin accounts cannot be changed from this console.' },
        { status: 400 }
      );
    }

    const { data: body, error } = await readJson(request);
    if (error) return NextResponse.json({ error }, { status: 400 });

    const { isActive } = body || {};
    if (typeof isActive !== 'boolean') {
      return NextResponse.json({ error: 'isActive must be a boolean.' }, { status: 400 });
    }

    const { rows } = await pool.query(
      'UPDATE users SET is_active = $2 WHERE id = $1 RETURNING id, email, is_active',
      [params.id, isActive]
    );
    if (!rows.length) {
      return NextResponse.json({ error: 'User not found.' }, { status: 404 });
    }

    await logAction(guard.session.user.id, isActive ? 'enable_user' : 'disable_user', rows[0].email);
    return NextResponse.json({ user: rows[0] });
  } catch (error) {
    console.error('Admin update user error:', error);
    return NextResponse.json({ error: 'Could not update the user.' }, { status: 500 });
  }
}
