import { useCallback, useRef, useState } from 'react';
import { formatDate, ResourceStatus, useResource } from './resources';

const money = new Intl.NumberFormat(undefined, { style: 'currency', currency: 'BDT' });
const credits = (minor) => money.format(minor / 100);
const states = { pending: 'Pending', approved: 'Approved in sandbox', rejected: 'Rejected' };
const pageSize = 25;

function amountMinor(value) {
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(value)) return 0;
  const [whole, fraction = ''] = value.split('.');
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
}

export function DoctorEarnings({ api }) {
  const earnings = useResource(api.sandboxEarnings);
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const requestIds = useRef(new Map());
  const data = earnings.data;

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setMessage('');
    setError('');
    const minor = amountMinor(amount.trim());
    if (minor < 1000 || minor > 50000000 || minor > data.available_minor) {
      setError('Enter an amount of at least BDT 10 within your available sandbox balance.');
      return;
    }
    setBusy(true);
    try {
      if (!requestIds.current.has(minor)) requestIds.current.set(minor, crypto.randomUUID());
      await api.requestSandboxWithdrawal({ request_id: requestIds.current.get(minor), amount_minor: minor });
      requestIds.current.delete(minor);
      setAmount('');
      setMessage('Sandbox withdrawal request recorded.');
      earnings.reload();
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="section-divider stack">
      <h2>Sandbox earnings</h2>
      <p className="muted">Use test credits to try the withdrawal review process.</p>
      <ResourceStatus resource={earnings} loading="Loading sandbox earnings…" />
      {data && <>
        <dl className="screening-facts">
          <div><dt>Total earned</dt><dd>{credits(data.earned_minor)}</dd></div>
          <div><dt>Available</dt><dd>{credits(data.available_minor)}</dd></div>
          <div><dt>Pending</dt><dd>{credits(data.pending_minor)}</dd></div>
          <div><dt>Approved in sandbox</dt><dd>{credits(data.approved_minor)}</dd></div>
        </dl>
        {data.available_minor >= 1000 && <form className="stack" onSubmit={submit}>
          <label className="review-field">Amount in BDT
            <input type="text" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)}
              required maxLength={9} disabled={busy} />
          </label>
          <button className="secondary" disabled={busy}>Request sandbox withdrawal</button>
        </form>}
        <h3>Recent requests</h3>
        {data.requests.length === 0 && <p className="muted">No withdrawal requests yet.</p>}
        <ul className="record-list">
          {data.requests.map((item) => <li key={item.id}>
            <strong>{credits(item.amount_minor)} · {states[item.state]}</strong>
            <p>{formatDate(item.created_at)}</p>
            {item.reason && <p>{item.reason}</p>}
          </li>)}
        </ul>
      </>}
      {message && <p role="status">{message}</p>}
      {error && <p className="notice" role="alert">{error}</p>}
    </section>
  );
}

function WithdrawalReview({ api, item, busy, onBusy, onSaved }) {
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  async function resolve(state) {
    if (busy || (state === 'rejected' && !reason.trim())) return;
    onBusy(true);
    setError('');
    try {
      await api.resolveSandboxWithdrawal(item.id, { state, ...(state === 'rejected' && { reason: reason.trim() }) });
      onSaved();
    } catch (failure) {
      setError(failure.message);
    } finally {
      onBusy(false);
    }
  }

  return (
    <li className="stack">
      <strong>{item.doctor_name} · {credits(item.amount_minor)} · {states[item.state]}</strong>
      <p>{formatDate(item.created_at)}</p>
      {item.reason && <p>{item.reason}</p>}
      {item.operator_reference && <p className="muted document-reference">Operator {item.operator_reference}</p>}
      {item.state === 'pending' && <div className="actions">
        <button type="button" className="secondary" disabled={busy || rejecting}
          onClick={() => resolve('approved')}>Approve in sandbox</button>
        <button type="button" className="secondary" disabled={busy}
          onClick={() => setRejecting((value) => !value)} aria-expanded={rejecting}>Reject</button>
      </div>}
      {rejecting && item.state === 'pending' && <form className="stack" onSubmit={(event) => {
        event.preventDefault();
        resolve('rejected');
      }}>
        <label className="review-field">Rejection reason
          <input type="text" value={reason} onChange={(event) => setReason(event.target.value)}
            required maxLength={240} disabled={busy} />
        </label>
        <button className="secondary" disabled={busy || !reason.trim()}>Confirm rejection</button>
      </form>}
      {error && <p className="notice" role="alert">{error}</p>}
    </li>
  );
}

export function AdminSandboxFinance({ api }) {
  const [offset, setOffset] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const load = useCallback((signal) => api.sandboxFinance(offset, signal), [api, offset]);
  const finance = useResource(load);
  const data = finance.data;

  function saved() {
    setMessage('Sandbox withdrawal decision recorded.');
    finance.reload();
  }

  return (
    <section className="card stack">
      <h2>Sandbox finance</h2>
      <p className="muted">Approval records a decision for testing with sandbox credits.</p>
      <ResourceStatus resource={finance} loading="Loading sandbox finance…" />
      {message && <p role="status">{message}</p>}
      {data && <>
        <dl className="screening-facts">
          <div><dt>Gross</dt><dd>{credits(data.gross_minor)}</dd></div>
          <div><dt>Doctor allocation</dt><dd>{credits(data.doctor_minor)}</dd></div>
          <div><dt>Platform allocation</dt><dd>{credits(data.platform_minor)}</dd></div>
          <div><dt>Held for review</dt><dd>{credits(data.held_minor)}</dd></div>
        </dl>
        <h3>Withdrawal requests</h3>
        {data.requests.length === 0 && <p className="muted">No requests on this page.</p>}
        <ul className="record-list">
          {data.requests.map((item) => <WithdrawalReview key={item.id}
            api={api} item={item} busy={busy} onBusy={setBusy} onSaved={saved} />)}
        </ul>
        <div className="actions">
          {offset > 0 && <button type="button" className="secondary" disabled={busy}
            onClick={() => setOffset(offset - pageSize)}>Previous page</button>}
          {data.has_more && <button type="button" className="secondary" disabled={busy}
            onClick={() => setOffset(offset + pageSize)}>Next page</button>}
        </div>
      </>}
    </section>
  );
}
