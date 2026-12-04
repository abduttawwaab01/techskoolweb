'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { signOut } from 'next-auth/react';

function formatDate(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString(undefined, {
    month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

function initials(name) {
  return String(name || '?')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join('')
    .toUpperCase() || '?';
}

export default function ChatApp({ user }) {
  const [view, setView] = useState({ type: 'global' });
  const [messages, setMessages] = useState([]);
  const [users, setUsers] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [draft, setDraft] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const messagesRef = useRef(null);
  const seenRef = useRef(new Set());
  const lastRef = useRef({ global: 0, dm: 0 });

  const showError = (error) => setNotice(error.message || 'Something went wrong.');

  const switchView = useCallback((next) => {
    seenRef.current = new Set();
    lastRef.current = { global: 0, dm: 0 };
    setMessages([]);
    setView(next);
    setSidebarOpen(false);
    setNotice('');
  }, []);

  const refreshSidebar = useCallback(async () => {
    const [usersResponse, conversationsResponse] = await Promise.all([
      fetch('/api/users'),
      fetch('/api/conversations'),
    ]);
    const usersData = await usersResponse.json();
    const conversationsData = await conversationsResponse.json();
    if (!usersResponse.ok) throw new Error(usersData.error || 'Could not load users.');
    if (!conversationsResponse.ok) throw new Error(conversationsData.error || 'Could not load conversations.');
    setUsers(usersData.users || []);
    setConversations(conversationsData.conversations || []);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const after = view.type === 'global' ? lastRef.current.global : lastRef.current.dm;
      const url = view.type === 'global'
        ? `/api/messages?after=${after}&limit=50`
        : `/api/conversations/${encodeURIComponent(view.id)}/messages?after=${after}&limit=50`;

      const response = await fetch(url);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not load messages.');
      if (cancelled) return;

      const fresh = (data.messages || []).filter((message) => !seenRef.current.has(message.id));
      if (fresh.length) {
        fresh.forEach((message) => seenRef.current.add(message.id));
        setMessages((previous) => [...previous, ...fresh]);
        const maximum = Math.max(...fresh.map((message) => Number(message.id)));
        if (view.type === 'global') {
          lastRef.current.global = Math.max(lastRef.current.global, maximum);
        } else {
          lastRef.current.dm = Math.max(lastRef.current.dm, maximum);
        }
      }
    }

    load().catch(showError);
    const timer = setInterval(() => load().catch(showError), 2500);
    return () => { cancelled = true; clearInterval(timer); };
  }, [view]);

  useEffect(() => {
    refreshSidebar().catch(showError);
    const timer = setInterval(() => refreshSidebar().catch(showError), 15000);
    return () => clearInterval(timer);
  }, [refreshSidebar]);

  useEffect(() => {
    const element = messagesRef.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [messages]);

  async function openDm(person) {
    try {
      setNotice('');
      const response = await fetch('/api/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: person.id }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not start the conversation.');
      switchView({ type: 'dm', id: data.conversation.id, name: person.displayName });
      refreshSidebar().catch(showError);
    } catch (error) {
      showError(error);
    }
  }

  async function handleSend(event) {
    event.preventDefault();
    const body = draft.trim();
    if (!body || busy) return;

    const current = view;
    setBusy(true);
    try {
      const url = current.type === 'global'
        ? '/api/messages'
        : `/api/conversations/${encodeURIComponent(current.id)}/messages`;
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not send your message.');

      if (view.type === current.type && view.id === current.id) {
        const message = data.message;
        if (!seenRef.current.has(message.id)) {
          seenRef.current.add(message.id);
          setMessages((previous) => [...previous, message]);
          const id = Number(message.id);
          if (current.type === 'global') lastRef.current.global = Math.max(lastRef.current.global, id);
          else lastRef.current.dm = Math.max(lastRef.current.dm, id);
        }
      }

      setDraft('');
      setNotice('');
      refreshSidebar().catch(showError);
    } catch (error) {
      showError(error);
    } finally {
      setBusy(false);
    }
  }

  const isGlobal = view.type === 'global';

  return (
    <div className="app-page">
      <header className="topbar">
        <Link className="brand" href="/">
          <span className="brand-mark">TC</span>
          <span className="brand-name">Techskool <span>Chat</span></span>
        </Link>
        <div className="topbar-right">
          <div className="user-chip">
            <span className="avatar">{initials(user.name)}</span>
            <span className="user-name">{user.name}</span>
            <span className={`badge ${user.role === 'admin' ? 'badge-admin' : 'badge-user'}`}>{user.role}</span>
          </div>
          {user.role === 'admin' && <Link href="/admin" className="btn btn-ghost">Admin</Link>}
          <button type="button" className="btn btn-ghost" onClick={() => signOut({ callbackUrl: '/login' })}>
            Log out
          </button>
        </div>
      </header>

      <div className="layout">
        <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
          <div className="sidebar-section">
            <h2>Rooms</h2>
            <button
              type="button"
              className={`sidebar-item ${isGlobal ? 'active' : ''}`}
              onClick={() => switchView({ type: 'global' })}
            >
              <span className="item-main">
                <span className="item-title"># general</span>
                <span className="item-sub">Everyone's room</span>
              </span>
            </button>
          </div>

          <div className="sidebar-section">
            <h2>Direct messages</h2>
            {conversations.length === 0 ? (
              <p className="sidebar-empty">No conversations yet.</p>
            ) : conversations.map((conversation) => (
              <button
                key={conversation.id}
                type="button"
                className={`sidebar-item ${!isGlobal && view.id === conversation.id ? 'active' : ''}`}
                onClick={() => switchView({
                  type: 'dm',
                  id: conversation.id,
                  name: conversation.otherName,
                })}
              >
                <span className="avatar">{initials(conversation.otherName)}</span>
                <span className="item-main">
                  <span className="item-title">{conversation.otherName}</span>
                  <span className="item-sub">{conversation.lastBody || 'Start a conversation'}</span>
                </span>
              </button>
            ))}
          </div>

          <div className="sidebar-section">
            <h2>People</h2>
            {users.length === 0 ? (
              <p className="sidebar-empty">No other members yet.</p>
            ) : users.map((person) => (
              <button key={person.id} type="button" className="sidebar-item" onClick={() => openDm(person)}>
                <span className="avatar">{initials(person.displayName)}</span>
                <span className="item-main">
                  <span className="item-title">{person.displayName}</span>
                  <span className="item-sub">{person.role === 'admin' ? 'Admin' : 'Member'}</span>
                </span>
              </button>
            ))}
          </div>
        </aside>

        <main className="chat-panel">
          <div className="chat-header">
            <div>
              <h1>{isGlobal ? '# general' : view.name}</h1>
              <p>{isGlobal ? 'A place for the whole team' : 'Private conversation'}</p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <button
                type="button"
                className="btn btn-ghost btn-sm sidebar-toggle"
                onClick={() => setSidebarOpen((open) => !open)}
              >
                People &amp; DMs
              </button>
              <span className={`badge ${isGlobal ? 'badge-user' : 'badge-admin'}`}>
                {isGlobal ? 'Public room' : 'Direct message'}
              </span>
            </div>
          </div>

          <div className="messages" ref={messagesRef}>
            {messages.length === 0 ? (
              <div className="messages-empty">
                <strong>No messages yet</strong>
                <span>Say hello to get the conversation started.</span>
              </div>
            ) : messages.map((message) => (
              <div key={message.id} className={`message ${message.mine ? 'mine' : 'theirs'}`}>
                <div className="message-meta">
                  <strong>{message.mine ? 'You' : message.author.displayName}</strong>
                  <span>{formatDate(message.createdAt)}</span>
                </div>
                <div className="message-body">{message.body}</div>
              </div>
            ))}
          </div>

          {notice && <div className="notice" role="alert">{notice}</div>}

          <form className="composer" onSubmit={handleSend}>
            <textarea
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault();
                  event.currentTarget.form.requestSubmit();
                }
              }}
              rows={1}
              maxLength={2000}
              placeholder="Type a message…"
              aria-label="Message"
            />
            <button type="submit" className="btn btn-gold" disabled={busy}>Send</button>
          </form>
        </main>
      </div>
    </div>
  );
}
