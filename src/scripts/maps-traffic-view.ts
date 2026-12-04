// Smart Map traffic, drawing: iso boxes for vehicles at any heading (faces chosen by normal,
// cached per 1/64 turn), tiny people, dust and skids, all slotted into the city's painter's order.
import { A, B, Z, P, footprint, type Item } from './maps-city';
import { K, type Sim, type Veh, type Person } from './maps-traffic-sim';

const NS = 'http://www.w3.org/2000/svg';
const mk = <T extends SVGElement>(tag: string, attrs: Record<string, string | number> = {}, parent?: Element) => {
  const e = document.createElementNS(NS, tag) as T;
  for (const k in attrs) e.setAttribute(k, String(attrs[k]));
  if (parent) parent.appendChild(e);
  return e;
};
const f2 = (n: number) => (Math.round(n * 100) / 100).toString();

const INK = '#1b1a17';
const CAR = ['#ece6d8', '#a9b48c', '#c27c5f', '#8d9aa8', '#5a5850', '#d4ab63', '#9db3b8'];
const CAB = ['#c27c5f', '#8d9aa8', '#a9b48c', '#d4ab63', '#9db3b8', '#c27c5f', '#8d9aa8'];
const BUS = '#7fa39a', PLOUGH = '#df8f3e', GLASS = '#3f4955', CARGO = '#efe9dc', HOPPER = '#aaa496', BLADE = '#3a3833', WHEEL = '#2a2925';
const SHIRT = ['#c27c5f', '#8d9aa8', '#a9b48c', '#d4ab63', '#5a5850', '#ece6d8', '#7fa39a', '#b98aa0'];
const SKIN = ['#e4c4a4', '#c69872', '#8c6447'];
const UMB = [INK, '#c27c5f', '#7fa39a', '#d4ab63', '#8d9aa8'];
const LAMP = ['#d9553f', '#eba53a', '#6fbf7a'], LAMP_OFF = '#3a3833';

const shadeHex = (hex: string, f: number) => {
  const n = parseInt(hex.slice(1), 16);
  const c = (s: number) => Math.round(Math.min(255, ((n >> s) & 255) * f)).toString(16).padStart(2, '0');
  return '#' + c(16) + c(8) + c(0);
};
/** Seven side tones from the +u-facing (darkest) to the +v-facing face, plus the top. Matches the buildings' faces. */
const tones = (hex: string) => [...Array.from({ length: 7 }, (_, q) => shadeHex(hex, 0.77 + (0.14 * q) / 6)), hex];

