'use client';

import { SignOutButton, useClerk } from '@clerk/react';
import { ArrowRight, Gear, SignOut } from '@phosphor-icons/react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo } from 'react';
import { createApi, parseApiOrigin } from './api';
import AdminAuthenticator from './AdminAuthenticator';
import { AuthenticationPage, DoctorAccessStatus, DoctorApplication, SignInChoices } from './PortalAccess';
import { ResourceStatus, useResource } from './resources';
import { AccessPage, roles } from './site';
import { WorkspaceShell } from './workspace';
import { authDestination, readRoute, workspacePath } from './routes';
import { SiteAccount } from './account';
import { useOralynSession } from './session';

export function RouteLoading() {
  return <p className="route-loading" role="status">Opening Oralyn…</p>;
}

function Redirect({ href, legacyRole }) {
  const router = useRouter();
  useEffect(() => {
    const target = legacyRole ? readRoute(window.location).redirect : href;
    router.replace(target ?? href);
  }, [href, legacyRole, router]);
  return <RouteLoading />;
}

function Workspace({ route, api, apiOrigin, getToken, sessionId, name, accountControl, accountSettings, siteAccount }) {
  const role = route.role ?? 'account';
  const profile = useResource(api.me);
  if (!profile.data) {
    return <AccessPage role={role} account={siteAccount}>
      <ResourceStatus resource={profile} loading="Checking your account…" />
      {profile.error && accountControl}
    </AccessPage>;
  }
  const assigned = profile.data.application_role === 'lab_staff' ? 'lab' : profile.data.application_role;
  const verification = profile.data.doctor_profiles?.verification_state;
  if (role === 'account' && Object.hasOwn(roles, assigned) && assigned !== 'account') {
    return <Redirect href={workspacePath(assigned)} />;
  }
  if (role === 'doctor' && assigned === 'patient') {
    return <AccessPage role="doctor" account={siteAccount} title="Apply for Doctor access"
      description="Submit your professional details for an Oralyn administrator to verify.">
      {route.section === 'apply'
        ? <DoctorApplication api={api} onSaved={profile.reload} />
        : <Link className="primary" href="/doctor/apply">Start your application <ArrowRight aria-hidden="true" /></Link>}
      <Link className="quiet-link" href="/patient/screenings">Open my Patient portal</Link>
      {accountControl}
    </AccessPage>;
  }
  if (role === 'doctor' && assigned === 'doctor') {
    if (verification !== 'verified') return <AccessPage role="doctor" account={siteAccount}
      description="Follow the status of your Doctor application here.">
      <DoctorAccessStatus state={verification} reload={profile.reload} />
      {accountControl}
    </AccessPage>;
    if (route.section === 'apply') return <Redirect href="/doctor/cases" />;
  }
  if (assigned !== role) {
    return <AccessPage role={role} account={siteAccount}>
      <p className="notice" role="alert">{Object.hasOwn(roles, assigned) && assigned !== 'account'
        ? `This account has access to the ${roles[assigned].title}.`
        : 'No Oralyn workspace is assigned to this account.'}</p>
      <div className="actions">
        {assigned !== role && Object.hasOwn(roles, assigned) && assigned !== 'account' &&
          <Link className="primary" href={workspacePath(assigned)}>Open my workspace</Link>}
        <button className="secondary" type="button" onClick={profile.reload}>Refresh access</button>
        {accountControl}
      </div>
    </AccessPage>;
  }
  const shell = (workspaceApi) => <WorkspaceShell route={route} api={workspaceApi}
    name={name} accountControl={accountControl} accountSettings={accountSettings} />;
  if (role === 'admin' && profile.data.admin_authenticator_required) {
    return <AdminAuthenticator api={api} apiOrigin={apiOrigin} getToken={getToken} sessionId={sessionId}
      account={siteAccount} accountControl={accountControl}>
      {shell}
    </AdminAuthenticator>;
  }
  return shell(api);
}

function Portal({ route, href, apiOrigin, session, siteAccount }) {
  const role = route.role ?? 'account';
  const { status, name, getToken, sessionId } = session;
  const clerk = useClerk();
  const api = useMemo(() => createApi(apiOrigin, getToken), [apiOrigin, getToken]);
  if (status === 'loading') return <AccessPage role={role}><p className="muted" role="status">Checking your session…</p></AccessPage>;
  if (status !== 'signed-in') {
    return <AccessPage role={role} title={route.section === 'apply' ? 'Apply for Doctor access' : undefined}
      description={route.section === 'apply' ? 'Sign in or create an account to submit your professional details.' : undefined}>
      <SignInChoices role={role} next={href} />
    </AccessPage>;
  }

  const accountControl = <SignOutButton redirectUrl={route.section === 'apply'
    ? '/doctor/apply' : route.role ? workspacePath(route.role) : '/workspace'}>
    <button className="secondary account-control" type="button"><SignOut aria-hidden="true" /> Sign out</button>
  </SignOutButton>;
  const accountSettings = <button className="secondary account-settings" type="button" title="Account settings"
    aria-label="Account settings" onClick={() => clerk.openUserProfile()}>
    <Gear aria-hidden="true" />
  </button>;
  return <Workspace route={route} api={api} apiOrigin={apiOrigin} getToken={getToken} sessionId={sessionId}
    key={sessionId} name={name} accountControl={accountControl}
    accountSettings={accountSettings} siteAccount={siteAccount} />;
}

export function AuthRoute({ mode }) {
  const session = useOralynSession();
  const next = authDestination(useSearchParams());
  if (!session) return <SignInUnavailable role="account" />;
  if (session.status === 'signed-in') return <Redirect href={next} />;
  if (session.status === 'loading') {
    return <AccessPage role="account"><p className="muted" role="status">Checking your session…</p></AccessPage>;
  }
  return <AuthenticationPage mode={mode} next={next} />;
}

function SignInUnavailable({ role }) {
  return <AccessPage role={role}><p className="notice" role="status">Oralyn sign-in is not configured for this website.</p></AccessPage>;
}

export function WorkspaceRoute({ children }) {
  const session = useOralynSession();
  const pathname = usePathname();
  const query = useSearchParams().toString();
  const search = query ? `?${query}` : '';
  const route = readRoute({ pathname, search });
  if (route.page === 'missing') return children;
  const role = route.role ?? 'account';
  const account = <SiteAccount status={session?.status} name={session?.name} />;
  if (route.redirect) return <Redirect href={route.redirect} legacyRole={route.role} />;
  if (!session) return <SignInUnavailable role={role} />;
  let apiOrigin;
  try {
    apiOrigin = parseApiOrigin(session.apiOrigin);
  } catch {
    return <AccessPage role={role} account={session.status === 'signed-in' ? account : null}>
      <p className="notice" role="status">The Oralyn service is not configured for this website.</p>
    </AccessPage>;
  }
  return <Portal route={{ ...route, search }} href={pathname + search} apiOrigin={apiOrigin} session={session} siteAccount={account} />;
}
