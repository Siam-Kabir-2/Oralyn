import { ArrowUpRight, UserCircle } from '@phosphor-icons/react';
import Link from 'next/link';

export function AccountIdentity({ name }) {
  return <span className="account-identity">
    <span className="account-avatar" aria-hidden="true">{name ? Array.from(name)[0].toLocaleUpperCase() : <UserCircle />}</span>
    <span className="account-label">
      {name && <strong title={name}>{name}</strong>}
      <small><span aria-hidden="true" />Signed in</small>
    </span>
  </span>;
}

export function SiteAccount({ status, name }) {
  if (status === 'loading') return <span className="account-loading" role="status">Checking session…</span>;
  if (status !== 'signed-in') return <Link className="primary" href="/workspace">Sign in <ArrowUpRight aria-hidden="true" /></Link>;
  return <Link className="account-link" href="/workspace" aria-label={name ? `Signed in as ${name}. Open workspace` : 'Signed in. Open workspace'}>
    <AccountIdentity name={name} />
    <span className="account-destination">Workspace <ArrowUpRight aria-hidden="true" /></span>
  </Link>;
}