/* ------------------------------------------------------------------ vehicle models (local: x forward, y right, z up) */
type Band = { side: 'y' | 'x+' | 'x-'; spans: [number, number][]; z0: number; z1: number; role: string };
type Bx = { x0: number; x1: number; y: number; z0: number; z1: number; side: string; top: string; bands?: Band[] };
type Model = { boxes: Bx[]; axles: number[]; hw: number; x0: number; x1: number; zl: number; beacon?: [number, number, number] };
const windows = (a: number, b: number, n: number, gap: number): [number, number][] => {
  const w = (b - a - gap * (n - 1)) / n;
  return Array.from({ length: n }, (_, i) => [a + i * (w + gap), a + i * (w + gap) + w] as [number, number]);
};
const MODELS: Model[] = [
  { // car
    boxes: [
      { x0: -0.41, x1: 0.41, y: 0.19, z0: 0.09, z1: 0.3, side: 'b', top: 'b' },
      { x0: -0.25, x1: 0.15, y: 0.165, z0: 0.3, z1: 0.5, side: 'g', top: 'b' },
    ],
    axles: [0.25, -0.25], hw: 0.19, x0: -0.41, x1: 0.41, zl: 0.21,
  },
  { // truck
    boxes: [
      { x0: 0.29, x1: 0.68, y: 0.21, z0: 0.09, z1: 0.4, side: 'b', top: 'b' },
      { x0: 0.31, x1: 0.64, y: 0.2, z0: 0.4, z1: 0.6, side: 'g', top: 'b' },
      { x0: -0.68, x1: 0.24, y: 0.22, z0: 0.12, z1: 0.8, side: 'c', top: 'c', bands: [{ side: 'y', spans: [[-0.62, 0.18]], z0: 0.47, z1: 0.53, role: 'b' }] },
    ],
    axles: [0.48, -0.22, -0.5], hw: 0.22, x0: -0.68, x1: 0.68, zl: 0.22,
  },
  { // bus
    boxes: [
      {
        x0: -1.05, x1: 1.05, y: 0.23, z0: 0.09, z1: 0.66, side: 'b', top: 'c', bands: [
          { side: 'y', spans: windows(-0.94, 0.8, 6, 0.05), z0: 0.36, z1: 0.56, role: 'g' },
          { side: 'x+', spans: [[-0.19, 0.19]], z0: 0.3, z1: 0.6, role: 'g' },
          { side: 'x-', spans: [[-0.16, 0.16]], z0: 0.4, z1: 0.56, role: 'g' },
        ],
      },
      { x0: -0.35, x1: 0.15, y: 0.12, z0: 0.66, z1: 0.72, side: 'c', top: 'c' },
    ],
    axles: [0.72, -0.68], hw: 0.23, x0: -1.05, x1: 1.05, zl: 0.2,
  },
  { // snowplough
    boxes: [
      { x0: 0.3, x1: 0.7, y: 0.21, z0: 0.09, z1: 0.42, side: 'b', top: 'b' },
      { x0: 0.32, x1: 0.66, y: 0.2, z0: 0.42, z1: 0.62, side: 'g', top: 'b' },
      { x0: -0.72, x1: 0.24, y: 0.22, z0: 0.12, z1: 0.6, side: 'h', top: 'h', bands: [{ side: 'y', spans: [[-0.66, 0.18]], z0: 0.5, z1: 0.55, role: 'b' }] },
      { x0: 0.74, x1: 0.84, y: 0.31, z0: 0.03, z1: 0.22, side: 'k', top: 'k' },
    ],
    axles: [0.5, -0.24, -0.52], hw: 0.22, x0: -0.72, x1: 0.84, zl: 0.24, beacon: [0.48, 0, 0.68],
  },
];

