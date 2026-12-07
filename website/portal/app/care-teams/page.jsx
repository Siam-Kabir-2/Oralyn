import { ArrowRight, ClipboardText, Flask, Stethoscope } from '@phosphor-icons/react/ssr';
import Link from 'next/link';
import { CareMarquee } from '../../src/MarketingControls';
import MarketingMotion from '../../src/MarketingMotion';
import { ActionPanel, EditorialHero, InlineImage } from '../../src/marketing';
import { Site } from '../../src/site';

export const metadata = { title: 'For care teams', description: 'Learn about Oralyn access for verified doctors and lab staff.' };

export default function CareTeamsPage() {
  return <Site page="care-teams">
    <EditorialHero title="One case." accent="A connected team." image="oralyn-review.webp"
      description="Doctors review patient cases and request lab tests. Lab staff process orders and publish reports to the same care record.">
      <Link className="primary" href="/doctor/cases">Doctor workspace <ArrowRight aria-hidden="true" /></Link>
      <Link className="secondary" href="/lab/orders">Lab workspace</Link>
    </EditorialHero>
    <CareMarquee />
    <MarketingMotion>
      <section className="site-width chapter" aria-labelledby="team-heading">
        <div className="chapter-heading"><h2 id="team-heading">Where your team <InlineImage image="oralyn-review.webp" /> works.</h2></div>
        <div className="feature-bento team-bento">
          <article className="feature-card feature-lead">
            <div><ClipboardText aria-hidden="true" /><h3>Shared case records</h3><p>Reviews, lab reports and prescriptions are linked to the screening they came from.</p></div>
            <div className="feature-art" aria-hidden="true"><img src="/brand/oralyn-screening.webp" alt="" width="440" height="400" data-motion-image /></div>
          </article>
          <article className="feature-card feature-patient">
            <Stethoscope aria-hidden="true" /><h3>Doctors</h3><p>Review assigned cases, order lab tests and issue prescriptions.</p>
            <Link className="quiet-link" href="/doctor/apply">Apply for access <ArrowRight aria-hidden="true" /></Link>
          </article>
          <article className="feature-card feature-team">
            <Flask aria-hidden="true" /><h3>Lab staff</h3><p>Ask an Oralyn administrator to link your verified account to your facility.</p>
            <Link className="quiet-link" href="/lab/orders">Open Lab workspace <ArrowRight aria-hidden="true" /></Link>
          </article>
        </div>
      </section>
    </MarketingMotion>
    <ActionPanel title="New to Oralyn as a doctor?" description="Submit your professional details to apply for access to the Doctor workspace."
      href="/doctor/apply" label="Apply for access" secondaryHref="/workspace" secondaryLabel="Open my workspace" />
  </Site>;
}
