import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { pool } from '@/lib/db';
import { publicTables, quoteIdent, redactRow } from '@/lib/admin';
import { parseLimit } from '@/lib/helpers';

export async function GET(request, { params: paramsPromise }) {
  const params = await paramsPromise;
  const guard = await requireAdmin();
  if (guard.response) return guard.response;

  try {
    const name = params.name;
    const names = await publicTables();
    if (!names.includes(name)) {
      return NextResponse.json({ error: 'Table not found.' }, { status: 404 });
    }

    const { searchParams } = new URL(request.url);
    const limit = parseLimit(searchParams.get('limit'), 25, 100);
    const offset = Math.max(Number.parseInt(searchParams.get('offset'), 10) || 0, 0);

    const columnsResult = await pool.query(
      `SELECT column_name FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = $1 ORDER BY ordinal_position`,
      [name]
    );
    const columns = columnsResult.rows.map((row) => row.column_name);
    if (!columns.length) return NextResponse.json({ columns: [], rows: [], total: 0, limit, offset });

    const pkResult = await pool.query(
      `SELECT a.attname AS name
       FROM pg_index i
       JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = ANY(i.indkey)
       WHERE i.indrelid = $1::regclass AND i.indisprimary`,
      [`public.${quoteIdent(name)}`]
    );
    const orderColumns = pkResult.rows.length
      ? pkResult.rows.map((row) => quoteIdent(row.name))
      : columns.slice(0, 1).map(quoteIdent);

    const [totalResult, rowsResult] = await Promise.all([
      pool.query(`SELECT count(*)::int AS count FROM ${quoteIdent(name)}`),
      pool.query(
        `SELECT ${columns.map(quoteIdent).join(', ')} FROM ${quoteIdent(name)}
         ORDER BY ${orderColumns.join(', ')} LIMIT $1 OFFSET $2`,
        [limit, offset]
      ),
    ]);

    return NextResponse.json({
      columns,
      rows: rowsResult.rows.map((row) => redactRow(row, columns)),
      total: totalResult.rows[0].count,
      limit,
      offset,
    });
  } catch (error) {
    console.error('Admin table rows error:', error);
    return NextResponse.json({ error: 'Could not read the table.' }, { status: 500 });
  }
}