type Face = { d: string; role: string; q: number; line: boolean };
type Geo = {
  faces: Face[]; wheels: string; shadow: string; beamN: string; beamF: string;
  head: number[] | null; tail: number[] | null; corners: (number[] | null)[]; beacon: number[] | null;
};
const HN = 64;
const cache = new Map<number, Geo>();
const geo = (kind: number, h: number): Geo => {
  const key = kind * HN + h;
  let g = cache.get(key);
  if (g) return g;
  const md = MODELS[kind], th = (h / HN) * Math.PI * 2, c = Math.cos(th), s = Math.sin(th);
  const pt = (x: number, y: number, z: number) => {
    const du = x * c - y * s, dv = x * s + y * c;
    return f2((du - dv) * A) + ' ' + f2((du + dv) * B - z * Z);
  };
  const quad = (a: [number, number], b: [number, number], z0: number, z1: number) =>
    `M${pt(a[0], a[1], z0)}L${pt(b[0], b[1], z0)}L${pt(b[0], b[1], z1)}L${pt(a[0], a[1], z1)}Z`;
  const vis = (nx: number, ny: number) => { const nu = nx * c - ny * s, nv = nx * s + ny * c; return { on: nu + nv > 0.015, q: Math.round(Math.min(1, Math.max(0, (nv - nu + 1) / 2)) * 6) }; };
  const F = vis(1, 0), Bk = vis(-1, 0), R = vis(0, 1), L = vis(0, -1);
  // Painter's order inside the vehicle: separate boxes by depth, stacked ones bottom-up.
  const depth = (b: Bx) => { const x = (b.x0 + b.x1) / 2; return x * c + x * s; };
  const boxes = md.boxes.slice();
  for (let i = 1; i < boxes.length; i++) for (let j = i; j > 0; j--) {
    const a = boxes[j - 1], b = boxes[j];
    const stacked = a.x0 < b.x1 - 1e-3 && b.x0 < a.x1 - 1e-3;
    const swap = stacked ? a.z0 > b.z0 : depth(a) > depth(b);
    if (swap) { boxes[j - 1] = b; boxes[j] = a; } else break;
  }
  const faces: Face[] = [];
  for (const b of boxes) {
    const sides: [ReturnType<typeof vis>, [number, number], [number, number], 'x+' | 'x-' | 'y'][] = [
      [F, [b.x1, -b.y], [b.x1, b.y], 'x+'], [Bk, [b.x0, b.y], [b.x0, -b.y], 'x-'],
      [R, [b.x1, b.y], [b.x0, b.y], 'y'], [L, [b.x0, -b.y], [b.x1, -b.y], 'y'],
    ];
    for (const [v, p, q2] of sides) if (v.on) faces.push({ d: quad(p, q2, b.z0, b.z1), role: b.side, q: v.q, line: true });
    faces.push({ d: `M${pt(b.x0, -b.y, b.z1)}L${pt(b.x1, -b.y, b.z1)}L${pt(b.x1, b.y, b.z1)}L${pt(b.x0, b.y, b.z1)}Z`, role: b.top, q: 7, line: true });
    for (const band of b.bands || []) {
      let d = '';
      for (const [v, p, q2, kind] of sides) {
        if (!v.on || kind !== band.side) continue;
        const y = p[1] === q2[1] ? p[1] * 1.012 : 0;
        for (const [a0, a1] of band.spans) {
          if (kind === 'y') d += quad([y > 0 ? a1 : a0, y], [y > 0 ? a0 : a1, y], band.z0, band.z1);
          else { const x = p[0] * 1.004, sg = kind === 'x+' ? 1 : -1; d += quad([x, a0 * sg], [x, a1 * sg], band.z0, band.z1); }
        }
        faces.push({ d, role: band.role, q: v.q, line: false }); d = '';
      }
    }
  }
  let wheels = '';
  for (const [v, sg] of [[R, 1], [L, -1]] as const) {
    if (!v.on) continue;
    const y = sg * (md.hw + 0.006);
    for (const ax of md.axles) wheels += quad([ax - 0.1, y], [ax + 0.1, y], 0, 0.17);
  }
  const e = 0.06, hw = md.hw;
  const shadow = `M${pt(md.x0 - e, -hw - e, 0)}L${pt(md.x1 + e, -hw - e, 0)}L${pt(md.x1 + e, hw + e, 0)}L${pt(md.x0 - e, hw + e, 0)}Z`;
  const x1 = md.x1;
  const beamN = `M${pt(x1, -hw + 0.05, 0)}L${pt(x1 + 0.75, -hw - 0.16, 0)}L${pt(x1 + 0.75, hw + 0.16, 0)}L${pt(x1, hw - 0.05, 0)}Z`;
  const beamF = `M${pt(x1 + 0.75, -hw - 0.16, 0)}L${pt(x1 + 1.5, -hw - 0.4, 0)}L${pt(x1 + 1.5, hw + 0.4, 0)}L${pt(x1 + 0.75, hw + 0.16, 0)}Z`;
  const num = (x: number, y: number, z: number) => pt(x, y, z).split(' ').map(Number);
  const front = kind === 3 ? 0.7 : x1;
  const head = F.on ? [...num(front + 0.005, -hw + 0.07, md.zl), ...num(front + 0.005, hw - 0.07, md.zl)] : null;
  const tail = Bk.on ? [...num(md.x0 - 0.005, -hw + 0.06, md.zl + 0.02), ...num(md.x0 - 0.005, hw - 0.06, md.zl + 0.02)] : null;
  const corners = [
    F.on || L.on ? num(front, -hw, md.zl + 0.04) : null, F.on || R.on ? num(front, hw, md.zl + 0.04) : null,
    Bk.on || L.on ? num(md.x0, -hw, md.zl + 0.04) : null, Bk.on || R.on ? num(md.x0, hw, md.zl + 0.04) : null,
  ];
  g = { faces, wheels, shadow, beamN, beamF, head, tail, corners, beacon: md.beacon ? num(...md.beacon) : null };
  cache.set(key, g);
  return g;
};
const slotsFor = (kind: number) => { let n = 0; for (let h = 0; h < HN; h += 4) n = Math.max(n, geo(kind, h).faces.length); for (let h = 2; h < HN; h += 4) n = Math.max(n, geo(kind, h).faces.length); return n + 1; };

