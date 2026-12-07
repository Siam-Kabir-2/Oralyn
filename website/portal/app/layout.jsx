import { GeistSans } from 'geist/font/sans';
import { SessionProvider } from '../src/session';
import '../src/styles.css';
import '../src/design.css';

export const metadata = {
  title: { default: 'Oralyn | Oral screening and follow-up care', template: '%s | Oralyn' },
  description: 'Start an oral screening, request a verified doctor’s review, and find follow-up care in one private workspace.',
  icons: { icon: '/brand/oralyn-icon.png' },
};

export default function RootLayout({ children }) {
  // Existing local installations can keep their original public environment names during the migration.
  const publishableKey = (process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || process.env.VITE_CLERK_PUBLISHABLE_KEY)?.trim();
  const apiOrigin = (process.env.NEXT_PUBLIC_ORALYN_API_ORIGIN || process.env.VITE_ORALYN_API_ORIGIN)?.trim()
    || (process.env.NODE_ENV === 'development' ? 'http://127.0.0.1:8001' : '');

  return <html lang="en" className={GeistSans.variable} data-scroll-behavior="smooth">
    <body><SessionProvider publishableKey={publishableKey} apiOrigin={apiOrigin}>{children}</SessionProvider></body>
  </html>;
}
