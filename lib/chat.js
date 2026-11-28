import { pool } from './db';
import { isValidUuid } from './helpers';

export async function fetchMessages({ conversationId = null, after = 0, limit = 50, userId }) {
  const select = `SELECT m.id, m.body, m.created_at, m.edited_at, m.user_id, u.display_name, u.role`;
  let sql;
  let params;

  if (after > 0) {
    sql = `${select}
      FROM messages m
      JOIN users u ON u.id = m.user_id
      WHERE m.conversation_id IS NOT DISTINCT FROM $1
        AND m.deleted_at IS NULL AND m.id > $2
      ORDER BY m.id ASC LIMIT $3`;
    params = [conversationId, after, limit];
  } else {
    sql = `${select}
      FROM (
        SELECT * FROM messages
        WHERE conversation_id IS NOT DISTINCT FROM $1 AND deleted_at IS NULL
        ORDER BY id DESC LIMIT $2
      ) m
      JOIN users u ON u.id = m.user_id
      ORDER BY m.id ASC`;
    params = [conversationId, limit];
  }

  const { rows } = await pool.query(sql, params);
  return rows.map((row) => ({
    id: String(row.id),
    body: row.body,
    createdAt: row.created_at,
    editedAt: row.edited_at,
    mine: row.user_id === userId,
    author: { id: row.user_id, displayName: row.display_name, role: row.role },
  }));
}

export function mapMessage(row, userId) {
  return {
    id: String(row.id),
    body: row.body,
    createdAt: row.created_at,
    mine: row.user_id === userId,
    author: {
      id: row.user_id,
      displayName: row.display_name || row.authorName,
      role: row.role || 'user',
    },
  };
}

export async function getConversation(id, userId) {
  if (!isValidUuid(id)) return null;
  const { rows } = await pool.query(
    `SELECT c.id, u.id AS "otherId", u.display_name AS "otherName", u.is_active AS "otherActive"
     FROM conversations c
     JOIN users u ON u.id = CASE WHEN c.user_low = $2 THEN c.user_high ELSE c.user_low END
     WHERE c.id = $1 AND (c.user_low = $2 OR c.user_high = $2)`,
    [id, userId]
  );
  return rows[0] || null;
}
