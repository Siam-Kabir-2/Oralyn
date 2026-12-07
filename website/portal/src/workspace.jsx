import {
  ArrowLeft, ClipboardText, ClockCounterClockwise, Flask, House,
  Plus, Scan, SquaresFour, Stethoscope, Users, Wallet,
} from '@phosphor-icons/react';
import AdminPortal from './AdminPortal';
import DoctorPortal from './DoctorPortal';
import LabPortal from './LabPortal';
import PatientPortal from './PatientPortal';
import { Brand, roles } from './site';
import Link from 'next/link';
import { workspacePath, workspaceSections } from './routes';
import { AccountIdentity } from './account';

const sections = {
  screenings: ['Screening history', Scan, 'Find results, reviews, and care documents.'],
  'new-screening': ['New screening', Plus, 'Choose an oral photo to start.'],
  feedback: ['Doctor feedback', Stethoscope],
  cases: ['Assigned cases', ClipboardText, 'Open a case to review it or continue follow-up.'],
  earnings: ['Sandbox earnings', Wallet],
  orders: ['Lab orders', ClipboardText, 'Start assigned tests and publish reports.'],
  catalog: ['Test catalog', Flask],
  doctors: ['Doctors', Stethoscope],
  overview: ['Admin overview', SquaresFour],
  patients: ['Patients', Users],
  labs: ['Labs and staff', Flask],
  activity: ['Activity log', ClockCounterClockwise],
  finance: ['Sandbox finance', Wallet, 'Review test transactions and doctor withdrawal requests.'],
};
const views = { patient: PatientPortal, doctor: DoctorPortal, admin: AdminPortal, lab: LabPortal };
const utility = { doctor: 'earnings' };

export function WorkspaceShell({ route, api, name, accountControl, accountSettings }) {
  const { role, section } = route;
  const View = views[role];
  const [title, , description] = sections[section];
  const optional = utility[role];

  return <div className="dashboard">
    <a className="skip-link" href="#workspace-content" onClick={(event) => {
      event.preventDefault();
      document.getElementById('workspace-content').focus();
    }}>Skip to workspace</a>
    <aside className="dashboard-rail">
      <div className="rail-brand"><Brand /><small>{roles[role].title}</small></div>
      <nav id="workspace-nav" aria-label={roles[role].title}>
        {workspaceSections[role].filter((id) => id !== optional && id !== 'new-screening').map((id) => {
          const [label, Icon] = sections[id];
          return <Link key={id} href={workspacePath(role, id)} aria-current={section === id ? 'page' : undefined}
          ><Icon aria-hidden="true" /><span>{label}</span></Link>;
        })}
      </nav>
      <div className="rail-utility">
        {optional && <Link className="rail-home" href={workspacePath(role, optional)} aria-current={section === optional ? 'page' : undefined}>
          <Wallet aria-hidden="true" /><span>{sections[optional][0]}</span>
        </Link>}
        <Link className="rail-home public-home" href="/"><House aria-hidden="true" /><span>Public website</span></Link>
      </div>
    </aside>
    <div className="dashboard-main">
      <header className="dashboard-top">
        <span className="dashboard-context">{roles[role].title}</span>
        <div className="workspace-account">
          <AccountIdentity name={name} />
          {accountSettings}
          {accountControl}
        </div>
      </header>
      <main className="dashboard-content" id="workspace-content" tabIndex={-1}>
        {!route.id && <div className="workspace-title">
          <div>
            {section === 'new-screening' && <Link className="quiet-link" href="/patient/screenings"><ArrowLeft aria-hidden="true" /> Screening history</Link>}
            <h1>{title}</h1>
            {description && <p>{description}</p>}
          </div>
          {role === 'patient' && section === 'screenings' && <Link className="primary" href="/patient/new-screening"><Plus aria-hidden="true" /> New screening</Link>}
        </div>}
        <View api={api} section={section} route={route} />
      </main>
    </div>
  </div>;
}
