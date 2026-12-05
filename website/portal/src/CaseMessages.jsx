import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { formatDate, ResourceStatus, useResource } from './resources';

const pageSize = 50;
const pollMs = 10000;
const writable = new Set(['assigned', 'in_review', 'reviewed']);
const denied = (error) => [401, 403, 404].includes(error.status);

function useThread(api, assignmentId) {
  const [thread, setThread] = useState({ rows: null, hasOlder: false });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [closed, setClosed] = useState(false);
  const readRequest = useRef(null);
  const accessLost = useRef(false);

  const close = useCallback((failure) => {
    accessLost.current = true;
    readRequest.current?.abort();
    setThread({ rows: null, hasOlder: false });
    setClosed(true);
    setError(failure);
  }, []);

  const read = useCallback(async (before) => {
    if (readRequest.current || accessLost.current) return;
    const controller = new AbortController();
    readRequest.current = controller;
    setLoading(true);
    try {
      const page = await api.caseMessages(assignmentId, { before, limit: pageSize, signal: controller.signal });
      if (controller.signal.aborted) return;
      setThread((current) => {
        if (before) {
          const known = new Set(current.rows.map(({ id }) => id));
          return { rows: [...current.rows, ...page.filter(({ id }) => !known.has(id))], hasOlder: page.length === pageSize };
        }
        // Keep the older pages only when the new window still overlaps them.
        // A disconnected window can be loaded again from its own cursor.
        const boundary = current.rows?.findIndex(({ id }) => id === page.at(-1)?.id) ?? -1;
        const tail = boundary >= 0 ? current.rows.slice(boundary + 1) : [];
        return {
          rows: [...page, ...tail],
          hasOlder: boundary >= 0 ? current.hasOlder : page.length === pageSize,
        };
      });
      setError(null);
    } catch (failure) {
      if (controller.signal.aborted) return;
      if (denied(failure)) close(failure);
      else setError(failure);
    } finally {
      if (readRequest.current === controller) {
        readRequest.current = null;
        if (!controller.signal.aborted || accessLost.current) setLoading(false);
      }
    }
  }, [api, assignmentId, close]);

  useEffect(() => {
    const readWhenVisible = () => {
      if (!document.hidden) read();
    };
    read();
    const timer = window.setInterval(readWhenVisible, pollMs);
    document.addEventListener('visibilitychange', readWhenVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', readWhenVisible);
      readRequest.current?.abort();
      readRequest.current = null;
    };
  }, [read]);

  function record(message) {
    if (accessLost.current) return;
    // The in-flight page may have started before the send. Discard its result.
    readRequest.current?.abort();
    readRequest.current = null;
    setLoading(false);
    setThread((current) => ({
      ...current,
      rows: current.rows?.some(({ id }) => id === message.id)
        ? current.rows : [message, ...(current.rows ?? [])],
    }));
    read();
  }

  return { ...thread, loading, error, closed, read, close, record };
}

