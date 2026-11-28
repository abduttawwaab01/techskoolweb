'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { signOut } from 'next-auth/react';

const LIMIT = 25;

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString(undefined, {
    month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

function renderValue(value) {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

export default function AdminConsole() {
  const [tab, setTab] = useState('users');
  const [stats, setStats] = useState({});
  const [users, setUsers] = useState([]);
  const [messages, setMessages] = useState([]);
  const [audit, setAudit] = useState([]);
  const [tables, setTables] = useState([]);
  const [selectedTable, setSelectedTable] = useState('');
  const [columns, setColumns] = useState([]);
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [notice, setNotice] = useState('');

  const showError = (error) => setNotice(error.message || 'Something went wrong.');

  const loadRows = useCallback(async (name, pageOffset) => {
    if (!name) return;
    const response = await fetch(
      `/api/admin/tables/${encodeURIComponent(name)}/rows?limit=${LIMIT}&offset=${pageOffset}`
    );
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Could not read the table.');
    setColumns(data.columns || []);
    setRows(data.rows || []);
    setTotal(data.total || 0);
  }, []);

  const loadAll = useCallback(async () => {
    const [statsResponse, usersResponse, messagesResponse, auditResponse, tablesResponse] =
      await Promise.all([
        fetch('/api/admin/stats'),
        fetch('/api/admin/users'),
        fetch('/api/admin/messages'),
        fetch('/api/admin/audit'),
        fetch('/api/admin/tables'),
      ]);
    const [statsData, usersData, messagesData, auditData, tablesData] = await Promise.all([
      statsResponse.json(), usersResponse.json(), messagesResponse.json(),
      auditResponse.json(), tablesResponse.json(),
    ]);
    for (const [response, data] of [
      [statsResponse, statsData], [usersResponse, usersData], [messagesResponse, messagesData],
      [auditResponse, auditData], [tablesResponse, tablesData],
    ]) {
      if (!response.ok) throw new Error(data.error || 'Could not load admin data.');
    }

    setStats(statsData.stats || {});
    setUsers(usersData.users || []);
    setMessages(messagesData.messages || []);
    setAudit(auditData.entries || []);
    setTables(tablesData.tables || []);
    const nextTable = tablesData.tables?.[0]?.name || '';
    setSelectedTable((current) => current || nextTable);
    await loadRows(currentTableOr(nextTable), offset);
  }, [loadRows, offset]);

  // Helper used because setState is async inside loadAll.
  function currentTableOr(fallback) {
    return selectedTable || fallback;
  }

  useEffect(() => {
    loadAll().catch(showError);
  }, [loadAll]);

  useEffect(() => {
    if (selectedTable) loadRows(selectedTable, offset).catch(showError);
  }, [selectedTable, offset, loadRows]);

  async function toggleUser(id, isActive) {
    try {
      setNotice('');
      const response = await fetch(`/api/admin/users/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !isActive }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not update the user.');
      await loadAll();
    } catch (error) {
      showError(error);
    }
  }

  async function deleteMessage(id) {
    try {
      setNotice('');
      const response = await fetch(`/api/admin/messages/${id}`, { method: 'DELETE' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not delete the message.');
      await loadAll();
    } catch (error) {
      showError(error);
    }
  }

  const statCards = [
    ['Users', stats.users],
    ['Messages today', stats.messages_today],
    ['Direct messages', stats.direct_messages],
    ['Active users', stats.active_users],
  ];

  return (
    <div className="admin-page">
      <header className="topbar">
        <Link className="brand" href="/">
          <span className="brand-mark">TC</span>
          <span className="brand-name">Techskool <span>Chat</span></span>
        </Link>
        <div className="topbar-right">
          <span className="badge badge-admin">Admin console</span>
          <Link href="/" className="btn btn-ghost">Back to chat</Link>
          <button type="button" className="btn btn-ghost" onClick={() => signOut({ callbackUrl: '/login' })}>
            Log out
          </button>
        </div>
      </header>

      <main className="admin-main">
        <div className="admin-head">
          <div>
            <h1>Admin overview</h1>
            <p>Monitor the platform, moderate messages and inspect every database table.</p>
          </div>
          <button
            type="button"
            className="btn btn-emerald btn-sm"
            onClick={() => { setNotice(''); loadAll().catch(showError); }}
          >
            Refresh data
          </button>
        </div>

        {notice && <div className="notice" role="alert">{notice}</div>}

        <section className="stats-grid">
          {statCards.map(([label, value]) => (
            <div className="stat-card" key={label}>
              <span className="stat-label">{label}</span>
              <span className="stat-value">{value ?? '—'}</span>
            </div>
          ))}
        </section>

        <nav className="tabs" role="tablist">
          {[['users', 'Users'], ['messages', 'Messages'], ['tables', 'Database tables'], ['audit', 'Audit log']].map(
            ([key, label]) => (
              <button
                type="button"
                key={key}
                className={`tab ${tab === key ? 'active' : ''}`}
                onClick={() => setTab(key)}
              >
                {label}
              </button>
            )
          )}
        </nav>

        <section className={`tab-panel ${tab === 'users' ? 'active' : ''}`}>
          <div className="card">
            <div className="card-head"><div><h2>Registered users</h2><p>Accounts with their role and activity.</p></div></div>
            <div className="table-wrap">
              <table>
                <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Messages</th><th>Joined</th><th>Action</th></tr></thead>
                <tbody>
                  {users.length === 0 ? (
                    <tr><td colSpan={7} className="empty-row">No users found.</td></tr>
                  ) : users.map((person) => (
                    <tr key={person.id}>
                      <td>{person.display_name}</td>
                      <td>{person.email}</td>
                      <td><span className={`badge ${person.role === 'admin' ? 'badge-admin' : 'badge-user'}`}>{person.role}</span></td>
                      <td><span className={`badge ${person.is_active ? 'badge-user' : 'badge-off'}`}>{person.is_active ? 'active' : 'disabled'}</span></td>
                      <td>{person.message_count}</td>
                      <td>{formatDate(person.created_at)}</td>
                      <td className="cell-actions">
                        {person.role === 'admin' ? '—' : (
                          <button
                            type="button"
                            className={`btn btn-sm ${person.is_active ? 'btn-danger' : 'btn-emerald'}`}
                            onClick={() => toggleUser(person.id, person.is_active)}
                          >
                            {person.is_active ? 'Disable' : 'Enable'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section className={`tab-panel ${tab === 'messages' ? 'active' : ''}`}>
          <div className="card">
            <div className="card-head"><div><h2>Recent messages</h2><p>Latest activity across the general room and DMs.</p></div></div>
            <div className="table-wrap">
              <table>
                <thead><tr><th>ID</th><th>Author</th><th>Channel</th><th>Message</th><th>Posted</th><th>Action</th></tr></thead>
                <tbody>
                  {messages.length === 0 ? (
                    <tr><td colSpan={6} className="empty-row">No messages yet.</td></tr>
                  ) : messages.map((message) => (
                    <tr key={message.id}>
                      <td>{message.id}</td>
                      <td>{message.author} ({message.author_email})</td>
                      <td>{message.channel}</td>
                      <td><span className="truncate">{message.body}</span></td>
                      <td>{formatDate(message.created_at)}</td>
                      <td className="cell-actions">
                        {message.deleted_at ? 'Deleted' : (
                          <button type="button" className="btn btn-danger btn-sm" onClick={() => deleteMessage(message.id)}>
                            Delete
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section className={`tab-panel ${tab === 'tables' ? 'active' : ''}`}>
          <div className="card">
            <div className="card-head">
              <div>
                <h2>Database tables</h2>
                <p>Every table in the public schema of Neon. Secrets are redacted.</p>
              </div>
            </div>
            <div className="toolbar">
              <label htmlFor="tableSelect" style={{ fontSize: 13, color: 'var(--muted)' }}>Table</label>
              <select
                id="tableSelect"
                value={selectedTable}
                onChange={(event) => { setSelectedTable(event.target.value); setOffset(0); }}
              >
                {tables.length === 0 ? <option value="">No tables</option> : tables.map((table) => (
                  <option key={table.name} value={table.name}>{table.name} ({table.rowCount} rows)</option>
                ))}
              </select>
              <span id="tableCount" style={{ fontSize: 12, color: 'var(--muted-dim)' }}>{columns.length} columns</span>
            </div>
            <div className="table-wrap">
              <table>
                <thead><tr>{columns.map((column) => <th key={column}>{column}</th>)}</tr></thead>
                <tbody>
                  {rows.length === 0 ? (
                    <tr><td colSpan={Math.max(columns.length, 1)} className="empty-row">No rows in this table.</td></tr>
                  ) : rows.map((row, index) => (
                    <tr key={index}>
                      {columns.map((column) => <td key={column}><span className="truncate">{renderValue(row[column])}</span></td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="pagination">
              <button type="button" className="btn btn-ghost btn-sm" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - LIMIT))}>
                Previous
              </button>
              <span>{total ? `${offset + 1}–${Math.min(offset + LIMIT, total)} of ${total}` : '—'}</span>
              <button type="button" className="btn btn-ghost btn-sm" disabled={offset + LIMIT >= total} onClick={() => setOffset(offset + LIMIT)}>
                Next
              </button>
            </div>
          </div>
        </section>

        <section className={`tab-panel ${tab === 'audit' ? 'active' : ''}`}>
          <div className="card">
            <div className="card-head"><div><h2>Admin audit log</h2><p>Record of moderation actions.</p></div></div>
            <div className="table-wrap">
              <table>
                <thead><tr><th>When</th><th>Admin</th><th>Action</th><th>Target</th><th>Details</th></tr></thead>
                <tbody>
                  {audit.length === 0 ? (
                    <tr><td colSpan={5} className="empty-row">No admin actions recorded yet.</td></tr>
                  ) : audit.map((entry) => (
                    <tr key={entry.id}>
                      <td>{formatDate(entry.created_at)}</td>
                      <td>{entry.admin}</td>
                      <td>{entry.action}</td>
                      <td>{renderValue(entry.target)}</td>
                      <td>{renderValue(entry.details)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