/* ------------------------------------------------------------------ depth slots */
type Slot = { u0: number; u1: number; v0: number; v1: number; x0: number; x1: number; y0: number; y1: number; s: number };
const itemSlot = (it: Item): Slot => {
  const [u0, u1, v0, v1, h] = footprint(it);
  const pad = it.kind === 'tree' ? 4.4 * it.s : it.kind === 'pole' ? 1.2 : it.kind === 'shelter' ? 1.5 : 0.5;
  return {
    u0, u1, v0, v1, s: (u0 + u1 + v0 + v1) / 2,
    x0: P(u0, v1)[0] - pad, x1: P(u1, v0)[0] + pad, y0: P(u0, v0, h)[1] - pad, y1: P(u1, v1)[1] + 0.5,
  };
};

/* ------------------------------------------------------------------ view */
type VEl = {
  V: Veh; g: SVGGElement; faces: SVGPathElement[]; shadow: SVGPathElement; beamN: SVGPathElement; beamF: SVGPathElement; wheels: SVGPathElement;
  head: SVGCircleElement[]; headH: SVGCircleElement[]; tail: SVGCircleElement[]; tailH: SVGCircleElement[]; haz: SVGCircleElement[]; beacon: SVGCircleElement | null; beaconH: SVGCircleElement | null;
  h: number; pal: Record<string, string[]>; tx: string; st: string; slot: number; key: number; fp: Slot;
};
type PEl = { p: Person; g: SVGGElement; fig: SVGGElement; legs: SVGPathElement; umb: SVGGElement; parcel: SVGRectElement; tx: string; ft: string; leg: number; us: string; op: string; pc: boolean; slot: number; key: number; fp: Slot };