function MessageThread({ api, assignmentId, canSend, otherParty, canReadArchive = false }) {
  const thread = useThread(api, assignmentId);
  const [draft, setDraft] = useState('');
  const [sendError, setSendError] = useState('');
  const [sending, setSending] = useState(false);
  const [writeBlocked, setWriteBlocked] = useState(false);
  const sentRequest = useRef(null);
  const retry = useRef(null);
  const list = useRef(null);
  const keepAtEnd = useRef(true);
  const newestId = thread.rows?.[0]?.id;
  const editable = canSend && !writeBlocked;

  useEffect(() => () => sentRequest.current?.abort(), []);
  useLayoutEffect(() => {
    if (list.current && keepAtEnd.current) list.current.scrollTop = list.current.scrollHeight;
  }, [newestId]);

  async function send(event) {
    event.preventDefault();
    const body = draft.trim();
    if (!editable || !body || thread.closed || sentRequest.current) return;
    const controller = new AbortController();
    sentRequest.current = controller;
    setSending(true);
    setSendError('');
    try {
      if (retry.current?.body !== body) retry.current = { body, client_message_id: crypto.randomUUID() };
      const message = await api.sendCaseMessage(assignmentId, retry.current, controller.signal);
      if (controller.signal.aborted) return;
      retry.current = null;
      setDraft('');
      keepAtEnd.current = true;
      thread.record(message);
    } catch (failure) {
      if (controller.signal.aborted) return;
      if (denied(failure) && !(canReadArchive && failure.status === 404)) {
        thread.close(failure);
        setDraft('');
        retry.current = null;
      } else if (failure.status === 404) {
        // A patient can still read an archived case even when sending is denied.
        setWriteBlocked(true);
        setDraft('');
        retry.current = null;
        thread.read();
      } else {
        setSendError(failure.message);
      }
    } finally {
      if (!controller.signal.aborted) setSending(false);
      sentRequest.current = null;
    }
  }

  return (
    <div className="stack">
      {!thread.closed && <div className="actions">
        <button type="button" className="secondary" disabled={thread.loading}
          onClick={() => thread.read()}>Refresh messages</button>
        {thread.hasOlder && <button type="button" className="secondary" disabled={thread.loading}
          onClick={() => thread.read(thread.rows.at(-1))}>Load older messages</button>}
      </div>}
      {thread.error && <p className="notice" role="alert">{thread.closed && thread.error.status !== 401
        ? 'This conversation is no longer available to your account.' : thread.error.message}</p>}
      {!thread.rows && !thread.error && <p className="muted" role="status">Loading messages…</p>}
      {thread.rows?.length === 0 && <p className="muted">No messages in this conversation yet.</p>}
      {thread.rows?.length > 0 && (
        <ol className="record-list message-list" aria-label="Case messages" tabIndex={0} ref={list}
          onScroll={({ currentTarget }) => {
            keepAtEnd.current = currentTarget.scrollHeight - currentTarget.scrollTop - currentTarget.clientHeight < 12;
          }}>
          {thread.rows.slice().reverse().map((item) => (
            <li key={item.id}>
              <div className="actions">
                <strong>{item.sender_is_self ? 'You' : otherParty}</strong>
                <time className="muted" dateTime={item.created_at}>{formatDate(item.created_at)}</time>
              </div>
              <p>{item.body}</p>
            </li>
          ))}
        </ol>
      )}
      {thread.rows && (editable ? (
        <form className="stack" onSubmit={send}>
          <label className="review-field">
            Message
            <textarea rows={3} required maxLength={2000} value={draft} disabled={sending}
              onChange={(event) => setDraft(event.target.value)} />
          </label>
          <button className="primary" type="submit" disabled={sending || !draft.trim()}>
            {sending ? 'Sending…' : 'Send message'}
          </button>
          {sendError && <p className="notice" role="alert">{sendError}</p>}
        </form>
      ) : <p className="muted">This conversation is read-only.</p>)}
    </div>
  );
}

function PatientThreads({ api, screeningId }) {
  const conversations = useResource(api.conversations);
  const [selectedId, setSelectedId] = useState('');
  const caseThreads = conversations.data?.filter((item) => item.screening_id === screeningId);
  const selected = caseThreads?.find((item) => item.assignment_id === selectedId)
    ?? caseThreads?.find((item) => item.is_active) ?? caseThreads?.[0];

  return (
    <>
      <ResourceStatus resource={conversations} loading="Finding case conversations…" />
      {caseThreads?.length === 0 && <p className="muted">Messages open when a doctor is assigned.</p>}
      {caseThreads?.length > 1 && (
        <label className="review-field">Conversation
          <select value={selected.assignment_id} onChange={(event) => setSelectedId(event.target.value)}>
            {caseThreads.map((item) => (
              <option value={item.assignment_id} key={item.assignment_id}>
                {item.doctor_name} · {formatDate(item.assigned_at)}{item.is_active ? '' : ' · Archived'}
              </option>
            ))}
          </select>
        </label>
      )}
      {selected && <MessageThread api={api} assignmentId={selected.assignment_id} key={selected.assignment_id}
        canSend={selected.is_active && writable.has(selected.status)} otherParty={selected.doctor_name || 'Doctor'}
        canReadArchive />}
    </>
  );
}

export function CaseMessages({ api, assignmentId, assignmentStatus, screeningId, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="stack section-divider">
      <div className="section-heading">
        <h3>Private case messages</h3>
        <button className="secondary" type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? 'Close messages' : 'Open messages'}
        </button>
      </div>
      {open && <>
        <p className="muted">For urgent symptoms, seek in-person care.</p>
        {assignmentId
          ? <MessageThread api={api} assignmentId={assignmentId}
            canSend={writable.has(assignmentStatus)} otherParty="Patient" />
          : <PatientThreads api={api} screeningId={screeningId} />}
      </>}
    </section>
  );
}
