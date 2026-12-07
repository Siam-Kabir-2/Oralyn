import { ArrowRight, FolderOpen, Stethoscope } from '@phosphor-icons/react/ssr';
import Link from 'next/link';
import { CareMarquee, FeedbackCarousel, ScreeningActions } from '../src/MarketingControls';
import MarketingMotion from '../src/MarketingMotion';
import { ActionPanel, EditorialHero, InlineImage } from '../src/marketing';
import { Site } from '../src/site';

const journey = [
  { title: 'Start with a photo.', description: 'Upload an oral photo and save the AI-assisted screening in your private history.', image: 'oralyn-camera.webp' },
  { title: 'Share it for review.', description: 'Choose a verified doctor and decide whether to share the screening with them.', image: 'oralyn-screening.webp' },
  { title: 'Return to your record.', description: 'Find the doctor’s feedback and any prescriptions or lab reports on the original screening.', image: 'oralyn-review.webp' },
];

export default function HomePage() {
  return <Site page="home">
    <EditorialHero home title="Oral screening." accent="Care that follows."
      description="Start with an oral photo, ask a verified doctor for a review, and find your follow-up care in the same account."
      image="oralyn-camera.webp"><ScreeningActions /></EditorialHero>
    <CareMarquee />
    <MarketingMotion>
      <section className="site-width chapter" aria-labelledby="feature-heading">
        <div className="chapter-heading">
          <h2 id="feature-heading">From screening <InlineImage image="oralyn-screening.webp" /> to follow-up.</h2>
          <p>Oralyn brings your screening history, care team and documents together across the app and web.</p>
        </div>
        <div className="feature-bento">
          <Link href="/how-it-works" className="feature-card feature-lead">
            <div><h3>One record for every step</h3><p>Keep your screening, review and follow-up documents together.</p></div>
            <span className="feature-arrow"><ArrowRight aria-hidden="true" /></span>
            <div className="feature-art" aria-hidden="true"><img src="/brand/oralyn-review.webp" alt="" width="450" height="340" data-motion-image /></div>
          </Link>
          <Link href="/patient/screenings" className="feature-card feature-patient">
            <FolderOpen aria-hidden="true" /><h3>Patient portal</h3><p>Find your saved screenings and reviews.</p>
            <span className="feature-arrow"><ArrowRight aria-hidden="true" /></span>
          </Link>
          <Link href="/care-teams" className="feature-card feature-team">
            <Stethoscope aria-hidden="true" /><h3>For care teams</h3><p>Open your Doctor or Lab workspace.</p>
            <span className="feature-arrow"><ArrowRight aria-hidden="true" /></span>
          </Link>
        </div>
      </section>
      <section className="journey chapter" aria-labelledby="journey-heading">
        <div className="site-width">
          <div className="chapter-heading"><h2 id="journey-heading">How care unfolds</h2><p>Start with a screening. Share it when you’re ready for a review.</p></div>
          <ol className="journey-stack">
            {journey.map(({ title, description, image }) => <li key={title} data-stack-card>
              <div><h3>{title}</h3><p>{description}</p></div>
              <div className="journey-art" aria-hidden="true"><img src={`/brand/${image}`} alt="" width="420" height="320" data-motion-image /></div>
            </li>)}
          </ol>
        </div>
      </section>
    </MarketingMotion>
    <FeedbackCarousel />
    <ActionPanel title="Ready to start a screening?" description="AI-assisted screening is not a medical diagnosis."
      href="/patient/new-screening" label="Start a screening" secondaryHref="/workspace" secondaryLabel="Open workspace" />
  </Site>;
}
