'use client';

import { ArrowLeft, ArrowRight, FileText, Flask, Pause, Play, Scan, ShieldCheck, Stethoscope } from '@phosphor-icons/react';
import Link from 'next/link';
import { useState } from 'react';
import { useOralynSession } from './session';

export function ScreeningActions() {
  const signedIn = useOralynSession()?.status === 'signed-in';
  return <>
    <Link className="primary" href={signedIn ? '/workspace' : '/patient/new-screening'}>
      {signedIn ? 'Open my workspace' : 'Start a screening'} <ArrowRight aria-hidden="true" />
    </Link>
    <Link className="secondary" href={signedIn ? '/how-it-works' : '/patient/screenings'}>
      {signedIn ? 'How it works' : 'View my records'}
    </Link>
  </>;
}

const careServices = [
  [Scan, 'Oral screening'], [Stethoscope, 'Doctor review'], [FileText, 'Prescriptions'],
  [Flask, 'Lab reports'], [ShieldCheck, 'Private records'],
];

export function CareMarquee() {
  const [paused, setPaused] = useState(false);
  return <div className="care-marquee" data-paused={paused}>
    <div className="marquee-window">
      <div className="marquee-track">
        {[false, true].map((duplicate) => <ul key={String(duplicate)} aria-hidden={duplicate || undefined}>
          {careServices.map(([Icon, label]) => <li key={label}><Icon aria-hidden="true" />{label}</li>)}
        </ul>)}
      </div>
    </div>
    <button className="marquee-toggle icon-button" type="button" onClick={() => setPaused(!paused)}
      aria-label={paused ? 'Play care services animation' : 'Pause care services animation'}>
      {paused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
    </button>
  </div>;
}

const examples = [
  { title: 'Doctor review', body: 'Read the doctor’s observations and follow-up advice on the screening you shared.', image: 'oralyn-review.webp', Icon: Stethoscope },
  { title: 'Prescription', body: 'If a prescription is issued, open and save the PDF from the care documents on your screening.', image: 'oralyn-screening.webp', Icon: FileText },
  { title: 'Lab report', body: 'When your lab publishes a report, the document appears alongside the related order.', image: 'oralyn-review.webp', Icon: Flask },
];

export function FeedbackCarousel() {
  const [active, setActive] = useState(0);
  const { title, body, image, Icon } = examples[active];
  const changeSlide = (offset) => setActive((current) => (current + offset + examples.length) % examples.length);

  return <section className="site-width chapter feedback-chapter" aria-labelledby="feedback-heading" aria-roledescription="carousel">
    <div className="chapter-heading">
      <h2 id="feedback-heading">Follow-up in one place</h2>
      <p>See what can come back to you after you share a screening.</p>
    </div>
    <div className="feedback-view">
      <div className="feedback-art" aria-hidden="true"><img src={`/brand/${image}`} alt="" width="450" height="340" /></div>
      <div className="feedback-details">
        <div className="feedback-slide" aria-live="polite" aria-atomic="true">
          <span className="icon-tile"><Icon aria-hidden="true" /></span><h3>{title}</h3><p>{body}</p>
        </div>
        <div className="feedback-controls">
          <button type="button" className="icon-button" aria-label="Previous example" onClick={() => changeSlide(-1)}><ArrowLeft aria-hidden="true" /></button>
          <button type="button" className="icon-button" aria-label="Next example" onClick={() => changeSlide(1)}><ArrowRight aria-hidden="true" /></button>
        </div>
      </div>
    </div>
  </section>;
}
