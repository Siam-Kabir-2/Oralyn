import { useCallback, useRef, useState } from 'react';
import { ArrowsClockwise, ListBullets, Receipt, Wallet } from '@phosphor-icons/react';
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

const sections = {
  balances: ['Doctor balances', Wallet],
  withdrawals: ['Withdrawal requests', ListBullets],
  ledger: ['Transaction ledger', Receipt],
};

const filters = {
  withdrawals: { all: 'All requests', pending: 'Pending', approved: 'Approved', rejected: 'Rejected' },
  ledger: { all: 'All transactions', consultation: 'Consultation', lab: 'Lab', held: 'Held for review' },
};

const tables = {
  balances: {
    empty: 'Doctor balances will appear after a sandbox consultation settles.',
    columns: [
      ['Doctor', (item) => item.doctor_name],
      ['Earned', (item) => credits(item.earned_minor)],
      ['Available', (item) => credits(item.available_minor)],
      ['Pending', (item) => credits(item.pending_minor)],
      ['Approved', (item) => credits(item.approved_minor)],
    ],
  },
  ledger: {
    empty: 'Sandbox transactions will appear here after checkout settles.',
    columns: [
      ['Date', (item) => formatDate(item.created_at)],
      ['Type', (item) => item.kind === 'lab' ? 'Lab' : 'Consultation'],
      ['Status', (item) => item.state === 'review_required' ? 'Held for review' : 'Settled'],
      ['Gross', (item) => credits(item.gross_minor)],
      ['Doctor', (item) => credits(item.doctor_minor)],
      ['Platform', (item) => credits(item.platform_minor)],
      ['Held', (item) => credits(item.held_minor)],
    ],
  },
};

function FinanceTable({ section, items }) {
  const { columns } = tables[section];
  return <div className="finance-table" role="region" aria-label={sections[section][0]} tabIndex={0}>
    <table>
      <thead><tr>{columns.map(([label]) => <th scope="col" key={label}>{label}</th>)}</tr></thead>
      <tbody>{items.map((item) => <tr key={item.id}>
        {columns.map(([label, format]) => <td key={label}>{format(item)}</td>)}
      </tr>)}</tbody>
    </table>
  </div>;
}

function FinanceEntries({ api, section }) {
  const [offset, setOffset] = useState(0);
  const [filter, setFilter] = useState('all');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const load = useCallback((signal) => api.sandboxFinancePage(section, filter, offset, signal), [api, section, filter, offset]);
  const page = useResource(load);
  const options = filters[section];
  const data = page.data;

  function saved() {
    setMessage('Sandbox withdrawal decision recorded.');
    page.reload();
  }

  return <section className="card stack">
    <div className="section-heading">
      <h2>{sections[section][0]}</h2>
      <div className="actions">
        {options && <select aria-label={section === 'ledger' ? 'Transaction type' : 'Withdrawal status'}
          value={filter} disabled={busy} onChange={(event) => { setFilter(event.target.value); setOffset(0); }}>
          {Object.entries(options).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>}
        <button className="secondary" type="button" disabled={busy} onClick={page.reload}>
          <ArrowsClockwise aria-hidden="true" /> Refresh
        </button>
      </div>
    </div>
    <ResourceStatus resource={page} loading="Loading sandbox records…" />
    {message && <p className="success" role="status">{message}</p>}
    {data && <>
      {!data.items.length ? <div className="empty-panel"><p>{filter !== 'all'
        ? 'No records match this filter.'
        : tables[section]?.empty || 'Withdrawal requests appear here when a doctor requests test credits.'}</p></div>
        : section === 'withdrawals' ?
        <ul className="record-list">
          {data.items.map((item) => <WithdrawalReview key={item.id}
            api={api} item={item} busy={busy} onBusy={setBusy} onSaved={saved} />)}
        </ul> : <FinanceTable section={section} items={data.items} />}
      {(offset > 0 || data.has_more) && <div className="actions">
        <button type="button" className="secondary" disabled={busy || offset === 0}
          onClick={() => setOffset(offset - pageSize)}>Previous page</button>
        <button type="button" className="secondary" disabled={busy || !data.has_more}
          onClick={() => setOffset(offset + pageSize)}>Next page</button>
      </div>}
    </>}
  </section>;
}

export function AdminSandboxFinance({ api }) {
  const [section, setSection] = useState('balances');
  const load = useCallback((signal) => api.sandboxFinance(0, signal), [api]);
  const finance = useResource(load);
  const data = finance.data;

  return <div className="stack">
    <ResourceStatus resource={finance} loading="Loading sandbox finance…" />
    {data && <>
      <dl className="screening-facts finance-summary">
        <div><dt>Gross sandbox revenue</dt><dd>{credits(data.gross_minor)}</dd></div>
        <div><dt>Doctor allocation</dt><dd>{credits(data.doctor_minor)}</dd></div>
        <div><dt>Platform allocation</dt><dd>{credits(data.platform_minor)}</dd></div>
        <div><dt>Held for review</dt><dd>{credits(data.held_minor)}</dd></div>
      </dl>
      <div className="case-tabs finance-views" role="group" aria-label="Finance views">
        {Object.entries(sections).map(([id, [label, Icon]]) => <button className="secondary" type="button"
          key={id} aria-pressed={section === id} onClick={() => setSection(id)}>
          <Icon aria-hidden="true" /> {label}
        </button>)}
      </div>
      <FinanceEntries api={api} key={section} section={section} />
    </>}
  </div>;
}
