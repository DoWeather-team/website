// Header behaviour: glass over the sky, frosted paper past the hero, a menu on small
// screens and a scroll-spy that marks the section you are reading.
export function startNav() {
  const top = document.querySelector<HTMLElement>('.top');
  const hero = document.querySelector<HTMLElement>('.hero');
  if (!top) return;
  const root = document.documentElement;

  // Smooth anchor scrolling only after the browser has restored a reload's position, so the
  // restore is one jump, not a glide (see global.css).
  const smooth = () => setTimeout(() => root.classList.add('smooth'), 300);
  if (document.readyState === 'complete') smooth(); else addEventListener('load', smooth, { once: true });

  if (hero) {
    new IntersectionObserver(([e]) => root.classList.toggle('past-hero', !e.isIntersecting), {
      rootMargin: '-72px 0px 0px 0px',
    }).observe(hero);
  }

  const btn = top.querySelector<HTMLButtonElement>('.burger');
  const nav = top.querySelector<HTMLElement>('nav');
  const setOpen = (open: boolean) => {
    if (!btn) return;
    top.toggleAttribute('data-open', open);
    btn.setAttribute('aria-expanded', String(open));
    btn.setAttribute('aria-label', (open ? btn.dataset.close : btn.dataset.open) || '');
  };
  btn?.addEventListener('click', () => setOpen(!top.hasAttribute('data-open')));
  nav?.addEventListener('click', (e) => { if ((e.target as Element).closest('a')) setOpen(false); });
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && top.hasAttribute('data-open')) { setOpen(false); btn?.focus(); }
  });
  document.addEventListener('pointerdown', (e) => {
    if (top.hasAttribute('data-open') && !top.contains(e.target as Node)) setOpen(false);
  });
  matchMedia('(min-width: 761px)').addEventListener('change', (m) => { if (m.matches) setOpen(false); });

  const links = [...top.querySelectorAll<HTMLAnchorElement>('nav a[href^="#"]')];

  // The pill rests under the current section and follows the pointer across the links.
  const pill = top.querySelector<HTMLElement>('.pill');
  let hovered: HTMLAnchorElement | null = null;
  const place = () => {
    if (!pill) return;
    const a = hovered || links.find((l) => l.hasAttribute('aria-current')) || null;
    if (!a) { pill.style.setProperty('--po', '0'); return; }
    pill.style.setProperty('--px', a.offsetLeft + 'px');
    pill.style.setProperty('--pw', a.offsetWidth + 'px');
    pill.style.setProperty('--po', '1');
  };
  links.forEach((a) => {
    a.addEventListener('pointerenter', () => { hovered = a; place(); });
    a.addEventListener('focus', () => { hovered = a; place(); });
    a.addEventListener('blur', () => { hovered = null; place(); });
  });
  nav?.addEventListener('pointerleave', () => { hovered = null; place(); });
  addEventListener('resize', place, { passive: true });
  document.fonts?.ready.then(place);
  const targets = links
    .map((a) => document.getElementById(a.hash.slice(1)))
    .filter((el): el is HTMLElement => !!el);
  if (!targets.length) return;
  const spy = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      links.forEach((a) => {
        if (a.hash === '#' + e.target.id) a.setAttribute('aria-current', 'location');
        else a.removeAttribute('aria-current');
      });
      place();
    }
  }, { rootMargin: '-40% 0px -55% 0px' });
  targets.forEach((t) => spy.observe(t));
  // Back in the hero: nothing is current.
  if (hero) {
    new IntersectionObserver(([e]) => { if (e.isIntersecting) { links.forEach((a) => a.removeAttribute('aria-current')); place(); } }, {
      rootMargin: '0px 0px -60% 0px',
    }).observe(hero);
  }
}
