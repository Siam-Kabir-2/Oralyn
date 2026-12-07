'use client';

import { useRef } from 'react';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(useGSAP, ScrollTrigger);

export default function MarketingMotion({ children }) {
  const scope = useRef(null);

  useGSAP(() => {
    const media = gsap.matchMedia();
    const select = gsap.utils.selector(scope);

    media.add('(prefers-reduced-motion: no-preference)', () => {
      select('[data-motion-image]').forEach((image) => {
        const trigger = image.parentElement;
        gsap.fromTo(image, { scale: 0.8, opacity: 0.7 }, {
          scale: 1, opacity: 1, ease: 'none',
          scrollTrigger: { trigger, start: 'top 99%', end: 'top 64%', scrub: true },
        });
        gsap.to(image, {
          opacity: 0.2, filter: 'brightness(0.65)', ease: 'none', immediateRender: false,
          scrollTrigger: { trigger, start: 'bottom 45%', end: 'bottom top', scrub: true },
        });
      });
    });

    media.add('(min-width: 801px) and (min-height: 560px) and (prefers-reduced-motion: no-preference)', () => {
      const cards = select('[data-stack-card]');
      cards.slice(0, -1).forEach((card, index) => {
        gsap.to(card, {
          scale: 0.94, ease: 'none',
          scrollTrigger: { trigger: cards[index + 1], start: 'top 80%', end: 'top 27%', scrub: true },
        });
      });
    });

    return () => media.revert();
  }, { scope });

  return <div ref={scope}>{children}</div>;
}
