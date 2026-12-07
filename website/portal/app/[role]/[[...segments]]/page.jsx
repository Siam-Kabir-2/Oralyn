import { notFound } from 'next/navigation';
import { readRoute } from '../../../src/routes';

const titles = { patient: 'Patient portal', doctor: 'Doctor workspace', lab: 'Lab workspace', admin: 'Admin portal' };

export async function generateMetadata({ params }) {
  const { role } = await params;
  return { title: titles[role], robots: { index: false, follow: false } };
}

export default async function RolePage({ params }) {
  const { role, segments = [] } = await params;
  const pathname = '/' + [role, ...segments].map(encodeURIComponent).join('/');
  if (readRoute({ pathname }).page === 'missing') notFound();
  return null;
}
