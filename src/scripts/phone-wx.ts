// The phone preview in "Consigli, non numeri." follows the hero's demo weather.
// Watches html[data-wx] (unset = sunny) and swaps the screen: temperature counts
// to the new value, words and icons roll out and back in, CSS handles the
// illustration and the tint via figure[data-wx]. No aria-live: the phone is a
// decorative preview and should not announce a change every 10 s.
// Reduced motion or off-screen: everything swaps at once.

import { PHONE_WX, WX, deg, type Wx } from './phone-data';

type Text = { cond: string; hiLo: string; ind: string[][]; now: string; later: string };

const OUT: Keyframe[] = [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-0.35em)' }];
const IN: Keyframe[] = [{ opacity: 0, transform: 'translateY(0.35em)' }, { opacity: 1, transform: 'none' }];
const EASE = 'cubic-bezier(0.16, 1, 0.3, 1)';

export function start(phone: HTMLElement) {
  const root = document.documentElement;
  const text: Record<Wx, Text> = JSON.parse(phone.dataset.text || '{}');
  const icons = new Map<string, Element>();
  phone.querySelector<HTMLTemplateElement>('template[data-icons]')?.content
    .querySelectorAll<HTMLElement>('[data-n]').forEach((n) => icons.set(n.dataset.n!, n.firstElementChild!));

  const $ = (s: string) => phone.querySelector<HTMLElement>(s)!;
  const tempEl = $('[data-temp]');
  const ind = [...phone.querySelectorAll<HTMLElement>('[data-ind]')];
  const hours = [...phone.querySelectorAll<HTMLElement>('[data-hour]')];

  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(phone);

  const icon = (name: string, size: number) => {
    const svg = icons.get(name)?.cloneNode(true) as SVGElement | undefined;
    svg?.setAttribute('width', `${size}`);
    svg?.setAttribute('height', `${size}`);
    return svg;
  };

  // One pending update per node: a newer state overrides an older one mid-flight.
  const pending = new WeakMap<HTMLElement, () => void>();
  const running = new WeakSet<HTMLElement>();
  const swap = (el: HTMLElement, key: string, apply: () => void, delay: number, animate: boolean) => {
    if (el.dataset.is === key && !running.has(el)) return;
    el.dataset.is = key;
    if (!animate) { el.getAnimations().forEach((a) => a.cancel()); running.delete(el); apply(); return; }
    pending.set(el, apply);
    if (running.has(el)) return; // the in-flight roll picks up the newest content
    running.add(el);
    el.animate(OUT, { duration: 200, delay, easing: 'ease-in', fill: 'forwards' }).finished.then(() => {
      pending.get(el)?.();
      el.animate(IN, { duration: 420, easing: EASE, fill: 'forwards' }).finished.then(() => {
        running.delete(el);
        el.getAnimations().forEach((a) => a.cancel());
      }, () => {});
    }, () => {});
  };

  let shown = PHONE_WX.sunny.temp;
  let raf = 0;
  const count = (to: number, animate: boolean) => {
    cancelAnimationFrame(raf);
    const from = shown;
    if (!animate || from === to) { shown = to; tempEl.textContent = deg(to); return; }
    const t0 = performance.now();
    const dur = Math.min(1100, 260 + Math.abs(to - from) * 45);
    const tick = (now: number) => {
      const k = Math.min(1, (now - t0) / dur);
      const e = 1 - Math.pow(1 - k, 3);
      shown = Math.round(from + (to - from) * e);
      tempEl.textContent = deg(shown);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  };

  const apply = (wx: Wx, animate: boolean) => {
    const w = text[wx];
    const d = PHONE_WX[wx];
    if (!w || !d) return;
    phone.dataset.wx = wx;
    count(d.temp, animate);
    swap($('[data-cond]'), w.cond, () => { $('[data-cond]').textContent = w.cond; }, 0, animate);
    swap($('[data-hilo]'), w.hiLo, () => { $('[data-hilo]').textContent = w.hiLo; }, 40, animate);
    ind.forEach((li, i) => {
      const [k, v] = w.ind[i];
      swap(li, `${d.ind[i]}|${k}|${v}`, () => {
        const svg = icon(d.ind[i], 20);
        if (svg) li.querySelector('[data-ic]')!.replaceChildren(svg);
        li.querySelector('[data-k]')!.textContent = k;
        li.querySelector('[data-v]')!.textContent = v;
      }, 120 + i * 60, animate);
    });
    hours.forEach((li, i) => {
      const h = d.hours[i];
      swap(li, `${h.i}|${h.c}|${h.wet ? 1 : 0}`, () => {
        const svg = icon(h.i, 16);
        if (svg) li.querySelector('[data-hi]')!.replaceChildren(svg);
        li.querySelector('[data-hc]')!.textContent = `${deg(h.c)}°`;
        li.classList.toggle('wet', !!h.wet);
      }, 260 + i * 45, animate);
    });
    const now = $('[data-now]');
    const later = $('[data-later]');
    swap(now, w.now, () => { now.textContent = w.now; }, 420, animate);
    swap(later, w.later, () => { later.textContent = w.later; }, 540, animate);
  };

  const read = (): Wx => {
    const v = root.dataset.wx as Wx | undefined;
    return v && WX.includes(v) ? v : 'sunny';
  };
  const motion = () => visible && !document.hidden && !matchMedia('(prefers-reduced-motion: reduce)').matches;

  apply(read(), false);
  new MutationObserver(() => apply(read(), motion())).observe(root, { attributes: true, attributeFilter: ['data-wx'] });
}
