import { ArrowRight, ClipboardText, Scan, Stethoscope } from '@phosphor-icons/react/ssr';
import Link from 'next/link';
import { FeedbackCarousel } from '../../src/MarketingControls';
import MarketingMotion from '../../src/MarketingMotion';
import { ActionPanel, EditorialHero, InlineImage } from '../../src/marketing';
import { Site } from '../../src/site';

export const metadata = { title: 'How it works', description: 'Learn how to save an oral screening, request a doctor’s review, and find follow-up records.' };

const steps = [
  [Scan, 'Save a screening', 'Choose a clear oral photo to upload. The screening result and photo appear in your private history.'],
  [Stethoscope, 'Request a review', 'Open the screening, select a verified doctor, and confirm that you want to share the record.'],
  [ClipboardText, 'Find your documents', 'Return to the same screening for doctor feedback and any prescriptions or lab reports.'],
];

export default function HowItWorksPage() {
  return <Site page="how-it-works">
    <EditorialHero title="From a photo" accent="to follow-up." image="oralyn-screening.webp"
      description="Start in the app or on the web. Your screening and follow-up documents stay with the same Oralyn account.">
      <Link className="primary" href="/patient/new-screening">Start a screening <ArrowRight aria-hidden="true" /></Link>
      <Link className="secondary" href="/patient/screenings">View my records</Link>
    </EditorialHero>
    <MarketingMotion>
      <section className="chapter guide-chapter" aria-labelledby="guide-heading">
        <div className="site-width">
          <div className="chapter-heading"><h2 id="guide-heading">Your screening <InlineImage image="oralyn-camera.webp" /> journey.</h2></div>
          <div className="guide-layout">
            <ol className="guide-steps">
              {steps.map(([Icon, title, detail]) => <li key={title}><span className="icon-tile"><Icon aria-hidden="true" /></span>
                <div><h3>{title}</h3><p>{detail}</p></div>
              </li>)}
            </ol>
            <div className="guide-art" aria-hidden="true"><img src="/brand/oralyn-camera.webp" alt="" width="450" height="450" data-motion-image /></div>
          </div>
        </div>
      </section>
    </MarketingMotion>
    <FeedbackCarousel />
    <ActionPanel title="Start with a photo." description="AI-assisted screening is not a medical diagnosis."
      href="/patient/new-screening" label="Start a screening" secondaryHref="/patient/screenings" secondaryLabel="View my records" />
  </Site>;
}
