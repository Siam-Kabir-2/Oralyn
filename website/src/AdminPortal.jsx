import { useCallback, useState } from 'react';
import { formatDate, ResourceStatus, useResource } from './resources';
import { AdminSandboxFinance } from './SandboxFinance';
import AdminLabs from './AdminLabs';

const pageSize = 25;
const verificationActions = {
  pending: [
    { label: 'Approve application', value: 'verified' },
    { label: 'Reject application', value: 'rejected', reasonRequired: true },
  ],
  verified: [{ label: 'Suspend access', value: 'suspended', reasonRequired: true }],
  suspended: [{ label: 'Reinstate access', value: 'verified' }],
};
const eventLabels = {
  doctor_approved: 'Doctor approved',
  doctor_rejected: 'Doctor rejected',
  doctor_suspended: 'Doctor suspended',
  doctor_reinstated: 'Doctor reinstated',
  doctor_fee_updated: 'Consultation fee updated',
  patient_banned: 'Patient restricted',
  patient_unbanned: 'Patient restriction lifted',
  lab_facility_created: 'Lab facility created',
  lab_staff_assigned: 'Lab staff assigned',
  lab_staff_removed: 'Lab staff removed',
};
const money = new Intl.NumberFormat(undefined, { style: 'currency', currency: 'BDT' });

function useAdminPage(read) {
  const [offset, setOffset] = useState(0);
  const [filter, setFilter] = useState('');
  const load = useCallback((signal) => read({ limit: pageSize, offset, filter }, signal), [read, offset, filter]);
  const result = useResource(load);
  return {
    ...result,
    offset,
    filter,
    setFilter(value) {
      setFilter(value);
      setOffset(0);
    },
    previous: () => setOffset((value) => Math.max(0, value - pageSize)),
    next: () => setOffset((value) => value + pageSize),
  };
}

function Pagination({ page }) {
  if (!page.offset && !page.data?.has_more) return null;
  return (
    <div className="actions" aria-label="Pagination" role="group">
      <button type="button" className="secondary" disabled={!page.offset} onClick={page.previous}>Previous</button>
      <button type="button" className="secondary" disabled={!page.data?.has_more} onClick={page.next}>Next</button>
    </div>
  );
}

