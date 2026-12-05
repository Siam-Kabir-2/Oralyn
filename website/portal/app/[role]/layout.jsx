import { notFound } from 'next/navigation';
import { workspaceSections } from '../../src/routes';
import { WorkspaceRoute } from '../../src/PortalRuntime';

export const dynamic = 'force-dynamic';

export default async function RoleLayout({ children, params }) {
  const { role } = await params;
  if (!Object.hasOwn(workspaceSections, role)) notFound();

  return <WorkspaceRoute>{children}</WorkspaceRoute>;
}
