import { useCallback, useEffect, useRef, useState } from 'react';
import { ClipboardText } from '@phosphor-icons/react';
import { LabOrderInfo, labStatuses } from './CaseDocuments';
import { formatDate, ResourceStatus, useResource } from './resources';

const pageSize = 25;

function LabOrderDetail({ api, order, onUpdated }) {
  const [findings, setFindings] = useState('');
  const [summary, setSummary] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function update(event) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError('');
    try {
      if (order.status === 'ordered') {
        await api.startLabOrder(order.id);
        onUpdated('Lab order started.');
      } else {
        await api.submitLabReport(order.id, { findings: findings.trim(), summary: summary.trim() });
        onUpdated('Report published.');
      }
    } catch (failure) {
      setError(failure.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="card stack">
      <h2>Lab order {order.id.slice(0, 8).toUpperCase()}</h2>
      {order.patient_name && <p>Patient {order.patient_name}</p>}
      {order.clinical_notes && <dl className="review-notes">
        <div><dt>Notes from the doctor</dt><dd>{order.clinical_notes}</dd></div>
      </dl>}
      <LabOrderInfo order={order} api={api} />
      {order.status !== 'reported' && (
        <form className="stack section-divider" onSubmit={update}>
          {order.status === 'in_progress' && (
            <>
              <h3>Publish report</h3>
              <label className="review-field">Findings
                <textarea rows={5} required maxLength={4000} value={findings} disabled={saving}
                  onChange={(event) => setFindings(event.target.value)} />
              </label>
              <label className="review-field">Summary
                <textarea rows={3} required maxLength={2000} value={summary} disabled={saving}
                  onChange={(event) => setSummary(event.target.value)} />
              </label>
            </>
          )}
          <button className="primary" type="submit" disabled={saving || (order.status === 'in_progress'
            && (!findings.trim() || !summary.trim()))}>
            {saving ? 'Saving…' : order.status === 'ordered' ? 'Start order' : 'Publish report'}
          </button>
          {error && <p className="notice" role="alert">{error}</p>}
        </form>
      )}
    </section>
  );
}

function LabQueue({ api }) {
  const [status, setStatus] = useState('');
  const [offset, setOffset] = useState(0);
  const [selectedId, setSelectedId] = useState(null);
  const [message, setMessage] = useState('');
  const detailRegion = useRef(null);
  const load = useCallback((signal) => api.labQueue({
    limit: pageSize, offset, ...(status ? { status } : {}),
  }, signal), [api, status, offset]);
  const queue = useResource(load);
  const orders = queue.data?.items ?? [];
  const selected = orders.find((item) => item.id === selectedId);
  useEffect(() => {
    if (selected && window.matchMedia('(max-width: 650px)').matches) {
      detailRegion.current?.focus();
    }
  }, [selected]);

  return (
    <div className="workspace-grid">
      <section className="card stack">
        <div className="section-heading">
          <h2>Order queue</h2>
          <button className="secondary" type="button" onClick={queue.reload}>Refresh queue</button>
        </div>
        <label className="review-field">Order status
          <select value={status} onChange={(event) => {
            setStatus(event.target.value);
            setOffset(0);
            setSelectedId(null);
          }}>
            <option value="">All orders</option>
            {Object.entries(labStatuses).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
          </select>
        </label>
        {queue.error?.status === 403
          ? <p className="notice" role="alert">Ask an Oralyn administrator to link your account to an active lab facility, then refresh the queue.</p>
          : <ResourceStatus resource={queue} loading="Loading the lab queue…" />}
        {queue.data && !orders.length && <div className="empty-panel">
          <span className="icon-tile"><ClipboardText aria-hidden="true" /></span>
          <h3>{status ? 'No orders match this status' : 'No lab orders yet'}</h3>
          <p>{status ? 'Choose All orders to see the full queue.' : 'Orders sent to your assigned facility will appear here.'}</p>
        </div>}
        <ul className="record-list">
          {orders.map((order) => (
            <li key={order.id}>
              <button className="record" type="button" aria-pressed={selectedId === order.id}
                onClick={() => { setSelectedId(order.id); setMessage(''); }}>
                <strong>{order.tests.map((test) => test.name).join(', ')}</strong>
                <span>{labStatuses[order.status]} · {formatDate(order.created_at)} · {order.id.slice(0, 8)}</span>
              </button>
            </li>
          ))}
        </ul>
        {(offset > 0 || queue.data?.has_more) && (
          <div className="actions" role="group" aria-label="Queue pagination">
            <button className="secondary" type="button" disabled={offset === 0}
              onClick={() => { setOffset(offset - pageSize); setSelectedId(null); }}>Previous</button>
            <button className="secondary" type="button" disabled={!queue.data?.has_more}
              onClick={() => { setOffset(offset + pageSize); setSelectedId(null); }}>Next</button>
          </div>
        )}
      </section>
      <div className="stack" ref={detailRegion} tabIndex={-1}>
        {message && <p className="success" role="status">{message}</p>}
        {selected && <LabOrderDetail key={`${selected.id}:${selected.status}`} api={api}
          order={selected} onUpdated={(text) => { setMessage(text); queue.reload(); }} />}
      </div>
    </div>
  );
}

const catalogMoney = new Intl.NumberFormat(undefined, { style: 'currency', currency: 'BDT' });

function LabCatalog({ api }) {
  const catalog = useResource(api.labCatalog);
  return (
    <section className="card stack">
      <div className="section-heading">
        <h2>Diagnostic test catalog</h2>
        <button className="secondary" type="button" onClick={catalog.reload}>Refresh catalog</button>
      </div>
      {catalog.error?.status === 403
        ? <p className="notice" role="alert">Ask your Oralyn administrator to confirm your facility access.</p>
        : <ResourceStatus resource={catalog} loading="Loading the diagnostic test catalog…" />}
      {catalog.data && <>
        <p className="muted">{catalog.data.facilities.map(({ name }) => name).join(' · ')}</p>
        {catalog.data.tests.length === 0 && <p className="muted">There are no active tests in the catalog.</p>}
        <ul className="record-list">
          {catalog.data.tests.map((test) => (
            <li className="record" key={test.code}>
              <strong>{test.name}</strong>
              <span>{test.code}</span>
              {test.checkout_price_minor != null &&
                <span>Sandbox price {catalogMoney.format(test.checkout_price_minor / 100)}</span>}
            </li>
          ))}
        </ul>
      </>}
    </section>
  );
}

export default function LabPortal({ api, section }) {
  return section === 'catalog' ? <LabCatalog api={api} /> : <LabQueue api={api} />;
}
