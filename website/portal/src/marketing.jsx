import { ArrowRight } from '@phosphor-icons/react/ssr';
import Link from 'next/link';

export function EditorialHero({ title, accent, description, image, children, home = false }) {
  return <section className={`site-width editorial-hero${home ? ' editorial-hero-home' : ''}`}>
    <div className="editorial-copy">
      <h1 className="hero-title"><span>{title}</span>{' '}<em>{accent}</em></h1>
      <p>{description}</p>
      <div className="editorial-actions">{children}</div>
    </div>
    <div className="editorial-art" aria-hidden="true">
      <div className="art-grid" />
      <div className="art-orbit" />
      <span className="art-cross art-cross-first" />
      <span className="art-cross art-cross-last" />
      <img src={`/brand/${image}`} alt="" width="600" height="600" fetchPriority="high" />
    </div>
  </section>;
}

export function ActionPanel({ title, description, href, label, secondaryHref, secondaryLabel }) {
  return <section className="action-panel">
    <div className="site-width action-panel-inner">
      <div><h2>{title}</h2><p>{description}</p></div>
      <div className="editorial-actions">
        <Link className="primary" href={href}>{label} <ArrowRight aria-hidden="true" /></Link>
        {secondaryHref && <Link className="secondary" href={secondaryHref}>{secondaryLabel}</Link>}
      </div>
    </div>
  </section>;
}

export function InlineImage({ image }) {
  return <img className="inline-image" src={`/brand/${image}`} alt="" width="96" height="48" aria-hidden="true" />;
}
