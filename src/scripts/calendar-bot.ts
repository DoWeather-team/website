import { gsap } from 'gsap';

// The planner robot: a small cursor-shaped bot that re-plans the demo week whenever the
// demo weather changes (html[data-wx], driven by the hero engine). Every weather has a short
// script (3–4 steps, well inside the 10 s weather cycle) that starts from the board as it is
// and explains each edit in a caption. Purely decorative (aria-hidden layer); every window it
// touches keeps its .sr-only time in sync, and every placement goes through one validity check:
// windows inside 6–22, no overlaps, never an outdoor plan under rain.

type Act = 'run' | 'bike' | 'hike' | 'photo' | 'sea' | 'dog' | 'rain';
type Plan = Exclude<Act, 'rain'>;
type Wx = 'sunny' | 'cloudy' | 'rain' | 'snow' | 'storm';
interface Slot { el: HTMLElement; a: Act; s: number; e: number; extra?: boolean }
interface Day { i: number; track: HTMLElement; slots: Slot[]; base: { a: Act; s: number; e: number }[] }
type Key =
  | 'rain' | 'rainMove' | 'rainDrop' | 'rainDog'
  | 'storm' | 'stormCancel' | 'stormShort'
  | 'snowBike' | 'snowHike' | 'snowCold' | 'snowRun'
  | 'cloudyPhoto' | 'cloudySea'
  | 'sunBack' | 'sunOk' | 'clear' | 'update';
interface Strings { say: Record<Key, string>; acts: Record<Act, string> }

const START = 6;
const END = 22;
const GAP = 0.5; // hours kept free between a plan and anything else
const MAX_PER_DAY = 3;

// Plausible duration and time range per activity.
const RULES: Record<Plan, { min: number; max: number; lo: number; hi: number }> = {
  run: { min: 1.5, max: 2.5, lo: 6, hi: 21 },
  bike: { min: 2, max: 3.5, lo: 7, hi: 20.5 },
  hike: { min: 3, max: 5.5, lo: 7, hi: 18.5 },
  photo: { min: 1.5, max: 2.5, lo: 6, hi: 21.5 },
  sea: { min: 3, max: 6.5, lo: 9, hi: 19 },
  dog: { min: 1, max: 2.5, lo: 6, hi: 22 },
};
// Which day the robot looks at first: today, then the rest of the week.
const ORDER = [0, 2, 4, 5, 6, 3, 1];

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const half = (h: number) => Math.round(h * 2) / 2;
const pct = (h: number) => `${(((h - START) / (END - START)) * 100).toFixed(3)}%`;
const fmt24 = (h: number) => `${Math.floor(h)}:${h % 1 ? '30' : '00'}`;
const overlaps = (a: { s: number; e: number }, b: { s: number; e: number }) => a.s < b.e && b.s < a.e;

