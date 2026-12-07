'use client';

import { ArrowRight, Flask, FolderOpen, House, List, ShieldCheck, Stethoscope, X } from '@phosphor-icons/react';
import { useState } from 'react';
import Link from 'next/link';
import { SiteAccount } from './account';
import { useOralynSession } from './session';

export const brand = '/brand/';
export const roles = {
  account: { title: 'Your Oralyn workspace', icon: ShieldCheck, description: 'Sign in with your Oralyn app account. We’ll open the workspace linked to it.' },
  patient: { title: 'Patient portal', icon: FolderOpen, description: 'Start a screening or return to your private care records.' },
  doctor: { title: 'Doctor workspace', icon: Stethoscope, description: 'Sign in with your approved Doctor account or submit an application if you’re new.' },
  lab: { title: 'Lab workspace', icon: Flask, description: 'For staff assigned to a lab facility by an Oralyn administrator.' },
  admin: { title: 'Admin portal', icon: ShieldCheck, description: 'Manage professional access, lab facilities and staff assignments.' },
};

const accessGuides = {
  account: [
    ['Patients', 'Start a screening and receive doctor reviews, prescriptions and lab reports.'],
    ['Doctors', 'Apply for access to review patient cases and order tests.'],
    ['Lab staff', 'Use a facility-assigned account to manage tests and publish reports.'],
  ],
  patient: [
    ['Screen', 'Upload an oral photo and save the result.'],
    ['Ask for a review', 'Choose a verified doctor and share your screening.'],
    ['See your care documents', 'Open the same screening for prescriptions and lab reports.'],
  ],
  doctor: [
    ['Apply with your registration', 'Use an Oralyn account and submit your professional details.'],
    ['Wait for approval', 'Check your application status here.'],
    ['Open assigned cases', 'Share reviews, prescribe, or send test orders to a lab.'],
  ],
  lab: [
    ['Get facility access', 'An Oralyn administrator links your verified account to a facility.'],
    ['Process orders', 'Your queue shows tests ordered for that facility.'],
    ['Publish reports', 'The results appear on the patient’s case.'],
  ],
  admin: [
    ['Sign in to your account', 'Use the Oralyn account assigned the Admin role.'],
    ['Verify your authenticator', 'Enter the six-digit code to open the workspace.'],
  ],
};

export function Brand() {
  return <Link className="brand" href="/" aria-label="Oralyn home">
    <img src={`${brand}oralyn-icon.png`} alt="" width="42" height="42" />
    <span>Oralyn<span className="brand-period">.</span></span>
  </Link>;
}

function SiteHeader({ page, account }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return <header className="site-header">
    <div className="site-width header-inner">
      <Brand />
      <button className="icon-button mobile-menu" type="button" aria-label={open ? 'Close navigation' : 'Open navigation'}
        aria-expanded={open} aria-controls="site-nav" onClick={() => setOpen(!open)}>{open ? <X /> : <List />}</button>
      <nav className={open ? 'site-nav open' : 'site-nav'} id="site-nav" aria-label="Main navigation"
        onKeyDown={(event) => { if (event.key === 'Escape') close(); }}>
        <Link href="/" onClick={close} aria-current={page === 'home' ? 'page' : undefined}>Home</Link>
        <Link href="/how-it-works" onClick={close} aria-current={page === 'how-it-works' ? 'page' : undefined}>How it works</Link>
        <Link href="/care-teams" onClick={close} aria-current={page === 'care-teams' ? 'page' : undefined}>For care teams</Link>
      </nav>
      {account && <div className="header-account">{account}</div>}
    </div>
  </header>;
}

function SiteFooter() {
  return <footer className="site-footer">
    <div className="site-width footer-inner">
      <Brand />
      <nav aria-label="Footer navigation">
        <Link href="/how-it-works">How it works</Link><Link href="/care-teams">Care teams</Link>
        <Link href="/patient/screenings">Patient portal</Link><Link href="/workspace">Workspaces</Link>
      </nav>
    </div>
  </footer>;
}

export function Site({ page, account, children }) {
  const session = useOralynSession();
  const headerAccount = page === 'access' ? account : <SiteAccount status={session?.status} name={session?.name} />;
  return <div className={page === 'access' ? 'site access-site' : 'site'}>
    <a className="skip-link" href="#main">Skip to content</a>
    <SiteHeader page={page} account={headerAccount} />
    <main className="site-main" id="main" tabIndex={-1}>{children}</main>
    <SiteFooter />
  </div>;
}

export function AccessPage({ role, account, title, description, authForm = false, children }) {
  const config = roles[role];
  return <Site page="access" account={account}>
    <section className={authForm ? 'site-width access-grid auth-grid' : 'site-width access-grid'}>
      <div className="access-copy">
        <Link className="quiet-link" href="/"><House aria-hidden="true" /> Back to Oralyn</Link>
        <span className="icon-tile access-icon"><config.icon aria-hidden="true" /></span>
        <h1>{title ?? config.title}</h1>
        <p>{description ?? config.description}</p>
        <div className="access-actions">{children}</div>
      </div>
      <aside className="access-guide">
        <h2>{role === 'account' ? 'Find your workspace' : 'Getting started'}</h2>
        <ul>{accessGuides[role].map(([heading, detail]) => <li key={heading}><strong>{heading}</strong><p>{detail}</p></li>)}</ul>
        {role === 'account' && <Link className="quiet-link" href="/care-teams">Care team access <ArrowRight aria-hidden="true" /></Link>}
      </aside>
    </section>
  </Site>;
}
