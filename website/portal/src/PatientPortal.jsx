import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, FileText, ImageSquare, Scan, Stethoscope } from '@phosphor-icons/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { patientScreeningPath } from './routes';
import CaseDocuments from './CaseDocuments';
import { CaseMessages } from './CaseMessages';
import SandboxCheckout, { CheckoutReturn } from './SandboxCheckout';
import ScreeningDetails from './ScreeningDetails';
import { CaseStatus, formatDate, ResourceStatus, reviewFields, useResource } from './resources';

function ScreeningUpload({ api, onSaved }) {
  const [photo, setPhoto] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState(null);
  useEffect(() => {
    if (!photo) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(photo.file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  async function submit(event) {
    event.preventDefault();
    if (!photo || saving) return;
    const form = event.currentTarget;
    setSaving(true);
    setError('');
    try {
      const screening = await api.saveScreening(photo.file, photo.key);
      setPhoto(null);
      form.reset();
      onSaved(screening.id);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="card stack" aria-label="Upload oral photo" onSubmit={submit}>
      <label className="upload-field" htmlFor="screening-photo">
        <span className="icon-tile"><ImageSquare aria-hidden="true" /></span>
        <span><strong>Choose an oral photo</strong><small>JPEG, PNG, WebP or BMP · up to 10 MB</small></span>
      </label>
      <input className="upload-input" id="screening-photo" type="file" accept="image/jpeg,image/png,image/webp,image/bmp"
        disabled={saving} required
        onChange={(event) => {
          const file = event.target.files[0];
          setError('');
          setPhoto(null);
          if (!file) return;
          if (file.size > 10 * 1024 * 1024) {
            event.target.value = '';
            setError('Choose an image no larger than 10 MB.');
            return;
          }
          setPhoto({ file, key: crypto.randomUUID() });
        }} />
      {preview && <img className="upload-preview" src={preview} alt="Selected oral photo" />}
      <p className="muted">The photo and result will be saved to your private history.</p>
      <button className="primary" type="submit" disabled={!photo || saving}>
        {saving ? 'Saving screening…' : 'Analyze and save'}
      </button>
      {error && <p className="notice" role="alert">{error}</p>}
    </form>
  );
}

function ReviewRequest({ api, screeningId, preferredDoctor, onRequested }) {
  const doctors = useResource(api.doctors);
  const [directoryId, setDirectoryId] = useState(preferredDoctor || '');
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [quote, setQuote] = useState(null);
  const selectableDoctors = doctors.data?.filter((doctor) => doctor.directory_id);
  const paymentTarget = { kind: 'consultation', target_id: screeningId,
    doctor_directory_id: directoryId, consent_to_share: consent };

  async function submit(event) {
    event.preventDefault();
    if (!directoryId || !consent || submitting) return;
    setSubmitting(true);
    setError('');
    try {
      await api.requestReview(screeningId, directoryId);
      onRequested();
    } catch (failure) {
      if (failure.status === 402) {
        try {
          setQuote(await api.checkoutQuote(paymentTarget));
        } catch (quoteError) {
          setError(quoteError.message);
        }
      } else {
        setError(failure.message);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="stack section-divider" aria-label="Request a doctor review">
      <ResourceStatus resource={doctors} loading="Loading verified doctors…" />
      {selectableDoctors?.length === 0 && <p className="muted">No verified doctors are available yet. You can return to this screening when a doctor is listed.</p>}
      {selectableDoctors?.length > 0 && (
        <form className="stack" onSubmit={submit}>
          <label htmlFor="doctor-choice">Verified doctor</label>
          <select id="doctor-choice" value={directoryId} required disabled={submitting || Boolean(preferredDoctor)}
            onChange={(event) => { setDirectoryId(event.target.value); setQuote(null); }}>
            <option value="">Select a doctor</option>
            {selectableDoctors.map((doctor) => (
              <option key={doctor.directory_id} value={doctor.directory_id}>
                {[doctor.display_name, doctor.specialization].filter(Boolean).join(' · ')}
              </option>
            ))}
          </select>
          <label className="checkbox-label">
            <input type="checkbox" checked={consent} required disabled={submitting}
              onChange={(event) => { setConsent(event.target.checked); setQuote(null); }} />
            Share this screening and its images with the selected doctor for review.
          </label>
          <button className="primary" type="submit" disabled={!directoryId || !consent || submitting}>
            {submitting ? 'Requesting review…' : 'Request review'}
          </button>
          {quote && consent && <SandboxCheckout api={api} target={paymentTarget} amountMinor={quote.amount_minor} />}
        </form>
      )}
      {error && <p className="notice" role="alert">{error}</p>}
    </section>
  );
}

function ScreeningHistory({ api, checkoutId }) {
  const screenings = useResource(api.screenings);
  return <div className="stack">
    {checkoutId && <CheckoutReturn api={api} paymentId={checkoutId} />}
    <section className="card stack">
      <div className="section-heading">
        <h2>Saved screenings</h2>
        <button className="secondary" type="button" onClick={screenings.reload}>Refresh history</button>
      </div>
      <ResourceStatus resource={screenings} loading="Loading screening history…" />
      {screenings.data?.length === 0 && <div className="empty-panel">
        <span className="icon-tile"><Scan aria-hidden="true" /></span>
        <h3>No screenings saved yet</h3>
        <p>Screenings saved from the Oralyn app or this website appear here.</p>
      </div>}
      <ul className="record-list">
        {screenings.data?.map((screening) => <li key={screening.id}>
          <Link className="record queue-row" href={patientScreeningPath(screening.id)}>
            <span className="icon-tile"><Scan aria-hidden="true" /></span>
            <span><strong>{screening.screening_status || 'Screening result'}</strong><span>{formatDate(screening.created_at)}</span></span>
            <ArrowRight aria-hidden="true" />
          </Link>
        </li>)}
      </ul>
    </section>
  </div>;
}

function PatientScreening({ api, screeningId }) {
  const screenings = useResource(api.screenings);
  const requests = useResource(api.reviewRequests);
  const selected = screenings.data?.find((screening) => screening.id === screeningId);
  const reviewRequest = requests.data?.find((request) => request.screening_id === screeningId);

  return <div className="stack case-page">
    <Link className="quiet-link" href="/patient/screenings"><ArrowLeft aria-hidden="true" /> My screenings</Link>
    <h1>Screening details</h1>
    <ResourceStatus resource={screenings} loading="Loading screening…" />
    {screenings.data && !selected && <p className="notice" role="alert">This screening is unavailable for your account.</p>}
    {selected && <div className="case-overview">
      <div className="stack">
        <section className="card"><ScreeningDetails api={api} screening={selected} /></section>
        <section className="card"><CaseDocuments api={api} screeningId={selected.id} canPay /></section>
      </div>
      <div className="stack">
        <section className="card stack">
          <div className="section-heading">
            <div className="heading-with-icon"><span className="icon-tile"><Stethoscope aria-hidden="true" /></span><h2>Doctor review</h2></div>
            {reviewRequest && <button className="secondary" type="button" onClick={requests.reload}>Refresh</button>}
          </div>
          <ResourceStatus resource={requests} loading="Checking review status…" />
          {reviewRequest && <div className="care-status">
            <CaseStatus value={reviewRequest.status} />
            {reviewRequest.preferred_doctor_name && <strong>{reviewRequest.preferred_doctor_name}</strong>}
            {reviewRequest.status === 'reviewed' &&
              <Link className="quiet-link" href="/patient/feedback">View feedback <ArrowRight aria-hidden="true" /></Link>}
          </div>}
          {requests.data && (!reviewRequest || reviewRequest.status === 'pending_assignment') &&
            <ReviewRequest key={reviewRequest?.preferred_doctor_directory_id || selected.id}
              api={api} screeningId={selected.id} preferredDoctor={reviewRequest?.preferred_doctor_directory_id}
              onRequested={requests.reload} />}
        </section>
        <section className="card"><CaseMessages api={api} screeningId={selected.id} /></section>
      </div>
    </div>}
  </div>;
}

function PatientFeedback({ api }) {
  const feedback = useResource(api.feedback);
  return <section className="card stack">
    <div className="section-heading">
      <h2>Submitted reviews</h2>
      <button className="secondary" type="button" onClick={feedback.reload}>Refresh feedback</button>
    </div>
    <ResourceStatus resource={feedback} loading="Loading doctor feedback…" />
    {feedback.data?.length === 0 && <div className="empty-panel">
      <span className="icon-tile"><FileText aria-hidden="true" /></span>
      <h3>No doctor feedback yet</h3><p>Reviews appear here after your doctor submits them.</p>
    </div>}
    {feedback.data?.map((review) => <article className="stack section-divider" key={review.review_id}>
      <div className="section-heading">
        <div><h3>{review.doctor_name || 'Doctor review'}</h3>
          <p className="muted">{[review.specialization, formatDate(review.submitted_at)].filter(Boolean).join(' · ')}</p></div>
        <Link className="secondary" href={patientScreeningPath(review.screening_id)}>View screening <ArrowRight aria-hidden="true" /></Link>
      </div>
      <dl className="review-notes">
        {reviewFields.map(([key, label]) => <div key={key}><dt>{label}</dt><dd>{review[key]}</dd></div>)}
      </dl>
    </article>)}
  </section>;
}

export default function PatientPortal({ api, section, route }) {
  const router = useRouter();
  if (section === 'feedback') return <PatientFeedback api={api} />;
  if (section === 'new-screening') return <div className="narrow-page">
    <ScreeningUpload api={api} onSaved={(id) => router.push(patientScreeningPath(id))} />
  </div>;
  if (route.id) return <PatientScreening key={route.id} api={api} screeningId={route.id} />;
  return <ScreeningHistory api={api} checkoutId={new URLSearchParams(route.search).get('checkout')} />;
}
