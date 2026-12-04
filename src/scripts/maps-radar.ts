// Pulse Map radar: a procedural precipitation field advected by wind, rendered to a small
// canvas (CSS upscaling and a light blur give the soft edges). One pure render(t) for
// t in minutes from -120 (two hours ago) to 0 (now) drives play, scrub and the static frame.

const W = 240;
const H = 156;
const SPAN = 120;

// Value-noise lattice (seeded, deterministic).
const N = 256;
const lattice = new Float32Array(N * N);
{
  let s = 0x2f6b9d1;
  for (let i = 0; i < lattice.length; i++) {
    s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9) | 0;
    lattice[i] = ((s >>> 8) & 0xffff) / 0xffff;
  }
}

function noise(x: number, y: number): number {
  const xf = Math.floor(x), yf = Math.floor(y);
  const fx = x - xf, fy = y - yf;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const x0 = xf & 255, y0 = yf & 255, x1 = (x0 + 1) & 255, y1 = (y0 + 1) & 255;
  const a = lattice[y0 * N + x0], b = lattice[y0 * N + x1];
  const c = lattice[y1 * N + x0], d = lattice[y1 * N + x1];
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm(x: number, y: number): number {
  let v = 0, amp = 0.5;
  for (let o = 0; o < 4; o++) {
    v += amp * noise(x, y);
    const nx = 1.6 * x + 1.2 * y, ny = -1.2 * x + 1.6 * y;
    x = nx + 17.3; y = ny + 9.1; amp *= 0.5;
  }
  return v / 0.9375;
}

// Reflectivity palette: drizzle cyan, greens, yellow, orange, red, magenta. Alpha ramps in
// from zero so the field fades into the basemap instead of ending on a hard contour.
const STOPS: [number, number, number, number, number][] = [
  [0.0, 120, 210, 235, 0],
  [0.05, 130, 214, 232, 0.42],
  [0.16, 64, 190, 120, 0.62],
  [0.3, 22, 150, 64, 0.72],
  [0.45, 236, 222, 44, 0.8],
  [0.6, 245, 150, 32, 0.86],
  [0.74, 222, 46, 36, 0.9],
  [0.87, 196, 24, 124, 0.92],
  [1.0, 150, 70, 210, 0.94],
];
const LUT = new Uint8ClampedArray(256 * 4);
for (let i = 0; i < 256; i++) {
  const v = i / 255;
  let k = 0;
  while (k < STOPS.length - 2 && v > STOPS[k + 1][0]) k++;
  const [p0, r0, g0, b0, a0] = STOPS[k];
  const [p1, r1, g1, b1, a1] = STOPS[k + 1];
  const f = Math.min(1, Math.max(0, (v - p0) / (p1 - p0)));
  LUT[i * 4] = r0 + (r1 - r0) * f;
  LUT[i * 4 + 1] = g0 + (g1 - g0) * f;
  LUT[i * 4 + 2] = b0 + (b1 - b0) * f;
  LUT[i * 4 + 3] = 255 * (a0 + (a1 - a0) * f);
}

// Storm geometry in normalized units (height = 1). Wind blows from WSW toward ENE.
const VX = 0.0046, VY = -0.0021; // per minute
const VL = Math.hypot(VX, VY);
const DX = VX / VL, DY = VY / VL; // along wind
const PX = -DY, PY = DX; // along the squall line
const CX0 = 0.84, CY0 = 0.5; // storm centre at "now"

function renderField(img: ImageData, t: number): void {
  const data = img.data;
  const cx = CX0 + VX * t, cy = CY0 + VY * t;
  const ox = -VX * t * 4.6, oy = -VY * t * 4.6; // noise moves with the storm
  const ev = t * 0.0035; // slow growth and decay of cells
  for (let j = 0; j < H; j++) {
    const y = j / H;
    for (let i = 0; i < W; i++) {
      const x = i / H;
      const rx = x - cx, ry = y - cy;
      const a = rx * DX + ry * DY, b = rx * PX + ry * PY;
      // Squall line, a trailing cell and a wide stratiform shield.
      let env = 0.78 * Math.exp(-(a * a) / 0.012 - (b * b) / 0.26);
      const a2 = a + 0.34, b2 = b - 0.26;
      env += 0.5 * Math.exp(-(a2 * a2) / 0.008 - (b2 * b2) / 0.02);
      const a3 = a + 0.2;
      env += 0.5 * Math.exp(-(a3 * a3) / 0.06 - (b * b) / 0.45);
      if (env < 0.02) { data[(j * W + i) * 4 + 3] = 0; continue; }
      const n = fbm(x * 4.6 + ox + ev, y * 4.6 + oy - ev * 0.6);
      const d = fbm(x * 13 + ox * 2.83 - ev, y * 13 + oy * 2.83);
      // Envelope sets where it rains; noise breaks it into cells, holes and ragged edges.
      let v = env * 0.8 + (n - 0.5) * 1.05 * Math.sqrt(env) + (d - 0.5) * 0.4 * env - 0.2;
      if (v <= 0) { data[(j * W + i) * 4 + 3] = 0; continue; }
      v = Math.min(1, v * (0.75 + v * 0.6));
      const k = (v * 255) | 0, p = (j * W + i) * 4;
      data[p] = LUT[k * 4]; data[p + 1] = LUT[k * 4 + 1]; data[p + 2] = LUT[k * 4 + 2]; data[p + 3] = LUT[k * 4 + 3];
    }
  }
}

function stamp(t: number, now: string): string {
  const m = Math.round(-t / 5) * 5;
  if (m === 0) return now;
  return `-${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
}

export function initRadar(root: HTMLElement): void {
  const canvas = root.querySelector<HTMLCanvasElement>('canvas.radar');
  const range = root.querySelector<HTMLInputElement>('input[type="range"]');
  const label = root.querySelector<HTMLElement>('.stamp');
  const ctx = canvas?.getContext('2d');
  if (!canvas || !range || !ctx) return;
  canvas.width = W; canvas.height = H; // fixed backing store: DPR does not apply
  const img = ctx.createImageData(W, H);
  const now = root.dataset.now || '0';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  let playing = !reduce;
  let visible = false;
  let started = false;
  let raf = 0;
  let phase = 0; // ms into the loop
  let lastTs = 0;
  let lastDraw = 0;
  const RUN = 6500, HOLD = 1600;

  let lastStamp = '';
  const show = (t: number) => {
    renderField(img, t);
    ctx.putImageData(img, 0, 0);
    range.value = String(Math.round(SPAN + t));
    const s = stamp(t, now);
    if (s !== lastStamp) {
      lastStamp = s;
      range.setAttribute('aria-valuetext', s);
      if (label) label.textContent = s;
    }
  };

  const frame = (ts: number) => {
    raf = 0;
    if (!playing || !visible || document.hidden) return;
    if (lastTs) phase = (phase + Math.min(64, ts - lastTs)) % (RUN + HOLD);
    lastTs = ts;
    if (ts - lastDraw >= 33) {
      lastDraw = ts;
      show(phase < RUN ? -SPAN + (SPAN * phase) / RUN : 0);
    }
    raf = requestAnimationFrame(frame);
  };
  const kick = () => {
    if (!raf && playing && visible && !document.hidden) { lastTs = 0; raf = requestAnimationFrame(frame); }
  };

  // Any touch of the scrubber stops the loop for good: that is the pause control.
  const hold = () => {
    playing = false;
    started = true;
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
  };
  range.addEventListener('pointerdown', hold);
  range.addEventListener('keydown', hold);
  range.addEventListener('input', () => {
    hold();
    show(Number(range.value) - SPAN);
  });
  document.addEventListener('visibilitychange', kick);

  new IntersectionObserver((entries) => {
    visible = entries.some((e) => e.isIntersecting);
    if (visible && !started) {
      started = true;
      show(reduce ? 0 : -SPAN);
    }
    kick();
  }, { rootMargin: '120px 0px' }).observe(root);
}
