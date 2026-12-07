import { SignIn, SignUp } from '@clerk/react';
import { ArrowRight, Clock, FolderOpen, Stethoscope } from '@phosphor-icons/react';
import { useState } from 'react';
import Link from 'next/link';
import { authPath, readRoute } from './routes';
import { AccessPage } from './site';

const signInLabels = {
  patient: 'Patient sign in',
  doctor: 'Doctor sign in',
  lab: 'Lab staff sign in',
  admin: 'Admin sign in',
};

const authAppearance = {
  elements: {
    rootBox: { width: 'min(100%, 27rem)' },
    cardBox: { width: '100%', maxWidth: '100%' },
  },
};

export function SignInChoices({ role, next }) {
  if (role === 'account') return <div className="stack">
    <Link className="primary" href={authPath('sign-in')}>Sign in <ArrowRight aria-hidden="true" /></Link>
    <div className="access-role-links">
      <Link href={authPath('sign-up', '/patient/screenings')}><FolderOpen aria-hidden="true" /> Create a patient account</Link>
      <Link href="/doctor/apply"><Stethoscope aria-hidden="true" /> Apply for a Doctor account</Link>
    </div>
  </div>;

  return <div className="stack">
    <Link className="primary" href={authPath('sign-in', next)}>
      {signInLabels[role]} <ArrowRight aria-hidden="true" />
    </Link>
    {role === 'patient' && <Link className="quiet-link" href={authPath('sign-up', next)}>Create a patient account</Link>}
    {role === 'doctor' && (next === '/doctor/apply'
      ? <Link className="quiet-link" href={authPath('sign-up', next)}>Create an account to apply</Link>
      : <Link className="quiet-link" href="/doctor/apply">Apply for Doctor access</Link>)}
  </div>;
}

export function AuthenticationPage({ mode, next, account }) {
  const signingUp = mode === 'sign-up';
  const target = readRoute(new URL(next, 'https://oralyn.example'));
  const role = target.role ?? 'account';
  const title = signingUp ? 'Create your Oralyn account' : signInLabels[role] ?? 'Sign in to Oralyn';
  const description = target.section === 'apply'
    ? 'After verifying your email, you’ll complete your Doctor application.'
    : 'Use the same email or Google account you use in the Oralyn app.';
  return <AccessPage role={role} account={account} title={title} description={description} authForm>
    <div className="clerk-entry">
      {signingUp
        ? <SignUp appearance={authAppearance} routing="hash" forceRedirectUrl={next}
            signInUrl={authPath('sign-in', next)} signInForceRedirectUrl={next} />
        : <SignIn appearance={authAppearance} routing="hash" forceRedirectUrl={next}
            signUpUrl={authPath('sign-up', next)} signUpForceRedirectUrl={next} />}
    </div>
  </AccessPage>;
}

const doctorFields = [
  ['display_name', 'Full name', 120, 'Jane Ahmed'],
  ['specialization', 'Specialty', 120, 'Dentistry'],
  ['qualification', 'Professional qualification', 160, 'BDS'],
  ['registration_reference', 'Registration number', 120, 'Your professional registration number'],
  ['workplace', 'Clinic or hospital', 160, 'Your workplace'],
];

export function DoctorApplication({ api, onSaved }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      await api.applyAsDoctor(Object.fromEntries(doctorFields.map(([id]) => [id, data.get(id).trim()])));
      onSaved();
    } catch (failure) {
      if (failure.status === 409) {
        onSaved();
      } else {
        setError(failure.message);
      }
    } finally {
      setBusy(false);
    }
  }

  return <form className="stack doctor-application" onSubmit={submit}>
    <p className="muted">An Oralyn account has one workspace role. Use a separate account for Doctor access if you also use the Patient portal.</p>
    {doctorFields.map(([id, label, maxLength, placeholder]) => <label className="review-field" key={id}>
      {label}<input name={id} type="text" minLength={id === 'registration_reference' ? 3 : 2} maxLength={maxLength}
        placeholder={placeholder} disabled={busy} required />
    </label>)}
    {error && <p className="notice" role="alert">{error}</p>}
    <button className="primary" type="submit" disabled={busy}>
      {busy ? 'Sending application…' : 'Submit application'} <ArrowRight aria-hidden="true" />
    </button>
  </form>;
}

const reviewStates = {
  pending: ['Application under review', 'An Oralyn administrator will review your registration before your workspace opens.'],
  rejected: ['Application declined', 'Contact the Oralyn administrator to follow up on your application.'],
  suspended: ['Doctor access suspended', 'Contact the Oralyn administrator to review your access.'],
};

export function DoctorAccessStatus({ state, reload }) {
  const [title, description] = reviewStates[state] ?? [
    'Doctor access needs review', 'Ask the Oralyn administrator to confirm your Doctor profile.',
  ];
  return <div className="stack">
    <div className="access-status" role="status">
      <Clock aria-hidden="true" /><div><strong>{title}</strong><p>{description}</p></div>
    </div>
    <button className="secondary" type="button" onClick={reload}>Refresh status</button>
  </div>;
}