export function start(board: HTMLElement) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const layer = board.querySelector<HTMLElement>('.bot-layer');
  const bot = board.querySelector<HTMLElement>('.bot');
  const body = board.querySelector<HTMLElement>('.bot-b');
  const bubble = board.querySelector<HTMLElement>('.bot-say');
  const protos = board.querySelector<HTMLTemplateElement>('template.protos');
  if (!layer || !bot || !body || !bubble || !protos) return;

  const str: Strings = JSON.parse(board.dataset.bot || '{}');
  const en = document.documentElement.lang.startsWith('en');
  const clock = (h: number) => {
    if (!en) return fmt24(h);
    const hh = Math.floor(h);
    return `${hh % 12 || 12}${h % 1 ? ':30' : ''} ${hh < 12 ? 'am' : 'pm'}`;
  };
  const line = (k: Key, o: { a?: Act; t?: number; r?: { s: number; e: number } } = {}) =>
    str.say[k]
      .replace('{a}', o.a ? str.acts[o.a] : '')
      .replace('{t}', o.t == null ? '' : clock(o.t))
      .replace('{r}', o.r ? `${clock(o.r.s)}–${clock(o.r.e)}` : '');
  const horizontal = matchMedia('(max-width: 720px)');

  const days: Day[] = [...board.querySelectorAll<HTMLElement>('.week .track')].map((track, i) => {
    const slots = [...track.querySelectorAll<HTMLElement>('.slot')].map((el) => ({
      el, a: el.dataset.a as Act, s: Number(el.dataset.s), e: Number(el.dataset.e),
    }));
    return { i, track, slots, base: slots.map(({ a, s, e }) => ({ a, s, e })) };
  });
  const byOrder = ORDER.map((i) => days[i]).filter(Boolean);

  // ---- the plan model -------------------------------------------------------------

  /** One rule for every placement: inside the day, inside the activity's hours, no overlaps,
   *  no plan under rain, and a half-hour breather around every plan. */
  function fits(day: Day, a: Act, s: number, e: number, ignore: Slot[] = []) {
    if (s < START || e > END || e - s < 1) return false;
    if (a !== 'rain' && (s < RULES[a].lo || e > RULES[a].hi)) return false;
    return day.slots.every((o) => {
      if (ignore.includes(o)) return true;
      const gap = a === 'rain' && o.a === 'rain' ? 0 : GAP;
      return s >= o.e + gap || e + gap <= o.s;
    });
  }
  /** Start of a `len`-hour window nearest to `want`, optionally only at/after `after`. */
  function nearest(day: Day, a: Act, len: number, want: number, ignore: Slot[] = [], after = START) {
    let best: number | undefined;
    for (let s = Math.max(START, after); s + len <= END; s += 0.5) {
      if (fits(day, a, s, s + len, ignore) && (best == null || Math.abs(s - want) < Math.abs(best - want))) best = s;
    }
    return best;
  }
  const mine = (d: Day) => d.slots.filter((x) => x.a !== 'rain');
  const find = (a: Plan, where = byOrder) => {
    for (const d of where) { const x = d.slots.find((o) => o.a === a); if (x) return { d, x }; }
    return undefined;
  };
  const count = (a: Act) => days.reduce((n, d) => n + d.slots.filter((o) => o.a === a).length, 0);

  function paint(sl: Slot, s: number, e: number) {
    sl.el.style.setProperty('--s', pct(s));
    sl.el.style.setProperty('--e', pct(Math.max(s, e)));
    const tm = sl.el.querySelector('.tm');
    if (tm) tm.textContent = `${fmt24(half(s))}–${fmt24(half(e))}`;
  }
  function commit(sl: Slot, s: number, e: number) {
    sl.s = s; sl.e = e;
    paint(sl, s, e);
    sl.el.dataset.s = String(s); sl.el.dataset.e = String(e);
    const sr = sl.el.querySelector('.sr-only');
    if (sr) sr.textContent = `${fmt24(s)}–${fmt24(e)}`;
  }
  function create(day: Day, a: Act, s: number, e: number): Slot {
    const el = (protos!.content.querySelector(`[data-a="${a}"]`) as HTMLElement).cloneNode(true) as HTMLElement;
    const sl: Slot = { el, a, s, e: s };
    commit(sl, s, e); // model and .sr-only hold the final window; the paint below draws it in
    paint(sl, s, s);
    day.track.append(el);
    day.slots.push(sl);
    return sl;
  }
  function remove(day: Day, sl: Slot) {
    const k = day.slots.indexOf(sl);
    if (k >= 0) day.slots.splice(k, 1);
    sl.el.remove();
  }

  // ---- tweens we own, so the loop can pause (and hurry) without the global timeline ---

  const owned = new Set<gsap.core.Animation>();
  let running = false;
  let speed = 1;
  function own(anim: gsap.core.Animation) {
    owned.add(anim);
    anim.timeScale(speed);
    if (!running) anim.pause();
  }
  function tween(target: object, vars: gsap.TweenVars) {
    return new Promise<void>((res) => {
      const tw = gsap.to(target, { ...vars, onComplete: () => { owned.delete(tw); res(); } });
      own(tw);
    });
  }
  function wait(sec: number) {
    return new Promise<void>((res) => {
      const dc = gsap.delayedCall(sec, () => { owned.delete(dc); res(); });
      own(dc);
    });
  }
  function setSpeed(v: number) {
    speed = v;
    owned.forEach((a) => a.timeScale(v));
  }

  // ---- the robot ------------------------------------------------------------------

  const pos = { x: 0, y: 0 };
  const pose = { rot: 0, sc: 1 };
  let sayX = NaN;
  let flipY = false;
  let sayW = 0;

  function place(x: number, y: number) {
    pos.x = x; pos.y = y;
    bot!.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    // Caption sits right of the robot; near the right edge it swings left, and it is
    // always kept inside the board (no clipping, no page overflow on narrow screens).
    const W = layer!.clientWidth;
    let left = x + 24 + sayW > W - 4 ? -sayW - 8 : 22;
    left = Math.round(clamp(left, 4 - x, W - 4 - x - sayW));
    if (left !== sayX) bubble!.style.left = `${(sayX = left)}px`;
    const fy = y + 70 > layer!.clientHeight;
    if (fy !== flipY) bot!.classList.toggle('fy', (flipY = fy));
  }
  const render = () => { body!.style.transform = `rotate(${pose.rot.toFixed(2)}deg) scale(${pose.sc.toFixed(3)})`; };

  let said = '';
  function say(text: string) {
    if (text === said) return;
    said = text;
    bubble!.textContent = text;
    bubble!.classList.add('on');
    sayW = bubble!.offsetWidth;
    place(pos.x, pos.y);
  }
  function hush() { said = ''; bubble!.classList.remove('on'); }

  /** Point of a window in layer coordinates: its start edge, end edge or a grip inside it. */
  function anchor(el: HTMLElement, at: 'start' | 'end' | 'grip') {
    const L = layer!.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    if (horizontal.matches) {
      const y = r.top + r.height * 0.55 - L.top;
      if (at === 'start') return { x: r.left - L.left + 1, y };
      if (at === 'end') return { x: r.right - L.left - 2, y };
      return { x: r.left + Math.min(r.width * 0.5, 14) - L.left, y };
    }
    const x = r.left + r.width * 0.62 - L.left;
    if (at === 'start') return { x, y: r.top - L.top + 1 };
    if (at === 'end') return { x, y: r.bottom - L.top - 2 };
    return { x, y: r.top + Math.min(r.height * 0.5, 16) - L.top };
  }
  /** Where hour `h` sits on a day's track (for drawing a new window). */
  function hourPoint(day: Day, h: number) {
    const L = layer!.getBoundingClientRect();
    const r = day.track.getBoundingClientRect();
    const f = (h - START) / (END - START);
    return horizontal.matches
      ? { x: r.left + r.width * f - L.left + 1, y: r.top + r.height * 0.55 - L.top }
      : { x: r.left + r.width * 0.62 - L.left, y: r.top + r.height * f - L.top + 1 };
  }

  /** Fly along a curved (quadratic) path, leaning into the motion. */
  async function fly(to: { x: number; y: number }) {
    const x0 = pos.x, y0 = pos.y;
    const dx = to.x - x0, dy = to.y - y0;
    const d = Math.hypot(dx, dy);
    if (d < 3) { place(to.x, to.y); return; }
    const bend = Math.min(110, d * 0.3) * (dx >= 0 ? -1 : 1); // always arcs over the top
    const cx = x0 + dx / 2 - (dy / d) * bend;
    const cy = y0 + dy / 2 + (dx / d) * bend - Math.min(60, d * 0.15);
    const dur = 0.4 + Math.min(0.45, d / 1200);
    const o = { t: 0 };
    bot!.classList.add('fly');
    await tween(o, {
      t: 1, duration: dur, ease: 'power2.inOut',
      onUpdate: () => {
        const t = o.t, u = 1 - t;
        place(u * u * x0 + 2 * u * t * cx + t * t * to.x, u * u * y0 + 2 * u * t * cy + t * t * to.y);
        const vx = (2 * u * (cx - x0) + 2 * t * (to.x - cx)) / dur; // px per second, roughly
        pose.rot += (clamp(vx / 45, -16, 16) * Math.sin(Math.PI * t) - pose.rot) * 0.25;
        render();
      },
    });
    bot!.classList.remove('fly');
    await tween(pose, { rot: 0, duration: 0.15, ease: 'back.out(2)', onUpdate: render });
  }
  async function grab(sl: Slot) {
    sl.el.classList.add('live', 'held');
    bot!.classList.add('grab');
    await tween(pose, { sc: 0.86, duration: 0.1, ease: 'power2.in', onUpdate: render });
    await tween(pose, { sc: 1, duration: 0.2, ease: 'back.out(3)', onUpdate: render });
  }
  function letGo(sl?: Slot) {
    sl?.el.classList.remove('held');
    bot!.classList.remove('grab');
  }

  /** Tween a window's hours while the robot holds one of its edges (or a grip). */
  async function drag(sl: Slot, s: number, e: number, at: 'start' | 'end' | 'grip', text: (o: { s: number; e: number }) => string, from = { s: sl.s, e: sl.e }) {
    const p = anchor(sl.el, at);
    const L = layer!.getBoundingClientRect();
    const r = sl.el.getBoundingClientRect();
    const off = { x: p.x - (r.left - L.left), y: p.y - (r.top - L.top) };
    const o = { ...from };
    const dist = Math.abs(s - o.s) + Math.abs(e - o.e);
    await tween(o, {
      s, e, duration: 0.45 + Math.min(0.45, dist * 0.05), ease: 'power2.inOut',
      onUpdate: () => {
        paint(sl, o.s, o.e);
        say(text(o));
        const Lr = layer!.getBoundingClientRect();
        const rr = sl.el.getBoundingClientRect();
        if (at === 'grip') place(rr.left - Lr.left + off.x, rr.top - Lr.top + off.y);
        else { const q = anchor(sl.el, at); place(q.x, q.y); }
      },
    });
    commit(sl, s, e);
  }

  // ---- steps (each one edit, with the caption that explains it) --------------------

  /** Move or resize a window to [s, e]. */
  async function edit(x: Slot, s: number, e: number, text: string) {
    const at = s === x.s ? 'end' : 'grip';
    await fly(anchor(x.el, at));
    await grab(x);
    say(text);
    await drag(x, s, e, at, () => text);
    letGo(x);
  }
  /** Draw a new window in, from its start edge. */
  async function add(d: Day, a: Act, s: number, e: number, text: string) {
    await fly(hourPoint(d, s));
    say(text);
    const sl = create(d, a, s, e);
    sl.el.classList.add('held');
    bot!.classList.add('grab');
    if (a === 'rain') { sl.extra = true; sl.el.style.zIndex = '1'; }
    await drag(sl, s, e, 'end', () => text, { s, e: s });
    letGo(sl);
    return sl;
  }
  /** Collapse and remove windows (the robot holds the first one). */
  async function drop(d: Day, xs: Slot[], text: string, held = true) {
    if (!xs.length) return;
    await fly(anchor(xs[0].el, 'grip'));
    if (held) await grab(xs[0]);
    say(text);
    await Promise.all(xs.map(async (x) => {
      const o = { s: x.s, e: x.e };
      const mid = (x.s + x.e) / 2;
      gsap.set(x.el, { opacity: 1 });
      await Promise.all([
        tween(o, { s: mid, e: mid, duration: 0.42, ease: 'power3.in', onUpdate: () => paint(x, o.s, o.e) }),
        tween(x.el, { opacity: 0, duration: 0.38, ease: 'power1.in' }),
      ]);
      remove(d, x);
    }));
    letGo();
  }
  /** Hover over a window without changing it (a "confirmed" tap). */
  async function confirm(x: Slot, text: string) {
    await fly(anchor(x.el, 'grip'));
    say(text);
    await grab(x);
    await wait(0.35);
    letGo(x);
  }

  /** The forecast bands this robot added (the weekly rain on Tue/Thu is the base forecast). */
  const bands = () => days.flatMap((d) => d.slots.filter((x) => x.extra).map((x) => ({ d, x })));
  const clearBands = (k: Key) => () => {
    const b = bands();
    if (!b.length) return Promise.resolve(false);
    return (async () => {
      for (const { d, x } of b) await drop(d, [x], line(k), false);
      return true;
    })();
  };
  /** A hatched band of `len` hours around plan x on its day (never over other rain). */
  function bandAround(d: Day, x: Slot, len: number, want?: number) {
    const rains = d.slots.filter((o) => o.a === 'rain');
    const ok = (s: number) => s >= START && s + len <= END && overlaps({ s, e: s + len }, x) && rains.every((o) => !overlaps({ s, e: s + len }, o));
    const pref = want ?? half(x.s - 1);
    for (let k = 0; k <= 32; k++) {
      for (const s of [pref + k / 2, pref - k / 2]) if (ok(s)) return { s, e: s + len };
    }
    return undefined;
  }

  /** A step returns false when it had nothing to do. `keep` steps resolve what the step
   *  before them broke (a plan under new rain), so they run even when the weather moves on. */
  type Step = (() => Promise<boolean | void>) & { keep?: boolean };
  const keep = (f: Step): Step => Object.assign(f, { keep: true });

  // rain: a band lands on today's first outdoor plan; the plan moves to the nearest dry
  // window (else drops); a short dog walk goes in between showers.
  function rainScript(): Step[] {
    const hit = byOrder.flatMap((d) => mine(d).sort((p, q) => p.s - q.s).map((x) => ({ d, x })))
      .find(({ d, x }) => bandAround(d, x, 4));
    if (!hit) return [];
    const { d, x } = hit;
    const r = bandAround(d, x, 4)!;
    return [
      clearBands('update'),
      () => add(d, 'rain', r.s, r.e, line('rain', { r })),
      keep(async () => {
        const wet = mine(d).filter((o) => overlaps(o, { s: r.s - GAP, e: r.e + GAP }));
        const target = wet.includes(x) ? x : wet[0];
        if (!target) return false;
        const len = target.e - target.s;
        let s = nearest(d, target.a, len, r.e + GAP, [target], r.e);
        if (s == null) s = nearest(d, target.a, len, target.s, [target]);
        if (s != null) await edit(target, s, s + len, line('rainMove', { a: target.a, t: s }));
        else await drop(d, [target], line('rainDrop', { a: target.a }));
        // Anything else still under the band moves to a dry window too, or goes.
        for (const o of mine(d).filter((q) => overlaps(q, { s: r.s - GAP, e: r.e + GAP }))) {
          const l = o.e - o.s;
          const s2 = nearest(d, o.a, l, o.s, [o]);
          if (s2 != null) await edit(o, s2, s2 + l, line('rainMove', { a: o.a, t: s2 }));
          else await drop(d, [o], line('rainDrop', { a: o.a }));
        }
        return true;
      }),
      async () => {
        if (mine(d).some((o) => o.a === 'dog') || mine(d).length >= MAX_PER_DAY) return false;
        const s = nearest(d, 'dog', 1, r.e + 1, [], r.e);
        if (s == null) return false;
        await add(d, 'dog', s, s + 1, line('rainDog', { a: 'dog', t: s }));
        return true;
      },
    ];
  }

  // storm: a band over the afternoon (14–17 when a plan sits there); plans under it are
  // cancelled, not moved; the dog walk is kept short.
  function stormScript(): Step[] {
    const want = { s: 14, e: 17 };
    const pool = byOrder.flatMap((d) => mine(d).filter((o) => o.a !== 'dog').map((x) => ({ d, x })));
    const prio: Plan[] = ['hike', 'sea', 'bike', 'run', 'photo'];
    pool.sort((p, q) => Number(overlaps(q.x, want)) - Number(overlaps(p.x, want)) || prio.indexOf(p.x.a as Plan) - prio.indexOf(q.x.a as Plan));
    const hit = pool.find(({ d, x }) => bandAround(d, x, 3, overlaps(x, want) ? 14 : undefined));
    if (!hit) return [];
    const { d, x } = hit;
    const r = bandAround(d, x, 3, overlaps(x, want) ? 14 : undefined)!;
    return [
      clearBands('update'),
      () => add(d, 'rain', r.s, r.e, line('storm', { r })),
      keep(async () => {
        const wet = mine(d).filter((o) => overlaps(o, { s: r.s - GAP, e: r.e + GAP }));
        if (!wet.length) return false;
        const list = wet.includes(x) ? [x, ...wet.filter((o) => o !== x)] : wet;
        await drop(d, list, line('stormCancel', { a: list[0].a, r }));
        return true;
      }),
      async () => {
        const dog = find('dog', [d, ...byOrder.filter((o) => o !== d)]);
        if (dog && dog.x.e - dog.x.s > 1) {
          await edit(dog.x, dog.x.s, dog.x.s + 1, line('stormShort', { a: 'dog', t: dog.x.s }));
          return true;
        }
        if (dog || mine(d).length >= MAX_PER_DAY) return false;
        const s = nearest(d, 'dog', 1, 19);
        if (s == null) return false;
        await add(d, 'dog', s, s + 1, line('stormShort', { a: 'dog', t: s }));
        return true;
      },
    ];
  }

  // snow: icy roads cancel the bike; the hike gets shorter and moves to the warm midday;
  // the sea day goes (or the run moves out of the icy morning).
  function snowScript(): Step[] {
    return [
      clearBands('update'),
      async () => {
        const b = find('bike');
        if (!b) return false;
        await drop(b.d, [b.x], line('snowBike', { a: 'bike' }));
        return true;
      },
      async () => {
        const h = find('hike');
        if (!h) return false;
        const len = Math.min(3, h.x.e - h.x.s);
        const s = nearest(h.d, 'hike', len, 11, [h.x], 10);
        if (s == null || (s === h.x.s && len === h.x.e - h.x.s)) return false;
        await edit(h.x, s, s + len, line('snowHike', { a: 'hike', t: s }));
        return true;
      },
      async () => {
        const sea = find('sea');
        if (sea) { await drop(sea.d, [sea.x], line('snowCold', { a: 'sea' })); return true; }
        const run = find('run');
        if (!run || run.x.s >= 11) return false;
        const len = run.x.e - run.x.s;
        const s = nearest(run.d, 'run', len, 12, [run.x], 11);
        if (s == null) return false;
        await edit(run.x, s, s + len, line('snowRun', { a: 'run', t: s }));
        return true;
      },
    ];
  }

  // cloudy: rain bands go; soft light makes a photo window; not enough sun for the sea.
  function cloudyScript(): Step[] {
    return [
      clearBands('clear'),
      async () => {
        if (count('photo') >= 2) return false;
        // The day whose free window sits closest to mid-morning soft light.
        let best: { d: Day; s: number } | undefined;
        for (const d of byOrder) {
          if (mine(d).length >= MAX_PER_DAY || mine(d).some((o) => o.a === 'photo')) continue;
          const s = nearest(d, 'photo', 2, 10);
          if (s != null && (!best || Math.abs(s - 10) < Math.abs(best.s - 10))) best = { d, s };
        }
        if (!best) return false;
        await add(best.d, 'photo', best.s, best.s + 2, line('cloudyPhoto', { a: 'photo', t: best.s }));
        return true;
      },
      async () => {
        const sea = find('sea');
        if (!sea) return false;
        await drop(sea.d, [sea.x], line('cloudySea', { a: 'sea' }));
        return true;
      },
    ];
  }

  // sunny: the base plan comes back (the best windows light up again), up to three at once.
  function sunnyScript(): Step[] {
    const back = () => {
      for (const d of byOrder) {
        if (mine(d).length >= MAX_PER_DAY) continue;
        for (const b of d.base) {
          if (b.a === 'rain' || mine(d).some((o) => o.a === b.a)) continue;
          const len = b.e - b.s;
          const s = fits(d, b.a, b.s, b.e) ? b.s : nearest(d, b.a, len, b.s);
          if (s != null) return { d, a: b.a, s, e: s + len };
        }
      }
      return undefined;
    };
    let restored = 0;
    const restore: Step = async () => {
      const m = back();
      if (!m) return false;
      restored++;
      await add(m.d, m.a, m.s, m.e, line('sunBack', { a: m.a, t: m.s }));
      return true;
    };
    return [
      clearBands('clear'),
      restore,
      restore,
      async () => {
        if (restored && back()) return restore();
        if (restored) return false;
        const first = byOrder.map((d) => mine(d)[0]).find(Boolean);
        if (!first) return false;
        await confirm(first, line('sunOk'));
        return true;
      },
    ];
  }

  const scripts: Record<Wx, () => Step[]> = {
    sunny: sunnyScript, cloudy: cloudyScript, rain: rainScript, snow: snowScript, storm: stormScript,
  };

  // ---- the loop: follow the demo weather ------------------------------------------

  const html = document.documentElement;
  const current = (): Wx => {
    const w = html.dataset.wx as Wx | undefined;
    return w && w in scripts ? w : 'sunny';
  };
  let wanted = current();
  // Weather changed mid-script: finish the current step quickly, then start over.
  new MutationObserver(() => {
    const w = current();
    if (w === wanted) return;
    wanted = w;
    setSpeed(3);
  }).observe(html, { attributes: true, attributeFilter: ['data-wx'] });

  async function loop() {
    // Let the scroll reveal finish first (rows fade up and the windows grow in).
    const lis = board.querySelectorAll<HTMLElement>('.week > li');
    const settled = () => [...lis].every((li) => getComputedStyle(li).opacity === '1' && !gsap.isTweening(li));
    while (!settled()) await wait(0.3);
    await wait(0.4);
    bot!.hidden = false;
    place(layer!.clientWidth + 40, -30);
    let done: Wx | undefined;
    for (;;) {
      if (wanted === done) { await wait(0.25); continue; }
      const wx = (done = wanted);
      setSpeed(1);
      for (const step of scripts[wx]()) {
        if (wanted !== wx && !step.keep) break;
        const acted = await step();
        if (acted !== false) { await wait(0.25); hush(); }
      }
      hush();
    }
  }

  // ---- run only while the board is on screen and the tab is visible -----------------

  let seen = false;
  let inView = false;
  function sync() {
    const go = inView && !document.hidden;
    if (go === running) return;
    running = go;
    board.classList.toggle('bot-off', !go);
    owned.forEach((a) => (go ? a.resume() : a.pause()));
    if (go && !seen) { seen = true; loop(); }
  }
  board.classList.add('bot-off');
  new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; sync(); }, { rootMargin: '-12% 0px -12% 0px' }).observe(board);
  document.addEventListener('visibilitychange', sync);
}
