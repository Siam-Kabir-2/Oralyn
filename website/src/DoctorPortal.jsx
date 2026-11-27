import { useCallback, useState } from 'react';
import CaseDocuments from './CaseDocuments';
import { CaseMessages } from './CaseMessages';
import ScreeningDetails from './ScreeningDetails';
import { caseStatus, formatDate, ResourceStatus, reviewFields, useResource } from './resources';
import { DoctorEarnings } from './SandboxFinance';

function ReviewForm({ api, assignment, review, onSaved, onUnavailable }) {
  const [fields, setFields] = useState(() => ({
    observations: review?.observations ?? '',
    recommendations: review?.recommendations ?? '',
    follow_up: review?.follow_up ?? '',
  }));
  const [version, setVersion] = useState(review?.version ?? 0);
  const [state, setState] = useState(review?.state);
  const [saving, setSaving] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const writable = state !== 'submitted' && ['assigned', 'in_review'].includes(assignment.review_requests.status);

  async function save(event) {
    event.preventDefault();
    if (!writable || saving || conflict) return;
    const submit = event.nativeEvent.submitter?.value === 'submit';
    const content = Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, value.trim()]));
    if (Object.values(content).some((value) => !value)) {
      setError('Enter observations, recommendations, and follow-up.');
      return;
    }
    setSaving(true);
    setMessage('');
    setError('');
    try {
      const result = await api.saveReview(assignment.id, {
        ...content,
        expected_version: version,
        submit,
      });
      setFields(content);
      setVersion(result.review_version);
      setState(result.review_state);
      setMessage(submit ? 'Review submitted to the patient.' : 'Draft saved.');
      onSaved(assignment.id, result.review_state === 'submitted' ? 'reviewed' : 'in_review');
    } catch (failure) {
      if (failure.status === 401 || failure.status === 403 || failure.status === 404) {
        onUnavailable();
      } else {
        setConflict(failure.status === 409);
        setError(failure.status === 409 ? 'This review changed. Reload the case before saving.' : failure.message);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="stack section-divider" onSubmit={save}>
      <h2>Doctor review</h2>
      {!writable && !review && <p className="muted">Review editing is closed for this case.</p>}
      {(writable || review || state === 'submitted') && reviewFields.map(([key, label, maxLength]) => (
        <label className="review-field" key={key}>
          {label}
          <textarea rows={3} value={fields[key]} maxLength={maxLength} required
            readOnly={!writable} disabled={saving}
            onChange={(event) => setFields({ ...fields, [key]: event.target.value })} />
        </label>
      ))}
      {writable && (
        <div className="actions">
          <button className="secondary" type="submit" value="draft" disabled={saving || conflict}>Save draft</button>
          <button className="primary" type="submit" value="submit" disabled={saving || conflict}>Submit review</button>
        </div>
      )}
      {message && <p className="success" role="status">{message}</p>}
      {error && <p className="notice" role="alert">{error}</p>}
    </form>
  );
}

function CaseDetail({ api, assignmentId, onSaved, onUnavailable }) {
  const load = useCallback((signal) => api.assignedCase(assignmentId, signal), [api, assignmentId]);
  const detail = useResource(load);

  return (
    <section className="card stack">
      <div className="section-heading">
        <h2>Case details</h2>
        <button className="secondary" type="button" onClick={detail.reload}>Reload case</button>
      </div>
      <ResourceStatus resource={detail} loading="Loading assigned case…" />
      {detail.data && (
        <>
          <ScreeningDetails api={api} screening={detail.data.screening} />
          <ReviewForm api={api} assignment={detail.data.assignment} review={detail.data.review}
            onSaved={onSaved} onUnavailable={onUnavailable} />
          <CaseDocuments api={api} screeningId={detail.data.screening.id} assignmentId={assignmentId} />
          <CaseMessages api={api} assignmentId={assignmentId}
            assignmentStatus={detail.data.assignment.review_requests.status} />
        </>
      )}
    </section>
  );
}

export default function DoctorPortal({ api }) {
  const assigned = useResource(api.assignedCases);
  const [selectedId, setSelectedId] = useState(null);
  const [updatedStatus, setUpdatedStatus] = useState({});
  const [unavailable, setUnavailable] = useState(false);
  const [showEarnings, setShowEarnings] = useState(false);
  const selected = assigned.data?.find((item) => item.id === selectedId);

  function refresh() {
    setUpdatedStatus({});
    setUnavailable(false);
    assigned.reload();
  }

  return (
    <div className="workspace-grid">
      <section className="card stack">
        <div className="section-heading">
          <h2>Assigned cases</h2>
          <button className="secondary" type="button" onClick={refresh}>Refresh</button>
        </div>
        <button className="secondary" type="button" aria-expanded={showEarnings}
          onClick={() => setShowEarnings((visible) => !visible)}>Sandbox earnings</button>
        {showEarnings && <DoctorEarnings api={api} />}
        <ResourceStatus resource={assigned} loading="Loading assigned cases…" />
        {assigned.data?.length === 0 && <p className="muted">New assignments will appear here.</p>}
        <ul className="record-list">
          {assigned.data?.map((item) => (
            <li key={item.id}>
              <button className="record" type="button" aria-pressed={selectedId === item.id}
                onClick={() => {
                  setUnavailable(false);
                  setSelectedId(item.id);
                }}>
                <strong>{caseStatus(updatedStatus[item.id] ?? item.review_requests.status)}</strong>
                <span>Assigned {formatDate(item.assigned_at)}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
      {unavailable && <p className="card notice" role="alert">This case is no longer available to your account.</p>}
      {selected && (
        <CaseDetail api={api} assignmentId={selected.id} key={selected.id}
          onSaved={(id, status) => setUpdatedStatus((current) => ({ ...current, [id]: status }))}
          onUnavailable={() => {
            setSelectedId(null);
            setUnavailable(true);
            assigned.reload();
          }} />
      )}
    </div>
  );
}
