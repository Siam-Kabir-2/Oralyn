import { Suspense } from 'react';
import { AuthRoute, RouteLoading } from '../../src/PortalRuntime';

export const metadata = { title: 'Create your account', robots: { index: false, follow: false } };

export default function SignUpPage() {
  return <Suspense fallback={<RouteLoading />}><AuthRoute mode="sign-up" /></Suspense>;
}
