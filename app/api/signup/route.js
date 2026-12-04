import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { pool } from '@/lib/db';
import { readJson, validateSignup } from '@/lib/helpers';

export async function POST(request) {
  try {
    const { data: body, error } = await readJson(request);
    if (error) return NextResponse.json({ error }, { status: 400 });

    const parsed = validateSignup(body || {});
    if (parsed.error) return NextResponse.json({ error: parsed.error }, { status: 400 });

    const { displayName, email, password } = parsed.value;
    const passwordHash = await bcrypt.hash(password, 12);
    const { rows } = await pool.query(
      `INSERT INTO users (email, display_name, password_hash)
       VALUES ($1, $2, $3)
       ON CONFLICT (email) DO NOTHING
       RETURNING id, email, display_name, role`,
      [email, displayName, passwordHash]
    );
    if (!rows.length) {
      return NextResponse.json(
        { error: 'An account with that email already exists.' },
        { status: 409 }
      );
    }

    return NextResponse.json({ user: rows[0] }, { status: 201 });
  } catch (error) {
    console.error('Signup error:', error);
    return NextResponse.json({ error: 'Could not create your account.' }, { status: 500 });
  }
}
