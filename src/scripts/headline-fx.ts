// The headline answers the pointer in the language of the sky above it.
//   sunny  : letters near the pointer lift and catch warm light
//   cloudy : a mist gathers round them and they sway like vapour
//   rain   : they sag, wet, and drops run down their strokes and fall off
//   snow   : snow settles on the top of every stroke the pointer touches, then melts
//   storm  : they dim and shiver, and flash white when lightning finds them
// Letters are split into spans for the effect only: the H1 keeps its words in an
// aria-label, and each letter is nudged back to where the font's kerning had put it.
// Fine pointers only, never under reduced motion, and no frame runs while nothing moves.

type Wx = 'sunny' | 'cloudy' | 'rain' | 'snow' | 'storm';
type Ch = {
  el: HTMLElement; t: string; it: boolean; i: number;
  l: number; top: number; w: number; h: number; x: number; y: number; by: number; // px, relative to .hl
  p: number; s: number; f: number; on: boolean; v: Record<string, string>;
};
type Line = { l: HTMLElement; sp: HTMLElement; chars: Ch[] };
type Run = [x: number, top: number, bottom: number]; // em, from the glyph origin on the baseline

const PX = 0.22, PY = 0.32; // em of padding the lit and wet letters carry (see Hero.astro)
const VARS = ['--p', '--s', '--f', '--jx', '--jy', '--dx', '--dy', '--lx', '--ly', '--tilt'];

export function startHeadline() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const hero = document.querySelector<HTMLElement>('.hero');
  const hl = hero?.querySelector<HTMLElement>('.hl');
  if (!hero || !hl) return;
  // Kerning is read from the real face, so wait for it.
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => init(hero, hl));
}

