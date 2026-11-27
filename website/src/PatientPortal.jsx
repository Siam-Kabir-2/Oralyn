import { useState } from 'react';
import CaseDocuments from './CaseDocuments';
import { CaseMessages } from './CaseMessages';
import SandboxCheckout, { CheckoutReturn } from './SandboxCheckout';
import ScreeningDetails from './ScreeningDetails';
import { caseStatus, formatDate, ResourceStatus, reviewFields, useResource } from './resources';

function ScreeningUpload({ api, onSaved }) {
  const [photo, setPhoto] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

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
    <form className="card stack" onSubmit={submit}>
      <h2>New screening</h2>
      <label htmlFor="screening-photo">Choose an oral image</label>
      <input id="screening-photo" type="file" accept="image/jpeg,image/png,image/webp,image/bmp"
        disabled={saving} required
        onChange={(event) => {
          const file = event.target.files[0];
          setError('');
          setPhoto(file ? { file, key: crypto.randomUUID() } : null);
        }} />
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
    <section className="stack section-divider">
      <h3>Request a doctor review</h3>
      <ResourceStatus resource={doctors} loading="Loading verified doctors…" />
      {selectableDoctors?.length === 0 && <p className="muted">No verified doctors are available for selection.</p>}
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

export default function PatientPortal({ api }) {
  const screenings = useResource(api.screenings);
  const requests = useResource(api.reviewRequests);
  const feedback = useResource(api.feedback);
  const [selectedId, setSelectedId] = useState(null);
  const checkoutId = new URLSearchParams(window.location.search).get('checkout');
  const selected = screenings.data?.find((screening) => screening.id === selectedId);
  const reviewRequest = requests.data?.find((request) => request.screening_id === selectedId);

  return (
    <div className="workspace-grid">
      <div className="stack">
        {checkoutId && <CheckoutReturn api={api} paymentId={checkoutId} />}
        <ScreeningUpload api={api} onSaved={(id) => {
          setSelectedId(id);
          screenings.reload();
        }} />
        <section className="card stack">
          <div className="section-heading">
            <h2>Screening history</h2>
            <button className="secondary" type="button" onClick={screenings.reload}>Refresh</button>
          </div>
          <ResourceStatus resource={screenings} loading="Loading screening history…" />
          {screenings.data?.length === 0 && <p className="muted">Your saved screenings will appear here.</p>}
          <ul className="record-list">
            {screenings.data?.map((screening) => (
              <li key={screening.id}>
                <button className="record" type="button" aria-pressed={selectedId === screening.id}
                  onClick={() => {
                    if (selectedId !== screening.id) requests.reload();
                    setSelectedId(screening.id);
                  }}>
                  <strong>{screening.screening_status || 'Screening result'}</strong>
                  <span>{formatDate(screening.created_at)}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
      <div className="stack">
        {selected && (
          <section className="card stack" key={selected.id}>
            <ScreeningDetails api={api} screening={selected} />
            <ResourceStatus resource={requests} loading="Checking review status…" />
            {reviewRequest && (
              <section className="stack section-divider">
                <div className="section-heading">
                  <h3>Doctor review</h3>
                  <button className="secondary" type="button" onClick={requests.reload}>Refresh status</button>
                </div>
                <p>{caseStatus(reviewRequest.status)}</p>
                {reviewRequest.preferred_doctor_name && <p className="muted">{reviewRequest.preferred_doctor_name}</p>}
              </section>
            )}
            {requests.data && (!reviewRequest || reviewRequest.status === 'pending_assignment') && (
              <ReviewRequest key={reviewRequest?.preferred_doctor_directory_id || selected.id}
                api={api} screeningId={selected.id} preferredDoctor={reviewRequest?.preferred_doctor_directory_id}
                onRequested={requests.reload} />
            )}
            <CaseDocuments api={api} screeningId={selected.id} />
            <CaseMessages api={api} screeningId={selected.id} />
          </section>
        )}
        <section className="card stack">
          <div className="section-heading">
            <h2>Doctor feedback</h2>
            <button className="secondary" type="button" onClick={feedback.reload}>Refresh</button>
          </div>
          <ResourceStatus resource={feedback} loading="Loading doctor feedback…" />
          {feedback.data?.length === 0 && <p className="muted">Submitted reviews will appear here.</p>}
          {feedback.data?.map((review) => (
            <article className="stack section-divider" key={review.review_id}>
              <div>
                <h3>{review.doctor_name || 'Doctor review'}</h3>
                <p className="muted">{[review.specialization, formatDate(review.submitted_at)].filter(Boolean).join(' · ')}</p>
              </div>
              {screenings.data?.some((screening) => screening.id === review.screening_id) && (
                <button className="secondary" type="button" onClick={() => {
                  setSelectedId(review.screening_id);
                  requests.reload();
                }}>View reviewed screening</button>
              )}
              <dl className="review-notes">
                {reviewFields.map(([key, label]) => (
                  <div key={key}><dt>{label}</dt><dd>{review[key]}</dd></div>
                ))}
              </dl>
            </article>
          ))}
        </section>
      </div>
    </div>
  );
}
