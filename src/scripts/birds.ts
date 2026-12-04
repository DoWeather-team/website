// Birds crossing the clear sky. Only on a sunny demo sky (dawn, day, sunset; never at night),
// in small flocks of one of three kinds that fly differently:
//   swift : quick shallow beats, short glides, a restless line
//   dove  : steady beats in bursts, a loose cluster
//   gull  : slow deep beats, long glides on bowed wings, alone or in pairs, higher up
// Each bird is a tiny 3D model (body axis plus two jointed wings) seen from slightly below,
// so the near and far wing separate as they beat and the silhouette changes through the
// stroke. The body bobs against the wings, far birds are smaller, slower and hazed into the
// sky. A pointer that comes close makes them veer and beat harder. When the weather turns
// they keep going and leave; nothing pops. Off under reduced motion; frozen while the demo
// weather is paused.

type Kind = { hz: [number, number]; span: number; chord: number; sweep: number; amp: number; bow: number;
  flap: [number, number]; glide: [number, number]; speed: number; count: [number, number]; band: [number, number];
  wander: number; loose: number; v: number };

export const KINDS: Record<'swift' | 'dove' | 'gull', Kind> = {
  swift: { hz: [7, 9], span: 15, chord: 0.42, sweep: 0.55, amp: 0.55, bow: 0.05, flap: [0.35, 0.8], glide: [0.4, 1.1], speed: 1.25, count: [4, 7], band: [0.12, 0.42], wander: 1, loose: 34, v: 0 },
  dove: { hz: [4.6, 5.6], span: 18, chord: 0.52, sweep: 0.2, amp: 0.8, bow: 0.02, flap: [0.9, 1.8], glide: [0.35, 0.8], speed: 1, count: [3, 6], band: [0.18, 0.48], wander: 0.4, loose: 26, v: 0 },
  gull: { hz: [2.4, 3], span: 26, chord: 0.38, sweep: 0.35, amp: 0.7, bow: 0.32, flap: [0.7, 1.4], glide: [1.6, 3.2], speed: 0.8, count: [1, 3], band: [0.08, 0.3], wander: 0.25, loose: 60, v: 1 },
};

export type Bird = {
  k: Kind; x: number; y: number; ox: number; oy: number; z: number; // z: depth scale 0.45..1
  hz: number; ph: number; g: number; mode: 0 | 1; until: number; // mode 1 = flapping
  yaw: number; seed: number; fright: number; vx: number; vy: number; pt?: number; col: string;
};
type Flock = { dir: 1 | -1; x: number; y: number; vy: number; speed: number; t: number; birds: Bird[] };

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const E = 0.35; // view elevation: we look up at them a little

// Wing point at span fraction u, projected to screen offsets (before scale).
export function wing(b: Bird, s: 1 | -1, L: number, th: number, lag: number, u: number, edge: number): [number, number] {
  const k = b.k;
  const ang = th + lag * Math.pow(u, 1.4);
  const r = L * u;
  // Gulls hold the arm up and the hand down: an M even in a glide.
  const kink = k.bow * Math.sin(Math.PI * Math.min(1, u / 0.5)) - k.bow * Math.max(0, u - 0.5) * 1.6;
  const yy = r * Math.sin(ang) + L * kink * 0.35;
  const zz = s * r * Math.cos(ang);
  const c = L * k.chord;
  const xx = edge > 0 ? c * 0.38 * (1 - u * 0.85) - k.sweep * L * u * u * 0.5 : -c * (0.62 * (1 - u) + 0.1) - k.sweep * L * u * u * 0.62;
  // yaw about the vertical axis, then look up at elevation E
  const X = xx * Math.cos(b.yaw) + zz * Math.sin(b.yaw);
  const Z = -xx * Math.sin(b.yaw) + zz * Math.cos(b.yaw);
  return [X, -yy * Math.cos(E) + Z * Math.sin(E)];
}