function ChangeForm({ heading, actions, onSave, onSuccess }) {
  const [choice, setChoice] = useState(actions.length === 1 ? actions[0].value : '');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const action = actions.find((item) => item.value === choice);

  async function submit(event) {
    event.preventDefault();
    if (saving || !action || (action.reasonRequired && !reason.trim())) return;
    setSaving(true);
    setError('');
    try {
      await onSave(action.value, action.reasonRequired ? reason.trim() : null);
      onSuccess();
    } catch (failure) {
      setError(failure.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="stack section-divider" onSubmit={submit}>
      <h3>{heading}</h3>
      {actions.length > 1 && (
        <label className="review-field">Decision
          <select value={choice} onChange={(event) => { setChoice(event.target.value); setReason(''); }} disabled={saving}>
            <option value="">Choose a decision</option>
            {actions.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>
        </label>
      )}
      {action?.reasonRequired && (
        <label className="review-field">Administrative reason
          <textarea rows={3} value={reason} maxLength={240} required disabled={saving}
            onChange={(event) => setReason(event.target.value)} />
        </label>
      )}
      <button className="primary" type="submit" disabled={saving || !action || (action.reasonRequired && !reason.trim())}>
        {saving ? 'Saving…' : action?.label || 'Save decision'}
      </button>
      {error && <p className="notice" role="alert">{error}</p>}
    </form>
  );
}

function FeeForm({ doctor, api, onSuccess }) {
  const [amount, setAmount] = useState(doctor.consultation_fee_minor === null
    ? '' : (doctor.consultation_fee_minor / 100).toFixed(2));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    if (saving) return;
    setError('');
    const value = amount.trim();
    if (value && !/^\d+(\.\d{1,2})?$/.test(value)) {
      setError('Enter a non-negative amount with up to two decimal places.');
      return;
    }
    const [taka, fraction = ''] = value.split('.');
    const minor = value ? Number(taka) * 100 + Number(fraction.padEnd(2, '0')) : null;
    if (minor !== null && minor > 2_147_483_647) {
      setError('Enter an amount up to BDT 21,474,836.47.');
      return;
    }
    setSaving(true);
    try {
      await api.adminFee(doctor.directory_id, {
        expected_updated_at: doctor.updated_at, amount_minor: minor,
      });
      onSuccess();
    } catch (failure) {
      setError(failure.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="stack section-divider" onSubmit={submit}>
      <h3>Consultation fee</h3>
      <label className="review-field">Amount in BDT
        <input type="text" inputMode="decimal" value={amount} maxLength={14} disabled={saving}
          onChange={(event) => setAmount(event.target.value)} />
      </label>
      <p className="muted">Leave blank to clear the fee.</p>
      <button className="secondary" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save fee'}</button>
      {error && <p className="notice" role="alert">{error}</p>}
    </form>
  );
}

function AdminDirectory({ title, page, filterLabel, filters, selected, onSelect, items }) {
  return (
    <section className="card stack">
      <div className="section-heading">
        <h2>{title}</h2>
        <button type="button" className="secondary" onClick={page.reload}>Refresh</button>
      </div>
      <label className="review-field">{filterLabel}
        <select value={page.filter} onChange={(event) => page.setFilter(event.target.value)}>
          {filters.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <ResourceStatus resource={page} loading="Loading records…" />
      {page.data?.items.length === 0 && <p className="muted">No records match this filter.</p>}
      <ul className="record-list">
        {items.map(({ id, title: name, summary }) => (
          <li key={id}>
            <button className="record" type="button" aria-pressed={selected === id} onClick={() => onSelect(id)}>
              <strong>{name}</strong><span>{summary}</span>
            </button>
          </li>
        ))}
      </ul>
      <Pagination page={page} />
    </section>
  );
}

function Doctors({ api }) {
  const read = useCallback(({ filter, ...params }, signal) => api.adminDoctors(
    filter ? { ...params, state: filter } : params, signal,
  ), [api]);
  const page = useAdminPage(read);
  const [selected, setSelected] = useState(null);
  const [notice, setNotice] = useState('');
  const records = page.data?.items ?? [];
  const doctor = records.find((item) => item.directory_id === selected);
  const actions = verificationActions[doctor?.verification_state] || [];

  function saved(message) {
    setNotice(message);
    page.reload();
  }

  return (
    <div className="workspace-grid">
      <AdminDirectory title="Doctors" page={page} filterLabel="Verification status"
        filters={ [['', 'All'], ['pending', 'Pending'], ['verified', 'Verified'],
          ['rejected', 'Rejected'], ['suspended', 'Suspended']] }
        selected={selected} onSelect={(id) => { setSelected(id); setNotice(''); }}
        items={records.map((item) => ({
          id: item.directory_id, title: item.display_name,
          summary: `${item.specialization} · ${item.verification_state}`,
        }))} />
      <div className="stack">
        {notice && <p className="success" role="status">{notice}</p>}
        {doctor && (
          <section className="card stack" key={`${doctor.directory_id}:${doctor.updated_at}`}>
            <h2>{doctor.display_name}</h2>
            <dl className="screening-facts">
              <div><dt>Verification</dt><dd>{doctor.verification_state}</dd></div>
              <div><dt>Specialization</dt><dd>{doctor.specialization}</dd></div>
              <div><dt>Qualification</dt><dd>{doctor.qualification}</dd></div>
              <div><dt>Registration</dt><dd>{doctor.registration_reference}</dd></div>
              <div><dt>Workplace</dt><dd>{doctor.workplace || 'Unavailable'}</dd></div>
            </dl>
            {actions.length > 0 && <ChangeForm heading="Verification decision" actions={actions}
              onSave={(state, reason) => api.adminVerification(doctor.directory_id, {
                state, reason, expected_updated_at: doctor.updated_at,
              })}
              onSuccess={() => saved('Verification updated.')} />}
            <FeeForm doctor={doctor} api={api} onSuccess={() => saved('Consultation fee saved.')} />
          </section>
        )}
      </div>
    </div>
  );
}

function Patients({ api }) {
  const read = useCallback(({ filter, ...params }, signal) => api.adminPatients(
    filter ? { ...params, banned: filter } : params, signal,
  ), [api]);
  const page = useAdminPage(read);
  const [selected, setSelected] = useState(null);
  const [notice, setNotice] = useState('');
  const records = page.data?.items ?? [];
  const patient = records.find((item) => item.admin_reference === selected);
  const displayName = (item) => item.patient_profiles?.display_name || 'Patient';

  return (
    <div className="workspace-grid">
      <AdminDirectory title="Patients" page={page} filterLabel="Screening access"
        filters={ [['', 'All'], ['false', 'Active'], ['true', 'Restricted']] }
        selected={selected} onSelect={(id) => { setSelected(id); setNotice(''); }}
        items={records.map((item) => ({
          id: item.admin_reference, title: displayName(item),
          summary: item.patient_profiles?.verified_email || `Account created ${formatDate(item.created_at)}`,
        }))} />
      <div className="stack">
        {notice && <p className="success" role="status">{notice}</p>}
        {patient && (
          <section className="card stack" key={`${patient.admin_reference}:${patient.updated_at}`}>
            <h2>{displayName(patient)}</h2>
            <p className="muted">{patient.patient_profiles?.verified_email || patient.admin_reference}</p>
            <p>{patient.is_banned ? 'Screening access restricted' : 'Screening access active'}</p>
            <ChangeForm heading="Patient access" actions={patient.is_banned
              ? [{ value: false, label: 'Lift restriction' }]
              : [{ value: true, label: 'Restrict screening and review requests', reasonRequired: true }]}
            onSave={(banned, reason) => api.adminRestriction(patient.admin_reference, {
              banned, reason, expected_updated_at: patient.updated_at,
            })}
            onSuccess={() => {
              setNotice('Patient access updated.');
              page.reload();
            }} />
          </section>
        )}
      </div>
    </div>
  );
}

function Activity({ api }) {
  const read = useCallback(({ limit, offset }, signal) => api.adminActivity({ limit, offset }, signal), [api]);
  const page = useAdminPage(read);
  return (
    <section className="card stack">
      <div className="section-heading">
        <h2>Admin activity</h2>
        <button className="secondary" type="button" onClick={page.reload}>Refresh</button>
      </div>
      <ResourceStatus resource={page} loading="Loading admin activity…" />
      {page.data?.items.length === 0 && <p className="muted">Admin changes will appear here.</p>}
      {page.data?.items.map((event) => (
        <article className="stack section-divider" key={event.id}>
          <div className="section-heading">
            <h3>{eventLabels[event.event_kind] || event.event_kind}</h3>
            <p className="muted">{formatDate(event.created_at)}</p>
          </div>
          <dl className="screening-facts">
            <div><dt>Operator reference</dt><dd>{event.actor_reference}</dd></div>
            <div><dt>Record reference</dt><dd>{event.target_reference}</dd></div>
            {event.reason && <div><dt>Reason</dt><dd>{event.reason}</dd></div>}
            {event.event_kind === 'doctor_fee_updated' && (
              <div><dt>Consultation fee</dt><dd>{event.consultation_fee_minor === null
                ? 'Cleared' : money.format(event.consultation_fee_minor / 100)}</dd></div>
            )}
          </dl>
        </article>
      ))}
      <Pagination page={page} />
    </section>
  );
}

export default function AdminPortal({ api }) {
  const [section, setSection] = useState('Doctors');
  const views = { Doctors, Patients, Labs: AdminLabs, Activity, Finance: AdminSandboxFinance };
  const View = views[section];
  return (
    <div className="stack">
      <nav className="actions" aria-label="Admin sections">
        {Object.keys(views).map((name) => (
          <button className={section === name ? 'primary' : 'secondary'} aria-pressed={section === name}
            key={name} type="button" onClick={() => setSection(name)}>{name}</button>
        ))}
      </nav>
      <View api={api} />
    </div>
  );
}
