import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

// Entrance choreography for the sections below the hero. Content is visible without
// JS; the starting state is applied here, so a failed script never hides anything.
const ITEMS = [
  '.ledger > li', '.device', '.week > li', '.fam', '.chart', '.pair > .item',
  '.map', '.interests > .grp', '.qa > details', '.cta-in > *',
].join(',');

export function startReveal() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  gsap.registerPlugin(ScrollTrigger);

  // Only what is still below the fold gets a starting state: never hide what is on screen.
  const below = (el: Element) => el.getBoundingClientRect().top > innerHeight;

  document.querySelectorAll<HTMLElement>('main .section, main .cta').forEach((section) => {
    if (!below(section)) return;
    const head = section.querySelectorAll<HTMLElement>('.section-head > *, .head > h2, .head > .lead, .faq > h2');
    if (head.length) {
      gsap.from(head, {
        y: 36, opacity: 0, duration: 1.1, ease: 'power3.out', stagger: 0.09,
        scrollTrigger: { trigger: section, start: 'top 82%', once: true },
      });
    }
  });

  const items = gsap.utils.toArray<HTMLElement>(ITEMS).filter(below);
  gsap.set(items, { opacity: 0, y: 28 });
  ScrollTrigger.batch(items, {
    start: 'top 90%',
    once: true,
    onEnter: (batch) => gsap.to(batch, { opacity: 1, y: 0, duration: 0.9, ease: 'power3.out', stagger: 0.07, overwrite: true }),
  });

  addEventListener('load', () => ScrollTrigger.refresh(), { once: true });
}
