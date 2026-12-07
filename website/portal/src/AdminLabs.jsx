import { useCallback, useRef, useState } from 'react';
import { ResourceStatus, useResource } from './resources';

const pageSize = 25;

function useLabPage(fetchPage) {
  const [offset, setOffset] = useState(0);
  const load = useCallback((signal) => fetchPage({ limit: pageSize, offset }, signal), [fetchPage, offset]);
  return { ...useResource(load), offset, setOffset };
}

function PageControls({ page }) {
  if (!page.offset && !page.data?.has_more) return null;
  return (
    <div className="actions" role="group" aria-label="Pagination">
      <button type="button" className="secondary" disabled={!page.offset}
        onClick={() => page.setOffset(page.offset - pageSize)}>Previous</button>
      <button type="button" className="secondary" disabled={!page.data?.has_more}
        onClick={() => page.setOffset(page.offset + pageSize)}>Next</button>
    </div>
  );
}

function CreateLab({ api, onCreated }) {
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const previous = useRef(null);

  async function submit(event) {
    event.preventDefault();
    const value = name.trim();
    if (!value || busy) return;
    if (previous.current?.name !== value) previous.current = { name: value, request_id: crypto.randomUUID() };
    setBusy(true);
    setError('');
    try {
      const { id } = await api.createAdminLab(previous.current);
      previous.current = null;
      setName('');
      onCreated({ id, name: value, active: true });
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="stack section-divider" onSubmit={submit}>
      <label className="review-field">New facility name
        <input type="text" value={name} maxLength={160} required disabled={busy}
          onChange={(event) => setName(event.target.value)} />
      </label>
      <button type="submit" className="primary" disabled={busy || !name.trim()}>Create facility</button>
      {error && <p className="notice" role="alert">{error}</p>}
    </form>
  );
}

function ChooseStaff({ api, facility, onSaved }) {
  const [email, setEmail] = useState('');
  const [candidate, setCandidate] = useState(null);
  const [displayName, setDisplayName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    if (busy || !email.trim() || (candidate && !displayName.trim())) return;
    setBusy(true);
    setError('');
    try {
      if (candidate) {
        await api.assignAdminLabStaff(facility.id, {
          reference: candidate.reference, email: candidate.verified_email, display_name: displayName.trim(),
        });
        setCandidate(null);
        setEmail('');
        setDisplayName('');
        onSaved('Lab staff access granted.');
      } else {
        const match = await api.findAdminLabStaff(email.trim());
        setCandidate(match);
        setDisplayName(match.display_name || '');
      }
    } catch (failure) {
      if (!candidate && failure.status === 404) {
        setError('Ask the account holder to sign in to Oralyn with this verified email, then try again.');
      } else if (failure.status === 409) {
        setCandidate(null);
        setError('Search again or choose a dedicated Lab account with a verified email.');
      } else {
        setError(failure.message);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="stack section-divider" onSubmit={submit}>
      <h3>Add Lab staff</h3>
      <label className="review-field">Verified Oralyn email
        <input type="email" value={email} maxLength={320} required disabled={busy}
          onChange={(event) => { setEmail(event.target.value); setCandidate(null); setError(''); }} />
      </label>
      {candidate && <>
        <p className="muted">{candidate.display_name && `${candidate.display_name} · `}{candidate.verified_email}</p>
        <label className="review-field">Name shown on lab reports
          <input type="text" value={displayName} maxLength={160} required disabled={busy}
            onChange={(event) => setDisplayName(event.target.value)} />
        </label>
      </>}
      <button type="submit" className="primary" disabled={busy || !email.trim() || (candidate && !displayName.trim())}>
        {candidate ? 'Grant facility access' : 'Find account'}
      </button>
      {error && <p className="notice" role="alert">{error}</p>}
    </form>
  );
}

function StaffRow({ api, facility, item, onSaved }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function remove(event) {
    event.preventDefault();
    if (!reason.trim() || busy) return;
    setBusy(true);
    setError('');
    try {
      await api.removeAdminLabStaff(facility.id, item.id, { reason: reason.trim() });
      onSaved('Facility access removed.');
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="stack section-divider">
      <div className="section-heading">
        <div>
          <strong>{item.display_name}</strong>
          {item.verified_email && <p className="muted document-reference">{item.verified_email}</p>}
        </div>
        <button className="secondary" type="button" aria-expanded={open} disabled={busy}
          onClick={() => setOpen(!open)}>Remove access</button>
      </div>
      {open && <form className="stack" onSubmit={remove}>
        <label className="review-field">Removal reason
          <input type="text" value={reason} maxLength={240} required disabled={busy}
            onChange={(event) => setReason(event.target.value)} />
        </label>
        <button className="secondary" type="submit" disabled={busy || !reason.trim()}>Confirm removal</button>
        {error && <p className="notice" role="alert">{error}</p>}
      </form>}
    </li>
  );
}

function FacilityStaff({ api, facility, message, onMessage }) {
  const fetchStaff = useCallback((params, signal) => api.adminLabStaff(facility.id, params, signal), [api, facility.id]);
  const staff = useLabPage(fetchStaff);

  function saved(text) {
    onMessage(text);
    staff.reload();
  }

  return (
    <section className="card stack">
      <div className="section-heading">
        <h2>{facility.name} staff</h2>
        <button className="secondary" type="button" onClick={staff.reload}>Refresh staff</button>
      </div>
      {message && <p className="success" role="status">{message}</p>}
      {facility.active && staff.offset === 0 && staff.data?.items.length === 0 &&
        <div className="notice" role="status"><strong>Staff needed</strong><p>Doctors can select this lab. Link a verified staff account before expecting reports.</p></div>}
      {facility.active && <ChooseStaff api={api} facility={facility} onSaved={saved} />}
      <ResourceStatus resource={staff} loading="Loading Lab staff…" />
      {staff.data?.items.length === 0 && <p className="muted">No staff have access on this page.</p>}
      <ul className="record-list">
        {staff.data?.items.map((item) => (
          <StaffRow key={item.id} api={api} facility={facility} item={item} onSaved={saved} />
        ))}
      </ul>
      <PageControls page={staff} />
    </section>
  );
}

export default function AdminLabs({ api }) {
  const facilities = useLabPage(api.adminLabs);
  const [facility, setFacility] = useState(null);
  const [message, setMessage] = useState('');

  function select(item, text = '') {
    setFacility(item);
    setMessage(text);
  }

  return (
    <div className="workspace-grid">
      <section className="card stack">
        <div className="section-heading">
          <h2>Lab facilities</h2>
          <button className="secondary" type="button" onClick={facilities.reload}>Refresh</button>
        </div>
      <p className="muted">Active facilities appear in Doctor lab orders. Add Lab Staff to process orders and publish reports.</p>
        <ResourceStatus resource={facilities} loading="Loading facilities…" />
        {facilities.data?.items.length === 0 && <div className="empty-panel">
          <h3>No lab facilities yet</h3><p>Create a facility so doctors can select it when ordering tests.</p>
        </div>}
        <ul className="record-list">
          {facilities.data?.items.map((item) => (
            <li key={item.id}>
              <button type="button" className="record" aria-pressed={facility?.id === item.id} onClick={() => select(item)}>
                <strong>{item.name}</strong>
                <span>{item.active ? 'Available for orders' : 'Inactive facility'}</span>
              </button>
            </li>
          ))}
        </ul>
        <PageControls page={facilities} />
        <CreateLab api={api} onCreated={(item) => {
          select(item, 'Lab facility created.');
          facilities.reload();
        }} />
      </section>
      {facility
        ? <FacilityStaff key={facility.id} api={api} facility={facility} message={message} onMessage={setMessage} />
        : facilities.data?.items.length > 0 && <div className="card empty-panel">
          <h2>Select a facility</h2><p>Open a lab to see its staff and manage access.</p>
        </div>}
    </div>
  );
}
