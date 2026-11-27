import { ClerkProvider, SignInButton, SignOutButton, useAuth } from '@clerk/react';
import { useMemo } from 'react';
import { createRoot } from 'react-dom/client';
import { createApi, parseApiOrigin } from './api';
import AdminPortal from './AdminPortal';
import DoctorPortal from './DoctorPortal';
import LabPortal from './LabPortal';
import PatientPortal from './PatientPortal';
import { ResourceStatus, useResource } from './resources';
import './styles.css';

const portalTitles = { patient: 'Patient portal', doctor: 'Doctor workspace', admin: 'Admin portal', lab: 'Lab workspace' };
const signInMessages = {
  patient: 'Use your Oralyn app account to view or save screenings.',
  doctor: 'Use your verified Oralyn doctor account to review assigned cases.',
  admin: 'Sign in with an authorized Oralyn admin account.',
  lab: 'Sign in with your Oralyn lab staff account to work on your facility’s orders.',
};

function Workspace({ role, api }) {
  const profile = useResource(api.me);
  if (!profile.data) {
    return <section className="card"><ResourceStatus resource={profile} loading="Checking your account…" /></section>;
  }
  if (profile.data.application_role !== (role === 'lab' ? 'lab_staff' : role)
    || (role === 'doctor' && profile.data.doctor_profiles?.verification_state !== 'verified')) {
    return (
      <section className="card stack">
        <h2>Account access required</h2>
        <p>{signInMessages[role]}</p>
        <button className="secondary" type="button" onClick={profile.reload}>Refresh access</button>
      </section>
    );
  }
  const View = { patient: PatientPortal, doctor: DoctorPortal, admin: AdminPortal, lab: LabPortal }[role];
  return <View api={api} />;
}

function Portal({ role, apiOrigin }) {
  const { isLoaded, isSignedIn, getToken, sessionId } = useAuth();
  const api = useMemo(() => createApi(apiOrigin, getToken), [apiOrigin, getToken]);
  return (
    <>
      <header className="site-header">
        <div className="frame header-inner">
          <a className="brand" href="/">Oralyn</a>
          {isSignedIn && (
            <SignOutButton redirectUrl={`/${role}`}>
              <button className="secondary" type="button">Sign out</button>
            </SignOutButton>
          )}
        </div>
      </header>
      <main className="frame page">
        <h1>{portalTitles[role]}</h1>
        {!isLoaded && <p role="status" className="muted">Loading sign-in…</p>}
        {isLoaded && !isSignedIn && (
          <section className="card stack sign-in">
            <p>{signInMessages[role]}</p>
            <SignInButton mode="modal">
              <button className="primary" type="button">Sign in</button>
            </SignInButton>
          </section>
        )}
        {isLoaded && isSignedIn && <Workspace key={sessionId} role={role} api={api} />}
      </main>
    </>
  );
}

function Home() {
  return (
    <main className="frame page home">
      <h1>Oralyn</h1>
      <nav className="portal-links" aria-label="Oralyn portals">
        <a className="card stack" href="/patient">
          <strong>Patient portal</strong>
          <span>Save screenings, request a doctor review, and read your feedback.</span>
        </a>
        <a className="card stack" href="/doctor">
          <strong>Doctor workspace</strong>
          <span>Open assigned screenings, save drafts, and submit reviews.</span>
        </a>
        <a className="card stack" href="/admin">
          <strong>Admin portal</strong>
          <span>Review doctor applications and manage patient restrictions and fees.</span>
        </a>
        <a className="card stack" href="/lab">
          <strong>Lab workspace</strong>
          <span>Process assigned lab orders and publish reports.</span>
        </a>
      </nav>
    </main>
  );
}

function App() {
  const role = window.location.pathname.split('/').filter(Boolean).join('/');
  if (!Object.hasOwn(portalTitles, role)) return <Home />;

  const publishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY?.trim();
  let apiOrigin;
  try {
    apiOrigin = parseApiOrigin(import.meta.env.VITE_ORALYN_API_ORIGIN || 'http://127.0.0.1:8000');
  } catch {
    return <main className="frame page"><p role="alert">Configure a valid Oralyn API origin.</p></main>;
  }
  if (!publishableKey) {
    return <main className="frame page"><p role="alert">Configure the Oralyn Clerk publishable key.</p></main>;
  }

  return (
    <ClerkProvider publishableKey={publishableKey}>
      <Portal role={role} apiOrigin={apiOrigin} />
    </ClerkProvider>
  );
}

createRoot(document.getElementById('root')).render(<App />);
