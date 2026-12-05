'use client';

import { ClerkProvider, useAuth, useUser } from '@clerk/react';
import { useRouter } from 'next/navigation';
import { createContext, useContext } from 'react';

const SessionContext = createContext(null);
const appearance = {
  variables: { colorPrimary: '#302586', colorText: '#181633', fontFamily: 'var(--font-geist-sans), system-ui, sans-serif', borderRadius: '0.875rem' },
};

export function useOralynSession() {
  return useContext(SessionContext);
}

function ConnectedSession({ apiOrigin, children }) {
  const { isLoaded, isSignedIn, getToken, sessionId } = useAuth();
  const { user } = useUser();
  const status = !isLoaded ? 'loading' : isSignedIn ? 'signed-in' : 'signed-out';

  return <SessionContext.Provider value={{ status, getToken, sessionId, name: user?.firstName?.trim(), apiOrigin }}>
    {children}
  </SessionContext.Provider>;
}

export function SessionProvider({ publishableKey, apiOrigin, children }) {
  const router = useRouter();
  if (!publishableKey) return children;

  return <ClerkProvider publishableKey={publishableKey} appearance={appearance} signInUrl="/sign-in" signUpUrl="/sign-up"
    signInFallbackRedirectUrl="/workspace" signUpFallbackRedirectUrl="/workspace"
    routerPush={(href) => router.push(href)} routerReplace={(href) => router.replace(href)}>
    <ConnectedSession apiOrigin={apiOrigin}>{children}</ConnectedSession>
  </ClerkProvider>;
}
