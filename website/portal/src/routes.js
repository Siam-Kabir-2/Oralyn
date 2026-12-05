export const workspaceSections = {
  patient: ['screenings', 'new-screening', 'feedback'],
  doctor: ['cases', 'earnings'],
  lab: ['orders', 'catalog'],
  admin: ['overview', 'doctors', 'patients', 'labs', 'activity', 'finance'],
};

export const caseSections = ['overview', 'review', 'lab-orders', 'prescriptions', 'messages', 'documents'];

export function workspacePath(role, section = workspaceSections[role][0]) {
  return `/${role}/${section}`;
}

export function doctorCasePath(id, section = 'overview') {
  const path = `/doctor/cases/${encodeURIComponent(id)}`;
  return section === 'overview' ? path : `${path}/${section}`;
}

export function patientScreeningPath(id) {
  return `/patient/screenings/${encodeURIComponent(id)}`;
}

export function authPath(mode, next = '/workspace') {
  return `/${mode}?${new URLSearchParams({ next })}`;
}

export function authDestination(search) {
  const candidate = new URLSearchParams(search).get('next');
  if (!candidate?.startsWith('/') || /[\\\s]/.test(candidate)) return '/workspace';
  const base = 'https://oralyn.example';
  try {
    const url = new URL(candidate, base);
    if (url.origin !== base) return '/workspace';
    const role = url.pathname.split('/')[1];
    if (role !== 'workspace' && !Object.hasOwn(workspaceSections, role)) return '/workspace';
    const destination = readRoute(url);
    if (!['workspace', 'portal'].includes(destination.page)) return '/workspace';
    return url.pathname + url.search + url.hash;
  } catch {
    return '/workspace';
  }
}

export function readRoute({ pathname, hash = '', search = '' }) {
  const [, role, section, id, tab, extra] = pathname.replace(/\/+$/, '').split('/');
  if (!role && pathname === '/') return { page: 'home' };
  if (!section && !id && ['how-it-works', 'care-teams'].includes(role)) return { page: role };
  if (!section && !id && role === 'workspace') return { page: 'workspace' };
  if (!section && !id && ['sign-in', 'sign-up'].includes(role)) {
    return { page: 'auth', mode: role, next: authDestination(search) };
  }
  if (role === 'doctor' && section === 'apply' && !id && tab === undefined) {
    return { page: 'portal', role, section };
  }
  if (!Object.hasOwn(workspaceSections, role) || extra !== undefined) return { page: 'missing' };

  const sections = workspaceSections[role];
  const legacy = hash.slice(1);
  if (!section && !id) {
    return { page: 'portal', role, redirect: workspacePath(role, sections.includes(legacy) ? legacy : sections[0]) + search };
  }
  if (!sections.includes(section)) return { page: 'missing' };
  if (!id && tab === undefined) return { page: 'portal', role, section };

  if (!id || !/^[a-z0-9][a-z0-9-]{0,63}$/i.test(id)) return { page: 'missing' };
  if (role === 'doctor' && section === 'cases' && (tab === undefined || caseSections.includes(tab))) {
    return { page: 'portal', role, section, id, tab: tab ?? 'overview' };
  }
  if (tab === undefined && role === 'patient' && section === 'screenings') {
    return { page: 'portal', role, section, id };
  }
  return { page: 'missing' };
}