export function createView(svg: SVGSVGElement, sim: Sim, items: Item[]) {
  const depthG = svg.querySelector<SVGGElement>('.s-depth')!;
  const skidG = svg.querySelector<SVGGElement>('.s-skid')!;
  const fxG = svg.querySelector<SVGGElement>('.s-fx')!;
  const statics = [...depthG.children] as SVGElement[];
  const slots = items.map(itemSlot);
  const poles = [...depthG.querySelectorAll<SVGGElement>('.s-pole')].map((g) => ({ li: +g.dataset.li!, axis: +g.dataset.axis!, lamps: [...g.querySelectorAll('circle')], st: -1 }));
  const vmap = new Map<Veh, VEl>(), pmap = new Map<Person, PEl>();

  const palette = (V: Veh) => {
    const body = V.kind === K.Car ? CAR[V.col % CAR.length] : V.kind === K.Bus ? BUS : V.kind === K.Plough ? PLOUGH : CAB[V.col % CAB.length];
    return { b: tones(body), g: tones(GLASS), c: tones(CARGO), h: tones(HOPPER), k: tones(BLADE) };
  };
  const makeV = (V: Veh): VEl => {
    const g = mk<SVGGElement>('g', { 'aria-hidden': 'true' });
    const shadow = mk<SVGPathElement>('path', { fill: INK, 'fill-opacity': 0.16 }, g);
    const beamN = mk<SVGPathElement>('path', { fill: '#ffe7a6', 'fill-opacity': 0 }, g);
    const beamF = mk<SVGPathElement>('path', { fill: '#ffe7a6', 'fill-opacity': 0 }, g);
    const n = slotsFor(V.kind), faces: SVGPathElement[] = [];
    for (let i = 0; i < n; i++) faces.push(mk<SVGPathElement>('path', { stroke: INK, 'stroke-width': 0.3, 'stroke-linejoin': 'round' }, g));
    const wheels = mk<SVGPathElement>('path', { fill: WHEEL }, g);
    const dot = (r: number, fill: string, op = 1) => mk<SVGCircleElement>('circle', { r, fill, opacity: op, cx: 0, cy: 0 }, g);
    const tailH = [dot(1.4, '#e8553f', 0), dot(1.4, '#e8553f', 0)], headH = [dot(2, '#ffe3a0', 0), dot(2, '#ffe3a0', 0)];
    const tail = [dot(0.42, '#a8402f'), dot(0.42, '#a8402f')], head = [dot(0.42, '#f6efd9'), dot(0.42, '#f6efd9')];
    const haz = [0, 1, 2, 3].map(() => dot(0.5, '#f2a93b', 0));
    const beaconH = V.kind === K.Plough ? dot(1.9, '#f2a93b', 0) : null, beacon = V.kind === K.Plough ? dot(0.6, '#f2a93b') : null;
    const ve: VEl = { V, g, faces, shadow, beamN, beamF, wheels, head, headH, tail, tailH, haz, beacon, beaconH, h: -1, pal: palette(V), tx: '', st: '', slot: -1, key: 0, fp: { u0: 0, u1: 0, v0: 0, v1: 0, x0: 0, x1: 0, y0: 0, y1: 0, s: 0 } };
    return ve;
  };
  const setDot = (c: SVGCircleElement, xy: number[] | null, i: number) => {
    if (!xy) { c.setAttribute('visibility', 'hidden'); return; }
    c.setAttribute('visibility', 'visible'); c.setAttribute('cx', f2(xy[i])); c.setAttribute('cy', f2(xy[i + 1]));
  };
  const drawV = (ve: VEl, t: number, lightsOn: boolean, beams: boolean, dusk: boolean) => {
    const V = ve.V;
    let h = Math.round((V.th / (Math.PI * 2)) * HN) % HN; if (h < 0) h += HN;
    if (h !== ve.h) {
      ve.h = h;
      const G = geo(V.kind, h);
      for (let i = 0; i < ve.faces.length; i++) {
        const f = G.faces[i], el = ve.faces[i];
        if (!f) { el.setAttribute('d', ''); continue; }
        el.setAttribute('d', f.d); el.setAttribute('fill', ve.pal[f.role][f.q]);
        el.setAttribute('stroke-width', f.line ? '0.3' : '0');
      }
      ve.wheels.setAttribute('d', G.wheels); ve.shadow.setAttribute('d', G.shadow);
      ve.beamN.setAttribute('d', G.beamN); ve.beamF.setAttribute('d', G.beamF);
      for (let i = 0; i < 2; i++) { setDot(ve.head[i], G.head, i * 2); setDot(ve.headH[i], G.head, i * 2); setDot(ve.tail[i], G.tail, i * 2); setDot(ve.tailH[i], G.tail, i * 2); }
      for (let i = 0; i < 4; i++) setDot(ve.haz[i], G.corners[i], 0);
      if (ve.beacon) { setDot(ve.beacon, G.beacon, 0); setDot(ve.beaconH!, G.beacon, 0); }
    }
    const [x, y] = P(V.x, V.y);
    const tx = `translate(${f2(x)} ${f2(y)})`;
    if (tx !== ve.tx) { ve.tx = tx; ve.g.setAttribute('transform', tx); }
    if (V.fade > 1) ve.g.setAttribute('opacity', f2(2 - V.fade));
    // Lamp states, written only when they change.
    const blink = (t % 0.9) < 0.45;
    const haz = V.haz && blink, ind = !V.haz && V.ind !== 0 && blink ? V.ind : 0;
    const beacon = V.kind === K.Plough && (t % 0.7) < 0.3;
    const st = `${lightsOn ? 1 : 0}${dusk ? 1 : 0}${beams ? 1 : 0}${V.brake ? 1 : 0}${haz ? 1 : 0}${ind}${beacon ? 1 : 0}`;
    if (st !== ve.st) {
      ve.st = st;
      const night = beams;
      ve.beamN.setAttribute('fill-opacity', beams ? '0.3' : '0');
      ve.beamF.setAttribute('fill-opacity', beams ? '0.13' : '0');
      for (const c of ve.head) c.setAttribute('fill', lightsOn ? '#fff6d6' : '#efe8d4');
      for (const c of ve.headH) c.setAttribute('opacity', night ? '0.42' : dusk ? '0.2' : '0');
      for (const c of ve.tail) c.setAttribute('fill', V.brake ? '#ef5a3f' : lightsOn ? '#cc4a36' : '#9c3c2c');
      for (const c of ve.tailH) c.setAttribute('opacity', V.brake ? (night ? '0.5' : '0.28') : night ? '0.26' : '0');
      ve.haz.forEach((c, i) => {
        const right = i % 2 === 1;
        const on = haz || (ind === 1 && right) || (ind === -1 && !right);
        c.setAttribute('opacity', on ? '1' : '0');
      });
      if (ve.beacon) { ve.beacon.setAttribute('fill', beacon ? '#ffc04d' : '#b0702c'); ve.beaconH!.setAttribute('opacity', beacon ? '0.45' : '0'); }
    }
    // Footprint for depth sorting.
    const cx = Math.cos(V.th), sx = Math.sin(V.th);
    const eu = Math.abs(cx) * V.hl + Math.abs(sx) * V.hw, ev = Math.abs(sx) * V.hl + Math.abs(cx) * V.hw;
    const fp = ve.fp;
    fp.u0 = V.x - eu; fp.u1 = V.x + eu; fp.v0 = V.y - ev; fp.v1 = V.y + ev; fp.s = V.x + V.y;
    fp.x0 = P(fp.u0, fp.v1)[0] - 3; fp.x1 = P(fp.u1, fp.v0)[0] + 3; fp.y0 = P(fp.u0, fp.v0, 0.9)[1] - 3; fp.y1 = P(fp.u1, fp.v1)[1] + 2;
  };

  const makeP = (p: Person): PEl => {
    const g = mk<SVGGElement>('g', { 'aria-hidden': 'true' });
    mk('ellipse', { rx: 0.95, ry: 0.42, fill: INK, 'fill-opacity': 0.16 }, g);
    const fig = mk<SVGGElement>('g', {}, g);
    const legs = mk<SVGPathElement>('path', { stroke: '#3a3833', 'stroke-width': 0.5, 'stroke-linecap': 'round', fill: 'none' }, fig);
    mk('path', { d: 'M-0.66 -0.95L0.66 -0.95L0.72 -2.25Q0 -2.62 -0.72 -2.25Z', fill: SHIRT[p.col % SHIRT.length], stroke: INK, 'stroke-width': 0.18 }, fig);
    mk('circle', { cx: 0, cy: -2.95, r: 0.58, fill: SKIN[p.skin % SKIN.length] }, fig);
    const parcel = mk<SVGRectElement>('rect', { x: -0.55, y: -2.35, width: 1.1, height: 0.8, fill: '#c9a36a', stroke: INK, 'stroke-width': 0.18, visibility: 'hidden' }, fig);
    const umb = mk<SVGGElement>('g', { transform: 'scale(0)' }, fig);
    mk('path', { d: 'M0.62 -3.75L0.62 -1.75', stroke: INK, 'stroke-width': 0.26, 'stroke-linecap': 'round' }, umb);
    mk('path', { d: 'M-1.6 -3.8Q-1.38 -5.55 0.35 -5.6Q2.08 -5.55 2.3 -3.8Q1.65 -4.1 1 -3.8Q0.35 -4.1 -0.3 -3.8Q-0.95 -4.1 -1.6 -3.8Z', fill: UMB[p.ucol % UMB.length], stroke: INK, 'stroke-width': 0.22, 'stroke-linejoin': 'round' }, umb);
    return { p, g, fig, legs, umb, parcel, tx: '', ft: '', leg: -1, us: '', op: '', pc: false, slot: -1, key: 0, fp: { u0: 0, u1: 0, v0: 0, v1: 0, x0: 0, x1: 0, y0: 0, y1: 0, s: 0 } };
  };
  const LEGS = Array.from({ length: 8 }, (_, i) => {
    const s = Math.sin((i / 8) * Math.PI * 2) * 0.34;
    return `M-0.24 -1L${f2(-0.24 - s)} 0M0.24 -1L${f2(0.24 + s)} 0`;
  });
  const LEG_STAND = 'M-0.24 -1L-0.26 0M0.24 -1L0.26 0';
  const drawP = (pe: PEl, t: number, storm: boolean) => {
    const p = pe.p;
    const x = p.x + p.ox, y = p.y + p.oy;
    const [sx, sy] = P(x, y);
    const tx = `translate(${f2(sx)} ${f2(sy)})`;
    if (tx !== pe.tx) { pe.tx = tx; pe.g.setAttribute('transform', tx); }
    const op = f2(p.a);
    if (op !== pe.op) { pe.op = op; pe.g.setAttribute('opacity', op); }
    const li = p.moving ? Math.floor(((p.phase % (Math.PI * 2)) / (Math.PI * 2)) * 8 + 8) % 8 : -1;
    if (li !== pe.leg) { pe.leg = li; pe.legs.setAttribute('d', li < 0 ? LEG_STAND : LEGS[li]); }
    const bob = p.moving ? Math.abs(Math.sin(p.phase)) * 0.22 : 0;
    const ft = `translate(0 ${f2(-p.z * Z - bob)})`;
    if (ft !== pe.ft) { pe.ft = ft; pe.fig.setAttribute('transform', ft); }
    const wob = storm ? Math.sin(t * 9 + p.id) * 14 : 0;
    const k = p.umb * p.umb * (3 - 2 * p.umb);
    const us = k < 0.01 ? 'scale(0)' : `translate(0.62 -1.75) rotate(${f2(wob * k)}) scale(${f2(0.35 + 0.65 * k)} ${f2(k)}) translate(-0.62 1.75)`;
    if (us !== pe.us) { pe.us = us; pe.umb.setAttribute('transform', us); }
    if (p.parcel !== pe.pc) { pe.pc = p.parcel; pe.parcel.setAttribute('visibility', p.parcel ? 'visible' : 'hidden'); }
    const fp = pe.fp;
    fp.u0 = x - 0.08; fp.u1 = x + 0.08; fp.v0 = y - 0.08; fp.v1 = y + 0.08; fp.s = x + y;
    fp.x0 = sx - 2.2; fp.x1 = sx + 2.2; fp.y0 = sy - 6 - p.z * Z; fp.y1 = sy + 0.6;
  };

  /* ---------- effects ---------- */
  const fxEls: SVGEllipseElement[] = [], ringEls: SVGEllipseElement[] = [], skidEls: SVGPathElement[] = [];
  const drawFx = () => {
    // Dust and shards rise above the scene; tap rings lie on the ground, under the buildings.
    const F = sim.fx.filter((f) => f.k !== 2), R = sim.fx.filter((f) => f.k === 2);
    while (fxEls.length < F.length) fxEls.push(mk<SVGEllipseElement>('ellipse', {}, fxG));
    while (ringEls.length < R.length) ringEls.push(mk<SVGEllipseElement>('ellipse', { fill: 'none', stroke: INK, 'stroke-width': 0.5 }, skidG));
    ringEls.forEach((e, i) => {
      const f = R[i];
      if (!f) { e.setAttribute('visibility', 'hidden'); return; }
      const k = f.t / f.T, r = 0.2 + 1.7 * (1 - (1 - k) * (1 - k)), [x, y] = P(f.x, f.y);
      e.setAttribute('visibility', 'visible'); e.setAttribute('cx', f2(x)); e.setAttribute('cy', f2(y));
      e.setAttribute('rx', f2(r * 15.6)); e.setAttribute('ry', f2(r * 9)); e.setAttribute('stroke-opacity', f2(0.5 * (1 - k)));
    });
    for (let i = 0; i < fxEls.length; i++) {
      const e = fxEls[i], f = F[i];
      if (!f) { e.setAttribute('visibility', 'hidden'); continue; }
      e.setAttribute('visibility', 'visible');
      const k = f.t / f.T;
      const [x, y] = P(f.x, f.y, f.z);
      e.setAttribute('cx', f2(x)); e.setAttribute('cy', f2(y));
      if (f.k === 0) { // dust puff
        const r = 0.12 + 0.35 * Math.sqrt(k);
        e.setAttribute('rx', f2(r * 15.6)); e.setAttribute('ry', f2(r * 9));
        e.setAttribute('fill', '#cbc2ae'); e.setAttribute('fill-opacity', f2(0.55 * (1 - k))); e.setAttribute('stroke', 'none');
      } else { // shard
        e.setAttribute('rx', '0.55'); e.setAttribute('ry', '0.4');
        e.setAttribute('fill', f.c % 2 ? '#8d9aa8' : INK); e.setAttribute('fill-opacity', f2(Math.min(1, (1 - k) * 3))); e.setAttribute('stroke', 'none');
      }
    }
    const S = sim.skids;
    while (skidEls.length < S.length) skidEls.push(mk<SVGPathElement>('path', { stroke: INK, 'stroke-width': 0.6, 'stroke-linecap': 'round', fill: 'none' }, skidG));
    for (let i = 0; i < skidEls.length; i++) {
      const e = skidEls[i], s = S[i];
      if (!s) { if (e.getAttribute('d')) e.setAttribute('d', ''); continue; }
      const [a, b] = P(s.x0, s.y0), [c, d] = P(s.x1, s.y1);
      e.setAttribute('d', `M${f2(a)} ${f2(b)}L${f2(c)} ${f2(d)}`);
      e.setAttribute('stroke-opacity', f2(0.3 * Math.min(1, (6 - s.t) / 2)));
    }
  };

  /* ---------- painter's order ---------- */
  const slotOf = (fp: Slot) => {
    let L = -1, F = statics.length;
    for (let i = 0; i < slots.length; i++) {
      const S = slots[i];
      if (S.x1 < fp.x0 || S.x0 > fp.x1 || S.y1 < fp.y0 || S.y0 > fp.y1) continue;
      const behind = S.u1 <= fp.u0 + 1e-3 || S.v1 <= fp.v0 + 1e-3;
      const front = fp.u1 <= S.u0 + 1e-3 || fp.v1 <= S.v0 + 1e-3;
      let b: boolean;
      if (behind && !front) b = true; else if (front && !behind) b = false; else if (behind && front) continue; else b = S.s < fp.s;
      if (b) L = i; else if (i < F) F = i;
    }
    return Math.min(L + 1, F);
  };
  const order = (list: { g: SVGGElement; slot: number; key: number; fp: Slot }[]) => {
    for (const a of list) { a.slot = slotOf(a.fp); a.key = a.fp.s; }
    // Same slot: footprints decide (a passing bus and a car), centre sums break ties.
    list.sort((a, b) => {
      if (a.slot !== b.slot) return a.slot - b.slot;
      const A = a.fp, B2 = b.fp;
      const ab = A.u1 <= B2.u0 || A.v1 <= B2.v0, ba = B2.u1 <= A.u0 || B2.v1 <= A.v0;
      if (ab && !ba) return -1;
      if (ba && !ab) return 1;
      return a.key - b.key;
    });
    // Walk back to front; insert only where the sibling chain differs.
    let ref: Node | null = null;
    for (let i = list.length - 1; i >= 0; i--) {
      const a = list[i];
      const want = a.slot < statics.length ? (i + 1 < list.length && list[i + 1].slot === a.slot ? list[i + 1].g : statics[a.slot]) : i + 1 < list.length ? list[i + 1].g : null;
      ref = want;
      if (a.g.parentNode !== depthG || a.g.nextSibling !== ref) depthG.insertBefore(a.g, ref);
    }
  };

  const render = () => {
    const t = sim.time, env = sim.env;
    const night = env.sky === 'night';
    const lightsOn = env.sky !== 'day' || env.wx === 'rain' || env.wx === 'storm' || env.wx === 'snow';
    const beams = night;
    const storm = env.wx === 'storm';
    const list: (VEl | PEl)[] = [];
    for (const V of sim.vehicles) {
      let ve = vmap.get(V);
      if (!ve) { ve = makeV(V); vmap.set(V, ve); }
      drawV(ve, t, lightsOn, beams, env.sky === 'dawn' || env.sky === 'sunset');
      list.push(ve);
    }
    for (const [V, ve] of vmap) if (!sim.vehicles.includes(V)) { ve.g.remove(); vmap.delete(V); }
    for (const p of sim.people) {
      let pe = pmap.get(p);
      if (!pe) { pe = makeP(p); pmap.set(p, pe); }
      drawP(pe, t, storm);
      list.push(pe);
    }
    for (const [p, pe] of pmap) if (!sim.people.includes(p)) { pe.g.remove(); pmap.delete(p); }
    order(list);
    for (const pl of poles) {
      const s = sim.sig(pl.li, pl.axis);
      if (s === pl.st) continue;
      pl.st = s;
      pl.lamps.forEach((c, i) => c.setAttribute('style', `fill:${i === s ? LAMP[s] : LAMP_OFF}`));
    }
    drawFx();
  };
  const destroy = () => { for (const ve of vmap.values()) ve.g.remove(); for (const pe of pmap.values()) pe.g.remove(); vmap.clear(); pmap.clear(); };
  return { render, destroy };
}
