// Smart Map traffic: wiring. Fixed-step sim (60 Hz) while the map is on screen and the tab is
// visible, weather/time from <html data-wx data-sky>, and the pointer as a playful force.
import { buildItems, Z } from './maps-city';
import { createSim, type Wx, type Sky } from './maps-traffic-sim';
import { createView } from './maps-traffic-view';

export function initTraffic(frame: HTMLElement): void {
  const svg = frame.querySelector<SVGSVGElement>('.scene svg');
  if (!svg || !svg.querySelector('.s-depth')) return;
  const items = buildItems();
  const sim = createSim(items, (Math.random() * 2 ** 31) | 0);
  const view = createView(svg, sim, items);
  const html = document.documentElement;
  const readEnv = () => ({ wx: (html.dataset.wx || 'sunny') as Wx, sky: (html.dataset.sky || 'day') as Sky });
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  sim.setEnv(readEnv());
  sim.populate();
  if (!reduce) for (let i = 0; i < 90; i++) sim.step(1 / 60); // start mid-flow
  view.render();
  new MutationObserver(() => {
    sim.setEnv(readEnv());
    if (reduce) { sim.populate(); view.render(); }
  }).observe(html, { attributes: true, attributeFilter: ['data-wx', 'data-sky'] });

  const perf = { sim: 0, draw: 0, frames: 0 };
  (frame as unknown as { __traffic: unknown }).__traffic = { sim, view, perf };
  if (reduce) return; // a still scene: agents placed, nothing moves

  /* ---------- loop ---------- */
  const H = 1 / 60;
  let raf = 0, last = 0, acc = 0, visible = false, lastMove = 0;
  const tick = (now: number) => {
    raf = 0;
    acc += Math.min(0.1, (now - last) / 1000); last = now;
    if (now - lastMove > 70) { sim.pointer.vx = 0; sim.pointer.vy = 0; }
    const t0 = performance.now();
    let n = 0;
    while (acc >= H && n < 4) { sim.step(H); acc -= H; n++; }
    if (n === 4) acc = 0;
    const t1 = performance.now();
    if (n) view.render();
    const t2 = performance.now();
    perf.sim += (t1 - t0 - perf.sim) * 0.05; perf.draw += (t2 - t1 - perf.draw) * 0.05; perf.frames++;
    sync();
  };
  const sync = () => {
    const on = visible && !document.hidden;
    if (on && !raf) { if (!last || performance.now() - last > 200) last = performance.now(); raf = requestAnimationFrame(tick); }
    else if (!on && raf) { cancelAnimationFrame(raf); raf = 0; last = 0; }
  };
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; sync(); }).observe(frame);
  document.addEventListener('visibilitychange', sync);

  /* ---------- pointer ---------- */
  // Screen -> world: invert the scene's live 3D transform (tilt + scale about its centre) under
  // the frame's perspective, then the iso projection. z lifts the hit point to roof height.
  const scene = frame.querySelector<HTMLElement>('.scene') || frame;
  const toWorld = (cx: number, cy: number, z = 0): [number, number] => {
    const r = frame.getBoundingClientRect();
    const sx = cx - (r.left + r.width / 2), sy = cy - (r.top + r.height / 2);
    let x = sx / 1.06, y = sy / 1.06;
    try {
      const m = new DOMMatrix(getComputedStyle(scene).transform);
      const d = parseFloat(getComputedStyle(frame).perspective) || 1e6;
      const a11 = d * m.m11 + sx * m.m13, a12 = d * m.m21 + sx * m.m23;
      const a21 = d * m.m12 + sy * m.m13, a22 = d * m.m22 + sy * m.m23;
      const det = a11 * a22 - a12 * a21;
      if (Math.abs(det) > 1e-6) { x = (d * sx * a22 - a12 * d * sy) / det; y = (a11 * d * sy - a21 * d * sx) / det; }
    } catch { /* keep the flat estimate */ }
    const k = 400 / (frame.clientWidth || r.width);
    const vx = 200 + x * k, vy = 130 + y * k + z * Z;
    const a = (vx - 200) / 11, b = (vy + 30) / 6.35;
    return [(a + b) / 2, (b - a) / 2];
  };
  const PICK_Z = 0.35;
  let down: { id: number; x: number; y: number; t: number; grab: boolean } | null = null;
  let cursor = '';
  const setCursor = (c: string) => { if (c !== cursor) { cursor = c; frame.style.cursor = c; } };
  const move = (e: PointerEvent) => {
    const P = sim.pointer, now = performance.now();
    const [x, y] = toWorld(e.clientX, e.clientY, sim.pointer.grab ? PICK_Z : 0);
    const dt = Math.max(0.008, (now - lastMove) / 1000);
    if (P.on && now - lastMove < 120) {
      let vx = (x - P.x) / dt, vy = (y - P.y) / dt;
      const sp = Math.hypot(vx, vy); if (sp > 9) { vx *= 9 / sp; vy *= 9 / sp; }
      P.vx += (vx - P.vx) * 0.6; P.vy += (vy - P.vy) * 0.6;
    } else { P.vx = 0; P.vy = 0; }
    P.x = x; P.y = y; lastMove = now;
  };
  frame.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' && !down) return;
    // Over a pin the pointer belongs to the pin: no pushing, no stopping traffic.
    if (!sim.pointer.grab && (e.target as Element).closest?.('.pin')) { sim.pointer.on = false; setCursor(''); return; }
    sim.pointer.on = true;
    move(e);
    if (e.pointerType === 'mouse' && !down) {
      const [px, py] = toWorld(e.clientX, e.clientY, PICK_Z);
      setCursor(sim.vehicleAt(px, py) ? 'grab' : '');
    }
  });
  frame.addEventListener('pointerleave', () => {
    if (down && !down.grab) down = null; // a press that wandered off the map ends here
    if (!down) { sim.pointer.on = false; setCursor(''); }
  });
  frame.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || (e.target as Element).closest?.('.pin')) return;
    const [px, py] = toWorld(e.clientX, e.clientY, PICK_Z);
    const grab = sim.grab(px, py);
    down = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), grab };
    sim.pointer.on = true; lastMove = 0; move(e);
    if (grab) {
      sim.pointer.x = px; sim.pointer.y = py;
      try { frame.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      setCursor('grabbing');
    }
  });
  const end = (e: PointerEvent, cancel: boolean) => {
    if (!down || e.pointerId !== down.id) return;
    const d = down; down = null;
    if (d.grab) { sim.drop(); setCursor(e.pointerType === 'mouse' ? 'grab' : ''); }
    else if (!cancel && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 8 && performance.now() - d.t < 400) {
      const [x, y] = toWorld(e.clientX, e.clientY);
      sim.shock(x, y);
    }
    if (e.pointerType !== 'mouse') sim.pointer.on = false;
  };
  frame.addEventListener('pointerup', (e) => end(e, false));
  frame.addEventListener('pointercancel', (e) => end(e, true));
}
