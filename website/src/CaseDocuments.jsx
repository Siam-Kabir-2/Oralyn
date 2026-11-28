import { useCallback, useRef, useState } from 'react';
import { formatDate, ResourceStatus, useResource } from './resources';
import SandboxCheckout from './SandboxCheckout';

export const labStatuses = {
  ordered: 'Ordered',
  in_progress: 'In progress',
  reported: 'Report ready',
};

export function DownloadCarePdf({ api, id, kind }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function download() {
    setBusy(true);
    setError('');
    try {
      const blob = await api.carePdf(id, kind);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `oralyn-${kind}-${id}.pdf`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack">
      <button type="button" className="secondary" disabled={busy} onClick={download}>
        {busy ? 'Preparing PDF…' : kind === 'lab-report' ? 'Download report PDF' : 'Download prescription PDF'}
      </button>
      {error && <p className="notice" role="alert">{error}</p>}
    </div>
  );
}

export function LabOrderInfo({ order, api, canPay = false }) {
  const paymentDue = Number.isInteger(order.checkout_amount_minor) && order.paid_at == null;
  return (
    <div className="stack">
      <div>
        <h3>{order.facility_name}</h3>
        <p className="muted">{paymentDue ? 'Awaiting payment' : labStatuses[order.status]} · {formatDate(order.created_at)}</p>
      </div>
      <ul className="document-items">{order.tests.map((test) => <li key={test.code}>{test.name}</li>)}</ul>
      {paymentDue && canPay && <SandboxCheckout api={api}
        target={{ kind: 'lab', target_id: order.id }} amountMinor={order.checkout_amount_minor} />}
      {order.status === 'reported' && (
        <>
          <dl className="review-notes">
            <div><dt>Findings</dt><dd>{order.report_findings}</dd></div>
            <div><dt>Summary</dt><dd>{order.report_summary}</dd></div>
          </dl>
          <DownloadCarePdf api={api} id={order.id} kind="lab-report" />
        </>
      )}
    </div>
  );
}

function LabOrderForm({ api, assignmentId, onSaved }) {
  const catalog = useResource(api.labCatalog);
  const [facility, setFacility] = useState('');
  const [tests, setTests] = useState([]);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const requestId = useRef(null);

  async function submit(event) {
    event.preventDefault();
    if (!facility || !tests.length || saving) return;
    requestId.current ??= crypto.randomUUID();
    setSaving(true);
    setError('');
    try {
      await api.createLabOrder(assignmentId, {
        request_id: requestId.current, facility_id: facility,
        test_codes: tests, clinical_notes: notes.trim() || null,
      });
      onSaved('Lab order sent.');
    } catch (failure) {
      setError(failure.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="stack section-divider" onSubmit={submit}>
      <h3>New lab order</h3>
      <ResourceStatus resource={catalog} loading="Loading lab facilities and tests…" />
      {catalog.data && (
        <>
          {(!catalog.data.facilities.length || !catalog.data.tests.length) && (
            <p className="muted">No active labs or tests are available.</p>
          )}
          <label className="review-field">Lab facility
            <select value={facility} required disabled={saving} onChange={(event) => setFacility(event.target.value)}>
              <option value="">Select a lab</option>
              {catalog.data.facilities.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          <fieldset disabled={saving}>
            <legend>Tests requested</legend>
            {catalog.data.tests.map((test) => (
              <label className="checkbox-label" key={test.code}>
                <input type="checkbox" checked={tests.includes(test.code)} onChange={(event) => {
                  setTests((current) => event.target.checked
                    ? [...current, test.code] : current.filter((code) => code !== test.code));
                }} />
                {test.name}
              </label>
            ))}
          </fieldset>
          <label className="review-field">Notes for the lab
            <textarea rows={3} value={notes} maxLength={2000} disabled={saving}
              onChange={(event) => setNotes(event.target.value)} />
          </label>
          <button type="submit" className="primary" disabled={saving || !facility || !tests.length}>
            {saving ? 'Sending order…' : 'Send lab order'}
          </button>
        </>
      )}
      {error && <p className="notice" role="alert">{error}</p>}
    </form>
  );
}

function PrescriptionForm({ api, assignmentId, onSaved }) {
  const [diagnosis, setDiagnosis] = useState('');
  const [medications, setMedications] = useState([]);
  const [advice, setAdvice] = useState('');
  const [followUp, setFollowUp] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const requestId = useRef(null);

  function changeMedication(id, field, value) {
    setMedications((current) => current.map((item) => item.id === id ? { ...item, [field]: value } : item));
  }

  async function submit(event) {
    event.preventDefault();
    if (saving) return;
    if (!diagnosis.trim() || medications.some((item) => !item.name.trim() || !item.directions.trim())) {
      setError('Enter the diagnosis and complete each medication’s name and directions.');
      return;
    }
    requestId.current ??= crypto.randomUUID();
    setSaving(true);
    setError('');
    try {
      await api.issuePrescription(assignmentId, {
        request_id: requestId.current, diagnosis: diagnosis.trim(),
        medications: medications.map(({ name, directions }) => ({ name: name.trim(), directions: directions.trim() })),
        advice: advice.trim() || null, follow_up: followUp.trim() || null,
      });
      onSaved('Prescription issued.');
    } catch (failure) {
      setError(failure.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="stack section-divider" onSubmit={submit}>
      <h3>New prescription</h3>
      <p className="muted">Write the diagnosis, medication directions, care advice, and follow-up in English.</p>
      <label className="review-field">Clinical diagnosis
        <textarea rows={2} value={diagnosis} maxLength={1000} required disabled={saving}
          onChange={(event) => setDiagnosis(event.target.value)} />
      </label>
      {medications.map((item, index) => (
        <fieldset className="stack" key={item.id} disabled={saving}>
          <legend>Medication {index + 1}</legend>
          <label className="review-field">Name and strength
            <input type="text" value={item.name} maxLength={160} required
              onChange={(event) => changeMedication(item.id, 'name', event.target.value)} />
          </label>
          <label className="review-field">Dose, route, frequency and duration
            <textarea rows={2} value={item.directions} maxLength={500} required
              onChange={(event) => changeMedication(item.id, 'directions', event.target.value)} />
          </label>
          <button type="button" className="secondary" onClick={() =>
            setMedications((current) => current.filter((medication) => medication.id !== item.id))}>
            Remove medication
          </button>
        </fieldset>
      ))}
      <button type="button" className="secondary" disabled={saving || medications.length >= 20}
        onClick={() => setMedications((current) => [...current, {
          id: crypto.randomUUID(), name: '', directions: '',
        }])}>Add medication</button>
      <label className="review-field">Care advice
        <textarea rows={3} value={advice} maxLength={2000} disabled={saving}
          onChange={(event) => setAdvice(event.target.value)} />
      </label>
      <label className="review-field">Follow-up
        <textarea rows={2} value={followUp} maxLength={1000} disabled={saving}
          onChange={(event) => setFollowUp(event.target.value)} />
      </label>
      <button type="submit" className="primary" disabled={saving}>
        {saving ? 'Issuing…' : 'Issue prescription'}
      </button>
      {error && <p className="notice" role="alert">{error}</p>}
    </form>
  );
}

export default function CaseDocuments({ api, screeningId, assignmentId }) {
  const load = useCallback((signal) => api.caseDocuments(screeningId, signal), [api, screeningId]);
  const documents = useResource(load);
  const [form, setForm] = useState('');
  const [message, setMessage] = useState('');

  function saved(text) {
    setForm('');
    setMessage(text);
    documents.reload();
  }

  return (
    <section className="stack section-divider">
      <div className="section-heading">
        <h2>Lab orders and prescriptions</h2>
        <button type="button" className="secondary" onClick={documents.reload}>Refresh documents</button>
      </div>
      <ResourceStatus resource={documents} loading="Loading care documents…" />
      {message && <p className="success" role="status">{message}</p>}
      {documents.data && (
        <>
          {assignmentId && (
            <div className="actions">
              <button type="button" className="secondary" aria-pressed={form === 'lab'}
                onClick={() => { setForm(form === 'lab' ? '' : 'lab'); setMessage(''); }}>Order lab tests</button>
              <button type="button" className="secondary" aria-pressed={form === 'rx'}
                onClick={() => { setForm(form === 'rx' ? '' : 'rx'); setMessage(''); }}>Write prescription</button>
            </div>
          )}
          {form === 'lab' && <LabOrderForm api={api} assignmentId={assignmentId} onSaved={saved} />}
          {form === 'rx' && <PrescriptionForm api={api} assignmentId={assignmentId} onSaved={saved} />}
          {!documents.data.orders.length && !documents.data.prescriptions.length && (
            <p className="muted">Lab orders and issued prescriptions will appear here.</p>
          )}
          {documents.data.orders.map((order) => (
            <article className="section-divider" key={order.id}>
              <LabOrderInfo api={api} order={order} canPay={!assignmentId} />
            </article>
          ))}
          {documents.data.prescriptions.map((prescription) => (
            <article className="stack section-divider" key={prescription.id}>
              <div>
                <h3>Prescription</h3>
                <p className="muted">{prescription.doctor_name} · {formatDate(prescription.issued_at)}</p>
              </div>
              <dl className="review-notes">
                <div><dt>Diagnosis</dt><dd>{prescription.diagnosis}</dd></div>
                {prescription.medications.map((medicine, index) => (
                  <div key={index}><dt>{medicine.name}</dt><dd>{medicine.directions}</dd></div>
                ))}
                {prescription.advice && <div><dt>Care advice</dt><dd>{prescription.advice}</dd></div>}
                {prescription.follow_up && <div><dt>Follow-up</dt><dd>{prescription.follow_up}</dd></div>}
              </dl>
              <DownloadCarePdf api={api} id={prescription.id} kind="prescription" />
            </article>
          ))}
        </>
      )}
    </section>
  );
}