function init(hero: HTMLElement, hl: HTMLElement) {
  const root = document.documentElement;
  const first = hl.querySelector<HTMLElement>('.hs');
  if (!first) return;
  const family = getComputedStyle(first).fontFamily;
  let em = parseFloat(getComputedStyle(first).fontSize) || 80;

  // --- Split -----------------------------------------------------------------------
  // 1. read where the font puts every letter, 2. split, 3. read again, 4. give back the
  // kerning that inline-blocks lose. Reads and writes are batched: two layouts in all.
  const sets = new Map<string, Ch[]>();
  const lines: Line[] = [];
  const natural: number[][] = [];
  const range = document.createRange();
  hl.querySelectorAll<HTMLElement>('.hs').forEach((set) => {
    const list: Ch[] = [];
    sets.set(set.dataset.for || 'sunny', list);
    set.querySelectorAll<HTMLElement>('.l').forEach((l) => {
      const sp = l.firstElementChild as HTMLElement | null;
      if (!sp) return;
      const xs: number[] = [];
      const tw = document.createTreeWalker(sp, NodeFilter.SHOW_TEXT);
      while (tw.nextNode()) {
        const tn = tw.currentNode as Text;
        let o = 0;
        for (const ch of tn.data) {
          if (/\S/.test(ch)) {
            range.setStart(tn, o); range.setEnd(tn, o + ch.length);
            xs.push(range.getBoundingClientRect().left);
          }
          o += ch.length;
        }
      }
      natural.push(xs);
      lines.push({ l, sp, chars: list }); // .chars is narrowed to this line below
    });
  });

  lines.forEach((line) => {
    const all = line.chars, own: Ch[] = [];
    const tw = document.createTreeWalker(line.sp, NodeFilter.SHOW_TEXT);
    const texts: Text[] = [];
    while (tw.nextNode()) texts.push(tw.currentNode as Text);
    texts.forEach((tn) => {
      const it = !!tn.parentElement?.closest('em');
      const frag = document.createDocumentFragment();
      tn.data.split(/(\s+)/).forEach((part) => {
        if (!part) return;
        if (/^\s+$/.test(part)) { frag.append(part); return; }
        const w = document.createElement('span');
        w.className = 'w';
        for (const t of part) {
          const el = document.createElement('span');
          el.className = 'ch';
          el.textContent = t;
          w.append(el);
          const c: Ch = { el, t, it, i: all.length, l: 0, top: 0, w: 0, h: 0, x: 0, y: 0, by: 0, p: 0, s: 0, f: 0, on: false, v: {} };
          all.push(c); own.push(c);
        }
        frag.append(w);
      });
      tn.replaceWith(frag);
    });
    line.chars = own;
  });

  const split = lines.map((line) => line.chars.map((c) => c.el.getBoundingClientRect().left));
  lines.forEach((line, li) => {
    let prev = 0;
    line.chars.forEach((c, i) => {
      const d = (natural[li][i] ?? split[li][i]) - split[li][i];
      const k = (d - prev) / em;
      prev = d;
      if (Math.abs(k) > 0.0004 && Math.abs(k) < 0.25) c.el.style.setProperty('--k', k.toFixed(4) + 'em');
    });
  });

  // The H1 reads as one sentence, not as letters.
  const h1 = hl.querySelector('h1');
  if (h1) {
    const ls = [...h1.querySelectorAll<HTMLElement>('.l')];
    h1.setAttribute('aria-label', ls.map((l) => (l.textContent || '').replace(/\s+/g, ' ').trim()).join(' '));
    ls.forEach((l) => l.setAttribute('aria-hidden', 'true'));
  }

  const fx = document.createElement('div');
  fx.className = 'hl-fx';
  fx.setAttribute('aria-hidden', 'true');
  const mist = document.createElement('b');
  mist.className = 'mist';
  fx.append(mist);
  hl.append(fx);

  // --- Measure -----------------------------------------------------------------------
  // Letter boxes relative to the headline, read through the line's own box so that a
  // line still rising into place (or parked under its mask) measures as if it had landed.
  let box = hl.getBoundingClientRect();
  const reach = new Map<Ch[], number[]>(); // each set's own ink box: the headline box is far wider
  const measure = () => {
    em = parseFloat(getComputedStyle(first).fontSize) || em;
    const probes = lines.map((line) => {
      const p = document.createElement('i');
      p.style.cssText = 'display:inline-block;width:0;height:0';
      line.sp.append(p);
      return p;
    });
    box = hl.getBoundingClientRect();
    lines.forEach((line, li) => {
      const lr = line.l.getBoundingClientRect(), sr = line.sp.getBoundingClientRect();
      const rest = lr.top + (parseFloat(getComputedStyle(line.l).paddingTop) || 0) - box.top; // the span's resting top
      const by = probes[li].getBoundingClientRect().bottom - sr.top + rest;
      line.chars.forEach((c) => {
        const r = c.el.getBoundingClientRect();
        c.w = r.width; c.h = r.height;
        c.l = r.left - box.left; c.top = r.top - sr.top + rest;
        c.x = c.l + c.w / 2; c.y = c.top + c.h / 2; c.by = by;
      });
    });
    probes.forEach((p) => p.remove());
    sets.forEach((list) => {
      const b = [1e9, 1e9, -1e9, -1e9];
      list.forEach((c) => { b[0] = Math.min(b[0], c.l); b[1] = Math.min(b[1], c.top); b[2] = Math.max(b[2], c.l + c.w); b[3] = Math.max(b[3], c.top + c.h); });
      reach.set(list, b);
    });
  };

  // Where the ink is in a glyph, column by column, so a drop can run down a real stroke.
  const glyphs = new Map<string, Run[]>();
  let cv: HTMLCanvasElement | undefined;
  const glyph = (c: Ch): Run[] => {
    const key = (c.it ? 'i' : 'n') + c.t;
    let runs = glyphs.get(key);
    if (runs) return runs;
    runs = [];
    const S = 48, pad = 16, base = 56, W = 96, H = 80;
    cv ||= Object.assign(document.createElement('canvas'), { width: W, height: H });
    const g = cv.getContext('2d', { willReadFrequently: true });
    if (g) {
      g.clearRect(0, 0, W, H);
      g.font = `${c.it ? 'italic ' : ''}400 ${S}px ${family}`;
      g.fillText(c.t, pad, base);
      const d = g.getImageData(0, 0, W, H).data;
      for (let x = 2; x < W; x += 2) {
        let y0 = -1;
        for (let y = 0; y <= H; y++) {
          const ink = y < H && d[(y * W + x) * 4 + 3] > 140;
          if (ink && y0 < 0) y0 = y;
          else if (!ink && y0 >= 0) { if (y - y0 >= 5) runs.push([(x - pad) / S, (y0 - base) / S, (y - base) / S]); y0 = -1; }
        }
      }
    }
    glyphs.set(key, runs);
    return runs;
  };

  // --- State -------------------------------------------------------------------------
  const wxNow = (): Wx => (root.dataset.wx as Wx) || 'sunny';
  let wx = wxNow();
  let chars = sets.get(wx) || sets.get('sunny') || [];
  const fading: { wx: Wx; list: Ch[] }[] = []; // sets on their way out keep their own weather
  let cx = 0, cy = 0, inside = false, raf = 0, last = 0, t = 0;
  let lit = '', presence = 0, mistO = 0, mistX = 0, mistY = 0, jt = 0, drops = 0;
  let openAt = Math.max(performance.now(), 1900) + 100; // not before the load unmask has landed
  let boltAt = 0, lastBolt = -10, echo = 0;
  const near: Ch[] = []; // letters the current strike reached

  const put = (c: Ch, k: string, v: string) => { if (c.v[k] !== v) { c.v[k] = v; c.el.style.setProperty(k, v); } };
  const rest = (c: Ch) => {
    c.p = c.s = c.f = 0;
    if (!c.on) return;
    c.on = false; c.v = {};
    c.el.className = 'ch';
    VARS.forEach((k) => c.el.style.removeProperty(k));
  };

  function drip(c: Ch) {
    const runs = glyph(c);
    if (drops >= 20 || !runs.length) return;
    const [gx, top, bottom] = runs[(Math.random() * runs.length) | 0];
    const y0 = top + (bottom - top) * Math.random() * 0.55;
    const run = bottom - y0, fall = 0.7 + Math.random() * 0.8;
    const slide = 500 + run * 2600 + Math.random() * 300, hang = 170, drop = 430 + fall * 160;
    const T = slide + hang + drop;
    const d = document.createElement('i');
    d.className = 'drop';
    d.style.left = (c.l + (gx + (Math.random() - 0.5) * 0.03) * em).toFixed(1) + 'px';
    d.style.top = (c.by + (y0 + 0.045 * c.p) * em).toFixed(1) + 'px';
    drops++;
    fx.append(d);
    d.animate([
      { translate: '0 0', scale: '0.4', opacity: 0, easing: 'ease-out' },
      { translate: '0 0', scale: '1', opacity: 1, offset: 0.08, easing: 'cubic-bezier(.45,0,.75,.6)' },
      { translate: `0 ${run.toFixed(3)}em`, scale: '1', opacity: 1, offset: slide / T, easing: 'ease-out' },
      { translate: `0 ${(run + 0.035).toFixed(3)}em`, scale: '0.9 1.45', opacity: 1, offset: (slide + hang) / T, easing: 'cubic-bezier(.5,0,.9,.55)' },
      { translate: `0 ${(run + fall).toFixed(3)}em`, scale: '0.7 1.7', opacity: 0 },
    ], { duration: T }).onfinish = () => { d.remove(); drops--; };
  }

  // A thin forked line from the sky to the letter, and a bloom where it lands.
  function bolt(c: Ch) {
    const tx = c.x, ty = c.by - 0.62 * em;
    const len = (2.1 + Math.random() * 1.1) * em, lean = (Math.random() - 0.5) * 1.6 * em;
    const N = 9, pts: string[] = [];
    let minX = tx, maxX = tx;
    for (let i = 0; i <= N; i++) {
      const u = i / N; // 0 at the sky, 1 at the letter
      const x = tx + lean * (1 - u) + (i && i < N ? (Math.random() - 0.5) * 0.3 * em * (1 - u * 0.6) : 0);
      minX = Math.min(minX, x); maxX = Math.max(maxX, x);
      pts.push(x.toFixed(1) + ',' + (ty - len * (1 - u)).toFixed(1));
    }
    const m = 12, NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'bolt');
    svg.setAttribute('viewBox', `${(minX - m).toFixed(1)} ${(ty - len).toFixed(1)} ${(maxX - minX + m * 2).toFixed(1)} ${(len + m).toFixed(1)}`);
    svg.style.left = (minX - m).toFixed(1) + 'px'; svg.style.top = (ty - len).toFixed(1) + 'px';
    svg.style.width = (maxX - minX + m * 2).toFixed(1) + 'px'; svg.style.height = (len + m).toFixed(1) + 'px';
    for (const cls of ['halo', 'core']) {
      const pl = document.createElementNS(NS, 'polyline');
      pl.setAttribute('class', cls);
      pl.setAttribute('points', pts.join(' '));
      svg.append(pl);
    }
    const zap = document.createElement('i');
    zap.className = 'zap';
    zap.style.left = tx.toFixed(1) + 'px'; zap.style.top = (ty + 0.3 * em).toFixed(1) + 'px';
    fx.append(svg, zap);
    const pulse = [{ opacity: 1 }, { opacity: 0.15, offset: 0.3 }, { opacity: 0.75, offset: 0.48 }, { opacity: 0 }];
    svg.animate(pulse, { duration: 420 }).onfinish = () => svg.remove();
    zap.animate(pulse, { duration: 520 }).onfinish = () => zap.remove();
  }

  function strike() {
    near.length = 0;
    let best: Ch | undefined;
    for (const c of chars) if (c.p > 0.16) { near.push(c); if (!best || c.p > best.p) best = c; }
    if (!best) return;
    for (const c of near) c.f = Math.max(c.f, 0.55 + 0.45 * c.p / best.p);
    bolt(best);
    lastBolt = t; echo = t + 0.2; // the sky's own flash pulses twice, 0.2 s apart
    boltAt = t + 4 + Math.random() * 3.5;
  }

  // One set, one frame. Returns whether anything is still moving.
  function step(list: Ch[], w: Wx, live: boolean, dt: number, mx: number, my: number, gate: number, jolt: boolean) {
    const R2 = (em * 0.8) ** 2, ease = 1 - Math.exp(-dt * 11), out = Math.exp(-dt * 7);
    let busy = false, peak = 0;
    for (const c of list) {
      if (live) {
        const dx = c.x - mx, dy = c.y - my;
        const target = inside ? gate * Math.exp(-(dx * dx + dy * dy) / R2) : 0;
        c.p += (target - c.p) * ease;
        if (c.p < 0.004 && target < 0.004) c.p = 0;
      } else {
        c.p *= out; c.s *= out; c.f *= out;
        if (c.p < 0.01) c.p = 0;
        if (c.s < 0.01) c.s = 0;
      }
      if (w === 'snow' && live) {
        if (c.p > 0.12) c.s = Math.min(1, c.s + c.p * dt * 1.3); // settles in about a second
        else c.s = Math.max(0, c.s - dt * 0.11); // melts over ~9 s
      }
      if (w === 'storm') { c.f *= Math.exp(-dt * 7); if (c.f < 0.01) c.f = 0; }
      if (w === 'rain' && live && c.p > 0.3 && Math.random() < c.p * dt * 2.4) drip(c);

      if (!(c.p || c.s || c.f)) { if (c.on) rest(c); continue; }
      busy = true;
      if (c.p > peak) peak = c.p;
      if (!c.on) { c.on = true; c.el.className = 'ch fx-' + w; }
      put(c, '--p', c.p.toFixed(3));
      if (w === 'sunny') {
        put(c, '--lx', (mx - c.l + PX * em).toFixed(0) + 'px');
        put(c, '--ly', (my - c.top + PY * em).toFixed(0) + 'px');
      } else if (w === 'cloudy') {
        put(c, '--dx', (Math.sin(t * 1.5 + c.i * 0.9) * c.p * 0.034).toFixed(4) + 'em');
        put(c, '--dy', (Math.sin(t * 1.1 + c.i * 1.7) * c.p * 0.02 - c.p * 0.012).toFixed(4) + 'em');
      } else if (w === 'rain') {
        put(c, '--tilt', (c.i % 2 ? 1.6 : -1.3) + 'deg');
      } else if (w === 'snow') {
        put(c, '--s', c.s.toFixed(3));
      } else if (w === 'storm') {
        put(c, '--f', c.f.toFixed(3));
        if (jolt) {
          const a = 0.006 * c.p + 0.03 * c.f;
          put(c, '--jx', ((Math.random() - 0.5) * a).toFixed(4) + 'em');
          put(c, '--jy', ((Math.random() - 0.5) * a * 0.7).toFixed(4) + 'em');
        }
      }
    }
    return { busy, peak };
  }

  function tick(now: number) {
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now; t += dt;
    box = hl.getBoundingClientRect();
    const mx = cx - box.left, my = cy - box.top;
    const gate = Math.min(1, Math.max(0, (now - openAt) / 450));
    jt += dt;
    const jolt = jt > 0.034;
    if (jolt) jt = 0;

    const { busy, peak } = step(chars, wx, true, dt, mx, my, gate, jolt);
    let moving = busy || (inside && gate < 1 && now < openAt + 500);
    for (let i = fading.length - 1; i >= 0; i--) {
      if (step(fading[i].list, fading[i].wx, false, dt, mx, my, 0, jolt).busy) moving = true;
      else fading.splice(i, 1);
    }

    // Sunny: the light itself fades when the pointer leaves, wherever it was. Away from
    // the letters it goes out unseen, so nothing keeps running under a distant pointer.
    const pt = inside && busy && wx === 'sunny' ? 1 : 0;
    presence += (pt - presence) * (1 - Math.exp(-dt * 9));
    if (presence < 0.004 && !pt) presence = 0;
    const a = presence.toFixed(3);
    if (a !== lit) hl.style.setProperty('--a', (lit = a));
    if (presence) moving = true;

    // Cloudy: the mist drifts after the pointer and thins out away from the letters.
    const mt = wx === 'cloudy' ? Math.min(1, peak * 1.5) : 0;
    if (!mistO && mt) { mistX = mx; mistY = my; }
    mistO += (mt - mistO) * (1 - Math.exp(-dt * 5));
    if (mistO < 0.004 && !mt) mistO = 0;
    if (mistO) {
      const k = 1 - Math.exp(-dt * 5);
      mistX += (mx - mistX) * k; mistY += (my - mistY) * k;
      mist.style.translate = `${mistX.toFixed(1)}px ${mistY.toFixed(1)}px`;
      mist.style.opacity = mistO.toFixed(3);
      moving = true;
    }
    mist.classList.toggle('on', mistO > 0);

    // Storm: lightning finds the letters under a resting pointer, a few seconds apart.
    if (wx === 'storm') {
      if (peak > 0.4) { if (!boltAt) boltAt = t + 0.5; if (t > boltAt && t - lastBolt > 3) strike(); }
      else if (peak < 0.05) boltAt = 0;
      if (echo && t > echo) { echo = 0; for (const c of near) if (c.on) c.f = Math.max(c.f, 0.6); }
    }

    raf = moving ? requestAnimationFrame(tick) : 0;
  }
  const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };

  // --- Wiring ------------------------------------------------------------------------
  hero.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    cx = e.clientX; cy = e.clientY; inside = true;
    if (raf) return;
    // Asleep: only a pointer near the headline is worth a frame.
    const m = em * 1.8, b = reach.get(chars), x = cx - box.left, y = cy - box.top;
    if (!b || (x > b[0] - m && x < b[2] + m && y > b[1] - m && y < b[3] + m)) wake();
  }, { passive: true });
  hero.addEventListener('pointerleave', () => { inside = false; });
  // The sky strikes on a click (weather.ts); the letters under the pointer take the same bolt.
  hero.addEventListener('pointerdown', (e) => {
    if (wx === 'storm' && e.pointerType !== 'touch' && !(e.target as Element).closest('button, a') && t - lastBolt > 0.6) strike();
  });
  // Scrolling moves the headline under a pointer that is not moving.
  addEventListener('scroll', () => { if (!raf) box = hl.getBoundingClientRect(); }, { passive: true });

  new MutationObserver(() => {
    const next = wxNow();
    if (next === wx) return;
    if (chars.some((c) => c.on)) fading.push({ wx, list: chars });
    wx = next; chars = sets.get(wx) || sets.get('sunny') || [];
    const i = fading.findIndex((f) => f.list === chars); // back before it had faded
    if (i >= 0) { fading.splice(i, 1); chars.forEach(rest); }
    boltAt = 0; echo = 0;
    // Drops still on strokes that are leaving go with them (finish() runs their removal).
    fx.querySelectorAll('.drop').forEach((d) => d.getAnimations().forEach((an) => an.finish()));
    openAt = performance.now() + 950; // the new lines are still rising
    wake();
  }).observe(root, { attributes: true, attributeFilter: ['data-wx'] });

  new ResizeObserver(measure).observe(hl);
  measure();
}
