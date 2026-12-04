// Smart Map: category filter shared by the chips and the pins, a subtle pointer tilt,
// and the traffic layer (maps-traffic.ts), loaded when the map nears the viewport.

export function initSmart(root: HTMLElement): void {
  const frame = root.querySelector<HTMLElement>('.canvas.smart');
  const pins = [...root.querySelectorAll<HTMLButtonElement>('.pin')];
  const chips = [...root.querySelectorAll<HTMLButtonElement>('.chip')];
  const active = new Set<string>();

  const apply = () => {
    for (const c of chips) c.setAttribute('aria-pressed', String(active.has(c.dataset.c || '')));
    for (const p of pins) {
      const on = active.has(p.dataset.c || '');
      p.setAttribute('aria-pressed', String(on));
      p.classList.toggle('on', on);
      p.classList.toggle('off', active.size > 0 && !on);
    }
    frame?.classList.toggle('filtered', active.size > 0);
  };
  const toggle = (c?: string) => {
    if (!c) return;
    if (active.has(c)) active.delete(c); else active.add(c);
    apply();
  };
  for (const b of [...chips, ...pins]) b.addEventListener('click', () => toggle(b.dataset.c));

  // Traffic loads only when the map comes near the viewport (its own chunk, CSP-safe).
  if (frame && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => {
      if (!es.some((e) => e.isIntersecting)) return;
      io.disconnect();
      import('./maps-traffic').then((m) => m.initTraffic(frame));
    }, { rootMargin: '300px 0px' });
    io.observe(frame);
  }

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (!frame || reduce || !fine) return;

  let raf = 0, tx = 0, ty = 0;
  const set = () => {
    raf = 0;
    frame.style.setProperty('--tx', tx.toFixed(3));
    frame.style.setProperty('--ty', ty.toFixed(3));
  };
  frame.addEventListener('pointermove', (e) => {
    const r = frame.getBoundingClientRect();
    tx = ((e.clientX - r.left) / r.width) * 2 - 1;
    ty = ((e.clientY - r.top) / r.height) * 2 - 1;
    if (!raf) raf = requestAnimationFrame(set);
  });
  frame.addEventListener('pointerleave', () => {
    tx = 0; ty = 0;
    if (!raf) raf = requestAnimationFrame(set);
  });
}
