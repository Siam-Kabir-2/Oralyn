import Link from 'next/link';
import { Site } from '../src/site';

export default function NotFound() {
  return <Site>
    <section className="site-width missing-page">
      <h1>Page not found</h1>
      <p>Check the address or head back to Oralyn.</p>
      <Link className="primary" href="/">Back to Oralyn</Link>
    </section>
  </Site>;
}
