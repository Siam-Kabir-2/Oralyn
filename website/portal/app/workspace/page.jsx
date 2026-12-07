import { Suspense } from 'react';
import { RouteLoading, WorkspaceRoute } from '../../src/PortalRuntime';

export const metadata = { title: 'Your workspace', robots: { index: false, follow: false } };

export default function WorkspacePage() {
  return <Suspense fallback={<RouteLoading />}><WorkspaceRoute /></Suspense>;
}
