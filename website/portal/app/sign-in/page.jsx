import { Suspense } from 'react';
import { AuthRoute, RouteLoading } from '../../src/PortalRuntime';

export const metadata = { title: 'Sign in', robots: { index: false, follow: false } };

export default function SignInPage() {
  return <Suspense fallback={<RouteLoading />}><AuthRoute mode="sign-in" /></Suspense>;
}