export function drawBird(ctx: CanvasRenderingContext2D, b: Bird, dir: number, unit: number) {
  const s = b.z * unit;
  const L = b.k.span;
  // Beat: root swings, the hand lags behind it; the wing shortens on the upstroke.
  const up = Math.cos(b.ph);
  const flapTh = 0.12 + b.k.amp * Math.sin(b.ph);
  const th = flapTh * b.g + 0.1 * (1 - b.g);
  const lag = (-0.55 * up) * b.g + 0.04 * (1 - b.g);
  const Le = L * (1 - 0.22 * Math.max(0, up) * b.g);
  const bob = -Math.sin(b.ph) * 0.9 * b.g; // body moves against the wings
  const pitch = (b.pt || 0) * dir; // nose follows the climb or the dive

  ctx.save();
  ctx.translate(b.x, b.y + bob * s);
  ctx.rotate(pitch);
  ctx.scale(s * dir, s);
  ctx.fillStyle = b.col;
  ctx.beginPath();
  // far wing first, then body, then near wing, as one silhouette
  for (const side of [-1, 1] as const) {
    const N = 6;
    const lead: [number, number][] = [], trail: [number, number][] = [];
    for (let i = 0; i <= N; i++) {
      lead.push(wing(b, side, Le, th, lag, i / N, 1));
      trail.push(wing(b, side, Le, th, lag, i / N, -1));
    }
    ctx.moveTo(lead[0][0], lead[0][1]);
    for (let i = 1; i <= N; i++) {
      const [a, c] = [lead[i - 1], lead[i]];
      ctx.quadraticCurveTo(a[0], a[1], (a[0] + c[0]) / 2, (a[1] + c[1]) / 2);
    }
    ctx.lineTo(lead[N][0], lead[N][1]);
    for (let i = N; i >= 1; i--) {
      const [a, c] = [trail[i], trail[i - 1]];
      ctx.quadraticCurveTo(a[0], a[1], (a[0] + c[0]) / 2, (a[1] + c[1]) / 2);
    }
    ctx.lineTo(trail[0][0], trail[0][1]);
    ctx.closePath();
  }
  ctx.fill();
  // body: head forward, tapered tail behind, foreshortened by yaw
  const fx = Math.cos(b.yaw);
  ctx.beginPath();
  ctx.ellipse(L * 0.02 * fx, 0, L * 0.3 * Math.max(0.45, Math.abs(fx)), L * 0.085, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(L * 0.3 * fx, -L * 0.02, L * 0.075, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  const tl = L * (b.k === KINDS.swift ? 0.5 : 0.36) * fx;
  ctx.moveTo(-L * 0.18 * fx, -L * 0.05);
  ctx.lineTo(-tl, -L * (b.k === KINDS.swift ? 0.09 : 0.06));
  ctx.lineTo(-tl * (b.k === KINDS.swift ? 0.82 : 1), 0);
  ctx.lineTo(-tl, L * 0.07);
  ctx.lineTo(-L * 0.18 * fx, L * 0.06);
  ctx.fill();
  ctx.restore();
}

export function startBirds() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const hero = document.querySelector<HTMLElement>('.hero');
  const canvas = hero?.querySelector<HTMLCanvasElement>('canvas.birds');
  const ctx = canvas?.getContext('2d');
  if (!hero || !canvas || !ctx) return;
  const root = document.documentElement;
  const toggle = document.querySelector<HTMLElement>('[data-wx-toggle]');

  let W = 0, H = 0, unit = 1;
  const size = () => {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = r.width; H = r.height; unit = Math.max(0.7, Math.min(1.25, W / 1280));
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  size();
  new ResizeObserver(size).observe(canvas);

  const clear = () => (root.dataset.wx || 'sunny') === 'sunny' && root.dataset.sky !== 'night';
  let paused = !!toggle?.hasAttribute('data-paused');
  let visible = true, raf = 0, last = 0, t = 0, nextFlock = 0;
  const flocks: Flock[] = [];
  let px = -1e4, py = -1e4;

  // Sky colour for atmospheric haze, read once per flock (the sky transitions slowly).
  const probe = document.createElement('canvas').getContext('2d')!;
  const rgb = (css: string): [number, number, number] => {
    probe.fillStyle = '#000'; probe.fillStyle = css.trim() || '#5aa9ff';
    const s = probe.fillStyle;
    if (s.startsWith('#')) return [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
    const m = s.match(/[\d.]+/g) || ['90', '169', '255'];
    return [+m[0], +m[1], +m[2]];
  };

  function spawn() {
    const names = Object.keys(KINDS) as (keyof typeof KINDS)[];
    const name = names[Math.random() < 0.2 ? 2 : Math.random() < 0.55 ? 0 : 1];
    const k = KINDS[name];
    const dir: 1 | -1 = Math.random() < 0.6 ? 1 : -1;
    const n = Math.round(rnd(k.count[0], k.count[1]));
    const depth = rnd(0.6, 1); // the flock's distance; birds vary around it
    const sky = rgb(getComputedStyle(hero!).getPropertyValue('--sky'));
    const ink: [number, number, number] = root.dataset.sky === 'day' || !root.dataset.sky ? [24, 32, 44] : [44, 30, 34];
    const f: Flock = { dir, x: dir > 0 ? -80 : W + 80, y: H * rnd(k.band[0], k.band[1]), vy: rnd(-6, 6), speed: rnd(0.9, 1.1), t: 0, birds: [] };
    const vee = name !== 'swift' && n >= 4 && Math.random() < 0.35;
    for (let i = 0; i < n; i++) {
      const z = Math.max(0.42, Math.min(1, depth + rnd(-0.08, 0.08)));
      const haze = 0.18 + 0.6 * (1 - z) + (k.v ? 0.08 : 0);
      const c = ink.map((v, j) => Math.round(v + (sky[j] - v) * haze));
      // Offsets behind the leader: a shallow V for steadier fliers, or a loose cluster where
      // no bird sits on another (a wingspan and a bit of air between them).
      const side = i % 2 ? 1 : -1, rank = Math.ceil(i / 2);
      let ox = 0, oy = 0;
      if (vee) { ox = -rank * 2.4 * k.span * z; oy = side * rank * 1.4 * k.span * z; }
      else if (i) {
        const gap = 2.6 * k.span * z;
        for (let tries = 0; tries < 40; tries++) {
          ox = rnd(-k.loose * 1.6, k.loose * 0.5) * z - i * 4;
          oy = rnd(-k.loose, k.loose) * 0.7 * z;
          if (f.birds.every((o) => Math.hypot(o.ox / unit - ox, o.oy / unit - oy) > gap)) break;
        }
      }
      f.birds.push({
        k, x: f.x + dir * ox * unit, y: f.y + oy * unit, ox: ox * unit, oy: oy * unit, z, hz: rnd(k.hz[0], k.hz[1]), ph: rnd(0, 6.28),
        g: 1, mode: 1, until: rnd(0.2, k.flap[1]), yaw: (Math.random() < 0.5 ? -1 : 1) * rnd(0.75, 1.15), seed: rnd(0, 100), fright: 0,
        vx: 0, vy: 0, col: `rgb(${c[0]} ${c[1]} ${c[2]})`,
      });
    }
    flocks.push(f);
  }

  function step(dt: number) {
    t += dt;
    if (clear() && t > nextFlock && flocks.length < 2) {
      spawn();
      nextFlock = t + rnd(4.5, 9);
    }
    const leaving = !clear();
    for (let fi = flocks.length - 1; fi >= 0; fi--) {
      const f = flocks[fi];
      f.t += dt;
      const z0 = f.birds[0]?.z ?? 1;
      // Weather turning: they hurry and climb out rather than vanish.
      const hurry = leaving ? 1.6 : 1;
      const v = (W / 11) * f.speed * f.birds[0].k.speed * (0.55 + 0.45 * z0) * hurry;
      f.vy += (Math.sin(f.t * 0.37 + fi) * 3 - f.vy) * dt * 0.5 - (leaving ? 14 * dt : 0);
      f.x += f.dir * v * dt; f.y += f.vy * dt;
      let gone = true;
      for (const b of f.birds) {
        const k = b.k;
        // flap / glide bursts
        b.until -= dt;
        if (b.until <= 0) {
          b.mode = b.mode ? 0 : 1;
          b.until = b.mode ? rnd(k.flap[0], k.flap[1]) : rnd(k.glide[0], k.glide[1]);
        }
        const flapping = b.mode === 1 || b.fright > 0.2 || leaving;
        b.g += ((flapping ? 1 : 0) - b.g) * Math.min(1, dt * 6);
        // A gliding wing settles at the top of the stroke instead of freezing mid-beat.
        b.ph += dt * Math.PI * 2 * b.hz * (1 + b.fright * 0.6) * (flapping ? 1 : 0.15 * b.g);
        // wander around the place in the flock
        const w = k.wander;
        const tx = f.x + f.dir * b.ox + Math.sin(t * 0.9 * (1 + w) + b.seed) * 7 * w * unit;
        const ty = f.y + b.oy + Math.sin(t * 0.7 * (1 + w) + b.seed * 1.7) * 5 * (0.5 + w) * unit
          + (b.mode ? -1 : 1) * 2 * unit; // climb a touch when beating, sink in the glide
        let ax = (tx - b.x) * 3, ay = (ty - b.y) * 3;
        // keep a wingspan of air from flock mates
        for (const o of f.birds) {
          if (o === b) continue;
          const sx = b.x - o.x, sy = b.y - o.y, sd = Math.hypot(sx, sy) + 0.01, min = 2.2 * k.span * b.z * unit;
          if (sd < min) { const p = (1 - sd / min) * 260 * unit; ax += (sx / sd) * p; ay += (sy / sd) * p; }
        }
        // pointer: veer away and beat harder
        const dx = b.x - px, dy = b.y - py, d2 = dx * dx + dy * dy, R = 130 * unit;
        if (d2 < R * R) {
          const d = Math.sqrt(d2) + 1, push = (1 - d / R) * 900 * unit;
          ax += (dx / d) * push; ay += (dy / d) * push * 1.2;
          b.fright = Math.min(1, b.fright + dt * 4);
        } else b.fright = Math.max(0, b.fright - dt * 0.8);
        b.vx += (ax - b.vx * 2.2) * dt; b.vy += (ay - b.vy * 2.2) * dt;
        b.x += (f.dir * v + b.vx) * dt; b.y += b.vy * dt;
        b.pt = Math.max(-0.3, Math.min(0.3, Math.atan2(b.vy + f.vy, Math.abs(f.dir * v + b.vx) + 1) * 0.7));
        b.x += (tx - b.x) * Math.min(1, dt * 0.6); // keep formation loosely
        if (f.dir > 0 ? b.x < W + 90 : b.x > -90) gone = false;
        if (b.y < -60) b.y = -60;
      }
      if (gone) flocks.splice(fi, 1);
    }
  }

  function render() {
    ctx!.clearRect(0, 0, W, H);
    for (const f of flocks) {
      // far birds first
      const order = [...f.birds].sort((a, b) => a.z - b.z);
      for (const b of order) drawBird(ctx!, b, f.dir, unit);
    }
  }

  function tick(now: number) {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    step(dt);
    render();
    sync();
  }
  function sync() {
    const on = visible && !document.hidden && !paused && (flocks.length > 0 || clear());
    if (on && !raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
    else if (!on && raf) { cancelAnimationFrame(raf); raf = 0; }
  }

  new IntersectionObserver(([e]) => { visible = e.isIntersecting; sync(); }).observe(hero);
  document.addEventListener('visibilitychange', sync);
  new MutationObserver(() => {
    if (clear() && !flocks.length) nextFlock = t + rnd(0.6, 1.8); // a flock soon after the sky clears
    sync();
  }).observe(root, { attributes: true, attributeFilter: ['data-wx', 'data-sky'] });
  if (toggle) new MutationObserver(() => { paused = toggle.hasAttribute('data-paused'); sync(); })
    .observe(toggle, { attributes: true, attributeFilter: ['data-paused'] });
  hero.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    px = e.clientX - r.left; py = e.clientY - r.top;
  }, { passive: true });
  hero.addEventListener('pointerleave', () => { px = py = -1e4; });

  // Inspection handle for tests: read-only view of the flocks plus the scale.
  (canvas as unknown as { __birds: unknown }).__birds = { flocks, get unit() { return unit; }, set unit(v: number) { unit = v; } };
  nextFlock = rnd(1.2, 2.5);
  sync();
}
