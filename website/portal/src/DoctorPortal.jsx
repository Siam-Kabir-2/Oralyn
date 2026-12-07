import { useCallback, useState } from 'react';
import CaseDocuments, { LabOrderForm, PrescriptionForm } from './CaseDocuments';
import { ArrowLeft, ArrowRight, ChatCircle, ClipboardText, FileText, Flask, NotePencil } from '@phosphor-icons/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { doctorCasePath } from './routes';
import { CaseMessages } from './CaseMessages';
import ScreeningDetails from './ScreeningDetails';
import { caseStatus, CaseStatus, formatDate, ResourceStatus, reviewFields, useResource } from './resources';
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
      onSaved({ ...content, version: result.review_version, state: result.review_state });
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
    <form className="card stack" onSubmit={save}>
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

const caseTabs = [
  ['overview', 'Overview', ClipboardText],
  ['review', 'Review', NotePencil],
  ['documents', 'Care plan', FileText],
  ['messages', 'Messages', ChatCircle],
];

const careTabs = ['documents', 'lab-orders', 'prescriptions'];
const filterableStates = ['assigned', 'in_review', 'reviewed'];

function queueFilter(search) {
  const status = new URLSearchParams(search).get('status');
  return filterableStates.includes(status) ? `?status=${status}` : '';
}

function CaseDetail({ api, assignmentId, tab, search }) {
  const router = useRouter();
  const load = useCallback((signal) => api.assignedCase(assignmentId, signal), [api, assignmentId]);
  const detail = useResource(load);
  const [status, setStatus] = useState('');
  const [savedReview, setSavedReview] = useState(null);
  const [message, setMessage] = useState('');
  const [unavailable, setUnavailable] = useState(false);
  const filter = queueFilter(search);
  const path = (section) => doctorCasePath(assignmentId, section) + filter;

  function saved(text) {
    setMessage(text);
    router.push(path('documents'));
  }

  const data = detail.data;
  const inCarePlan = careTabs.includes(tab);
  const caseState = status || data?.assignment.review_requests.status;
  return <div className="stack case-page">
    <Link className="quiet-link" href={'/doctor/cases' + filter}><ArrowLeft aria-hidden="true" /> Assigned cases</Link>
    <div className="workspace-title">
      <div>
        <h1>Case {assignmentId.slice(0, 8).toUpperCase()}</h1>
        {data && <div className="case-meta">
          <CaseStatus value={caseState} />
          <time dateTime={data.assignment.assigned_at}>{formatDate(data.assignment.assigned_at)}</time>
        </div>}
      </div>
      {unavailable && <button className="secondary" type="button" onClick={() => {
        setStatus('');
        setSavedReview(null);
        setUnavailable(false);
        detail.reload();
      }}>Reload case</button>}
    </div>
    <ResourceStatus resource={detail} loading="Loading assigned case…" />
    {unavailable && <p className="notice" role="alert">Access to this case changed. Reload the case to continue.</p>}
    {data && !unavailable && <>
      <nav className="case-tabs" aria-label="Case actions">
        {caseTabs.map(([id, label, Icon]) => <Link key={id} href={path(id)}
          aria-current={tab === id || (id === 'documents' && inCarePlan) ? 'page' : undefined}><Icon aria-hidden="true" />{label}</Link>)}
      </nav>
      {tab === 'overview' && <div className="case-overview">
        <section className="card stack"><ScreeningDetails api={api} screening={data.screening} /></section>
        <section className="card stack case-next">
          <h2>Next step</h2>
          <p className="muted">{caseState === 'reviewed'
            ? 'Open the care plan to check lab orders and prescriptions.'
            : 'Review the screening and record your observations before sharing feedback.'}</p>
          <Link className="primary" href={path(caseState === 'reviewed' ? 'documents' : 'review')}>
            {caseState === 'reviewed' ? 'Open care plan' : caseState === 'in_review' ? 'Continue review' : 'Start review'} <ArrowRight aria-hidden="true" />
          </Link>
        </section>
      </div>}
      <div hidden={tab !== 'review'}><ReviewForm api={api} assignment={data.assignment} review={savedReview ?? data.review}
        onSaved={(review) => {
          setSavedReview(review);
          setStatus(review.state === 'submitted' ? 'reviewed' : 'in_review');
        }} onUnavailable={() => setUnavailable(true)} /></div>
      {tab === 'documents' && <section className="card care-toolbar">
        <div><h2>Care plan</h2><p className="muted">Create orders and prescriptions for this case.</p></div>
        <div className="actions">
          <Link className="primary" href={path('lab-orders')}><Flask aria-hidden="true" /> Order lab tests</Link>
          <Link className="secondary" href={path('prescriptions')}><FileText aria-hidden="true" /> Write prescription</Link>
        </div>
      </section>}
      {tab === 'lab-orders' && <LabOrderForm api={api} assignmentId={assignmentId} onSaved={saved} />}
      {tab === 'prescriptions' && <PrescriptionForm api={api} assignmentId={assignmentId} onSaved={saved} />}
      {tab === 'messages' && <div className="card"><CaseMessages api={api} assignmentId={assignmentId}
        assignmentStatus={status || data.assignment.review_requests.status} defaultOpen /></div>}
      {tab === 'documents' && <div className="card"><CaseDocuments api={api} screeningId={data.screening.id} message={message} /></div>}
    </>}
  </div>;
}

function AssignedCases({ api, search }) {
  const router = useRouter();
  const assigned = useResource(api.assignedCases);
  const filterQuery = queueFilter(search);
  const filter = new URLSearchParams(filterQuery).get('status') || '';
  const cases = assigned.data?.filter((item) => !filter || item.review_requests?.status === filter);

  return <section className="card stack case-queue">
    <div className="section-heading">
      <label className="review-field">Case status
        <select value={filter} onChange={(event) => {
          const status = event.target.value;
          router.replace(status ? `/doctor/cases?status=${status}` : '/doctor/cases', { scroll: false });
        }}>
          <option value="">All cases</option>
          {filterableStates.map((status) => <option value={status} key={status}>{caseStatus(status)}</option>)}
        </select>
      </label>
      <button className="secondary" type="button" onClick={assigned.reload}>Refresh cases</button>
    </div>
    <ResourceStatus resource={assigned} loading="Loading assigned cases…" />
    {cases?.length === 0 && <div className="empty-panel"><span className="icon-tile"><ClipboardText aria-hidden="true" /></span>
      <h2>{filter ? 'No cases match this status' : 'No cases assigned yet'}</h2>
      <p>{filter ? 'Choose All cases to see your full queue.' : 'Screenings shared with you for review appear here.'}</p>
    </div>}
    <ul className="record-list">
      {cases?.map((item) => <li key={item.id}>
        <Link className="record queue-row" href={doctorCasePath(item.id) + filterQuery}>
          <span className="icon-tile"><ClipboardText aria-hidden="true" /></span>
          <span><strong>Case {item.id.slice(0, 8).toUpperCase()}</strong><span>{formatDate(item.assigned_at)}</span></span>
          <CaseStatus value={item.review_requests?.status} />
          <ArrowRight aria-hidden="true" />
        </Link>
      </li>)}
    </ul>
  </section>;
}

export default function DoctorPortal({ api, section, route }) {
  if (section === 'earnings') return <DoctorEarnings api={api} />;
  return route.id
    ? <CaseDetail key={route.id} api={api} assignmentId={route.id} tab={route.tab} search={route.search} />
    : <AssignedCases api={api} search={route.search} />;
}
