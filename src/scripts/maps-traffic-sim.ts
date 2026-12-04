// Smart Map traffic: a small DOM-free simulation on the city's ground plane (u, v).
// Lanes with right-hand traffic, signals, car-following and intersection reservations;
// pedestrians on a sidewalk graph; vehicles become rigid bodies when the pointer shoves them.
import {
  avenues, streets, riverV, RW, MAIN_U, bridgeHalf, lights, walkOff, parkPts, busStops, footprint, type Item,
} from './maps-city';

export type Wx = 'sunny' | 'cloudy' | 'rain' | 'snow' | 'storm';
export type Sky = 'dawn' | 'day' | 'sunset' | 'night';

const DU = [1, 0, -1, 0], DV = [0, 1, 0, -1];
const PAD = 36; // px beyond the viewBox where vehicles spawn and leave
export const onScreen = (u: number, v: number, pad = 0) => {
  const x = 200 + (u - v) * 11, y = -30 + (u + v) * 6.35;
  return x > -pad && x < 400 + pad && y > -pad && y < 260 + pad;
};
const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
const angDiff = (a: number, b: number) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };

/* ------------------------------------------------------------------ paths */
type Pt = { x: number; y: number; tx: number; ty: number };
export class Seg {
  len: number; lut: number[] | null = null;
  lane: Lane | null = null; node: Node | null = null; turn = 0; limit = 9; din = 0; out: Lane | null = null;
  constructor(public ax: number, public ay: number, public bx: number, public by: number, public cx = NaN, public cy = NaN) {
    if (Number.isNaN(cx)) this.len = Math.hypot(bx - ax, by - ay);
    else {
      const lut = [0]; let px = ax, py = ay, s = 0;
      for (let i = 1; i <= 16; i++) { const q = this.qp(i / 16); s += Math.hypot(q[0] - px, q[1] - py); px = q[0]; py = q[1]; lut.push(s); }
      this.lut = lut; this.len = s;
    }
  }
  private qp(t: number) {
    const m = 1 - t;
    return [m * m * this.ax + 2 * m * t * this.cx + t * t * this.bx, m * m * this.ay + 2 * m * t * this.cy + t * t * this.by];
  }
  at(d: number, o: Pt) {
    if (!this.lut) {
      const k = this.len ? d / this.len : 0, tx = this.len ? (this.bx - this.ax) / this.len : 1, ty = this.len ? (this.by - this.ay) / this.len : 0;
      o.x = this.ax + (this.bx - this.ax) * k; o.y = this.ay + (this.by - this.ay) * k; o.tx = tx; o.ty = ty; return;
    }
    const L = this.lut; d = clamp(d, 0, this.len);
    let i = 0; while (i < 15 && L[i + 1] < d) i++;
    const t = (i + (d - L[i]) / Math.max(1e-6, L[i + 1] - L[i])) / 16, m = 1 - t;
    o.x = m * m * this.ax + 2 * m * t * this.cx + t * t * this.bx;
    o.y = m * m * this.ay + 2 * m * t * this.cy + t * t * this.by;
    let tx = 2 * m * (this.cx - this.ax) + 2 * t * (this.bx - this.cx), ty = 2 * m * (this.cy - this.ay) + 2 * t * (this.by - this.cy);
    const n = Math.hypot(tx, ty) || 1; o.tx = tx / n; o.ty = ty / n;
  }
}
export interface Node { id: number; u: number; v: number; term: boolean; li: number; ins: Lane[]; outs: Lane[]; turns: Map<number, Seg> }
export interface Lane { id: number; dir: number; from: Node; to: Node; seg: Seg; main: boolean; c: number; w: number; lo: number; wo: number }

/* ------------------------------------------------------------------ agents */
export const M = { Dead: -1, Drive: 0, Phys: 1, Crash: 2, Recover: 3 } as const;
export const K = { Car: 0, Truck: 1, Bus: 2, Plough: 3 } as const;
type K = number; type M = number;
const DIM = [ // half length, half width, mass, vmax
  [0.41, 0.19, 1, 2.4], [0.68, 0.22, 2.6, 1.9], [1.05, 0.23, 3.6, 1.75], [0.74, 0.24, 3, 1.5],
];
export interface Veh {
  id: number; kind: K; hl: number; hw: number; m: number; I: number; vmax: number; col: number;
  mode: M; path: Seg[]; si: number; d: number; v: number; lat: number; latT: number;
  x: number; y: number; th: number; vx: number; vy: number; w: number;
  brake: boolean; ind: number; haz: boolean; hold: Node | null; req: Node | null; reqT: number; reqS: number; mvIn: number; mvTurn: number;
  stop: { seg: Seg; d: number; t: number; kind: 0 | 1; stop?: number; ev?: boolean; who?: Person } | null; done: boolean; timer: number; settle: number;
  rec: { x0: number; y0: number; t0: number; x1: number; y1: number; t1: number; t: number; T: number; seg: Seg; d: number } | null;
  wait: number; fade: number;
}
export interface PEdge { a: PNode; b: PNode; pts: [number, number][]; cum: number[]; len: number; cross: [number, number] | null; side: [number, number] | null; park: boolean }
export interface PNode { x: number; y: number; edges: PEdge[]; term: boolean }
type Step = { x: number; y: number; a?: number; w?: number; parcel?: boolean };
export interface Person {
  id: number; mode: number; // -1 dead, 0 walk, 1 script, 2 wait at stop, 3 wait at crossing
  e: PEdge; d: number; fwd: boolean; sp: number; lat: number; x: number; y: number; z: number; zv: number;
  ox: number; oy: number; ovx: number; ovy: number; a: number; phase: number; pause: number; leave: boolean;
  umb: number; umbDelay: number; parcel: boolean; script: Step[]; si: number; then: 0 | 1; col: number; skin: number; ucol: number;
  stopI: number; prev: PEdge | null; moving: boolean; hop: number;
}
export interface Fx { k: 0 | 1 | 2; x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; T: number; c: number }
export interface Skid { x0: number; y0: number; x1: number; y1: number; t: number }

/* ------------------------------------------------------------------ geometry helpers */
type OBB = { x: number; y: number; c: number; s: number; hl: number; hw: number };
const obbOf = (v: Veh): OBB => ({ x: v.x, y: v.y, c: Math.cos(v.th), s: Math.sin(v.th), hl: v.hl, hw: v.hw });
/** Distance from point to an oriented box (0 inside). */
const ptObb = (b: OBB, px: number, py: number) => {
  const dx = px - b.x, dy = py - b.y;
  const lx = Math.abs(dx * b.c + dy * b.s) - b.hl, ly = Math.abs(-dx * b.s + dy * b.c) - b.hw;
  return Math.hypot(Math.max(lx, 0), Math.max(ly, 0)) + Math.min(Math.max(lx, ly), 0);
};
const corners = (b: OBB) => {
  const r: [number, number][] = [];
  for (const [sx, sy] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) r.push([b.x + sx * b.hl * b.c - sy * b.hw * b.s, b.y + sx * b.hl * b.s + sy * b.hw * b.c]);
  return r;
};
type Hit = { nx: number; ny: number; pen: number; cx: number; cy: number };
function sat(a: OBB, b: OBB): Hit | null {
  const dx = b.x - a.x, dy = b.y - a.y;
  let best = 1e9, nx = 0, ny = 0;
  for (const [ax, ay] of [[a.c, a.s], [-a.s, a.c], [b.c, b.s], [-b.s, b.c]]) {
    const ra = a.hl * Math.abs(a.c * ax + a.s * ay) + a.hw * Math.abs(-a.s * ax + a.c * ay);
    const rb = b.hl * Math.abs(b.c * ax + b.s * ay) + b.hw * Math.abs(-b.s * ax + b.c * ay);
    const dist = dx * ax + dy * ay, o = ra + rb - Math.abs(dist);
    if (o <= 0) return null;
    if (o < best) { best = o; const sg = dist < 0 ? -1 : 1; nx = ax * sg; ny = ay * sg; }
  }
  let cx = 0, cy = 0, n = 0;
  for (const [px, py] of corners(b)) if (ptObb(a, px, py) <= 1e-3) { cx += px; cy += py; n++; }
  for (const [px, py] of corners(a)) if (ptObb(b, px, py) <= 1e-3) { cx += px; cy += py; n++; }
  if (n) { cx /= n; cy /= n; } else { cx = (a.x + b.x) / 2; cy = (a.y + b.y) / 2; }
  return { nx, ny, pen: best, cx, cy };
}

/* ------------------------------------------------------------------ environment */
export interface Env { wx: Wx; sky: Sky }
const envParams = (e: Env) => {
  const night = e.sky === 'night', w = e.wx;
  const vF = w === 'rain' ? 0.78 : w === 'snow' ? 0.6 : w === 'storm' ? 0.72 : 1;
  const s0 = w === 'rain' ? 0.5 : w === 'snow' ? 0.62 : w === 'storm' ? 0.6 : 0.28;
  const T = w === 'rain' ? 0.95 : w === 'snow' ? 1.15 : w === 'storm' ? 1.05 : 0.55;
  let cars = w === 'storm' ? 2 : w === 'snow' ? 4 : 6, trucks = w === 'storm' ? 0 : w === 'snow' ? 1 : 2;
  let people = w === 'storm' ? 2 : w === 'snow' ? 7 : w === 'rain' ? 10 : w === 'cloudy' ? 12 : 14;
  if (night) { cars = Math.max(1, Math.round(cars * 0.65)); trucks = Math.min(trucks, 1); people = Math.max(1, Math.round(people * 0.45)); }
  return { vF, s0, T, cars, trucks, bus: 1, plough: w === 'snow' ? 1 : 0, people, umbrella: w === 'rain' || w === 'storm', hurry: w === 'storm' ? 1.9 : w === 'rain' ? 1.15 : 1 };
};

/* ------------------------------------------------------------------ the sim */
export type Sim = ReturnType<typeof createSim>;

export function createSim(items: Item[], seed = 1) {
  let rs = seed >>> 0 || 1;
  const rnd = () => { rs ^= rs << 13; rs >>>= 0; rs ^= rs >>> 17; rs ^= rs << 5; rs >>>= 0; return rs / 4294967296; };
  const pick = <T>(a: T[]) => a[Math.floor(rnd() * a.length)];

  /* ---------- road network ---------- */
  const nodes: Node[] = [], lanes: Lane[] = [];
  const nmap = new Map<string, Node>();
  const node = (u: number, v: number, term: boolean) => {
    const k = `${Math.round(u * 100)},${Math.round(v * 100)}`;
    let n = nmap.get(k);
    if (!n) { n = { id: nodes.length, u, v, term, li: lights.findIndex(([a, b]) => a === u && b === v), ins: [], outs: [], turns: new Map() }; nodes.push(n); nmap.set(k, n); }
    return n;
  };
  const laneOff = (w: number) => (w <= 1 ? 0.25 : w * 0.23);
  const crosses = (av: boolean, c: number) => {
    if (!av || c === MAIN_U) return () => false;
    const r0 = riverV(c) - RW - 1.3, r1 = riverV(c) + RW + 1.3;
    return (a: number, b: number) => b > r0 && a < r1;
  };
  for (const [list, av] of [[avenues, true], [streets, false]] as const) {
    for (const [c, w] of list) {
      const pos = (t: number): [number, number] => (av ? [c, t] : [t, c]);
      let t0 = NaN, t1 = NaN;
      for (let t = -14; t <= 44; t += 0.05) if (onScreen(...pos(t), PAD)) { if (Number.isNaN(t0)) t0 = t; t1 = t; }
      if (Number.isNaN(t0)) continue;
      const cr = (av ? streets : avenues).filter(([cc]) => cc > t0 + 0.5 && cc < t1 - 0.5);
      const stops = [{ t: t0, n: node(...pos(t0), true), cw: 0 }, ...cr.map(([cc, cw]) => ({ t: cc, n: node(...pos(cc), false), cw })), { t: t1, n: node(...pos(t1), true), cw: 0 }];
      const cut = crosses(av, c), lo = laneOff(w), dir0 = av ? 1 : 0;
      const half = (s: { n: Node; cw: number }) => (s.n.term ? 0 : s.n.li >= 0 ? walkOff(s.cw) + 0.3 : s.cw / 2 + 0.2);
      for (let i = 0; i + 1 < stops.length; i++) {
        const a = stops[i], b = stops[i + 1];
        if (cut(a.t, b.t)) continue;
        const ha = half(a), hb = half(b);
        for (const rev of [false, true]) {
          const dir = rev ? dir0 + 2 : dir0, rd = (dir + 1) % 4;
          const [sx, sy] = pos(rev ? b.t - hb : a.t + ha), [ex, ey] = pos(rev ? a.t + ha : b.t - hb);
          const seg = new Seg(sx + DU[rd] * lo, sy + DV[rd] * lo, ex + DU[rd] * lo, ey + DV[rd] * lo);
          const ln: Lane = { id: lanes.length, dir, from: rev ? b.n : a.n, to: rev ? a.n : b.n, seg, main: w > 1.2, c, w, lo, wo: walkOff(w) };
          seg.lane = ln; seg.limit = 9;
          lanes.push(ln); ln.from.outs.push(ln); ln.to.ins.push(ln);
        }
      }
    }
  }
  const turnSeg = (L: Lane, O: Lane) => {
    const n = L.to, k = L.id * 1000 + O.id;
    let s = n.turns.get(k);
    if (s) return s;
    const ax = L.seg.bx, ay = L.seg.by, bx = O.seg.ax, by = O.seg.ay;
    const turn = O.dir === L.dir ? 0 : O.dir === (L.dir + 1) % 4 ? 1 : -1;
    if (!turn) s = new Seg(ax, ay, bx, by);
    else {
      const dx = DU[L.dir], dy = DV[L.dir], k2 = (bx - ax) * dx + (by - ay) * dy;
      s = new Seg(ax, ay, bx, by, ax + dx * k2, ay + dy * k2);
    }
    s.node = n; s.turn = turn; s.din = L.dir; s.out = O; s.limit = turn === 1 ? 0.8 : turn === -1 ? 1.15 : 9;
    n.turns.set(k, s);
    return s;
  };
  const entries = lanes.filter((l) => l.from.term);
  const straightLanes = lanes;

  /* ---------- signals ---------- */
  const CYC = [7, 1.6, 1.2, 6, 1.6, 1.2];
  const CT = CYC.reduce((a, b) => a + b, 0);
  const lOff = lights.map((_, i) => (i * 5.3) % CT);
  let time = 0;
  /** 2 green, 1 amber, 0 red. axis 1 = traffic along v (avenues), 0 = along u. */
  const sig = (li: number, axis: number) => {
    let t = (time + lOff[li]) % CT;
    let ph = 0; while (t >= CYC[ph]) { t -= CYC[ph]; ph++; }
    const mine = axis === 1 ? 0 : 3;
    return ph === mine ? 2 : ph === mine + 1 ? 1 : 0;
  };
  /** Seconds of green left for an axis (0 if not green). */
  const greenLeft = (li: number, axis: number) => {
    let t = (time + lOff[li]) % CT;
    let ph = 0; while (t >= CYC[ph]) { t -= CYC[ph]; ph++; }
    return ph === (axis === 1 ? 0 : 3) ? CYC[ph] - t : 0;
  };

  /* ---------- static colliders ---------- */
  const boxes = items.filter((it) => it.kind === 'box') as { u0: number; u1: number; v0: number; v1: number }[];
  /** Doors only exist where a building is: a point just inside some footprint. */
  const inBox = (x: number, y: number) => boxes.some((b) => x > b.u0 && x < b.u1 && y > b.v0 && y < b.v1);
  const statics: OBB[] = [];
  for (const it of items) {
    const [u0, u1, v0, v1] = footprint(it);
    const pad = it.kind === 'tree' ? 0.16 : it.kind === 'pole' ? 0.07 : it.kind === 'para' ? 0.05 : 0;
    statics.push({ x: (u0 + u1) / 2, y: (v0 + v1) / 2, c: 1, s: 0, hl: (u1 - u0) / 2 + pad, hw: (v1 - v0) / 2 + pad });
  }
  for (let u = -14; u < 44; u += 0.5) {
    if (u + 0.5 > MAIN_U - bridgeHalf && u < MAIN_U + bridgeHalf) continue;
    const a = riverV(u), b = riverV(u + 0.5);
    const v0 = Math.min(a, b) - RW + 0.15, v1 = Math.max(a, b) + RW - 0.15;
    statics.push({ x: u + 0.25, y: (v0 + v1) / 2, c: 1, s: 0, hl: 0.25, hw: (v1 - v0) / 2 });
  }
  { // back parapet
    const u = MAIN_U - bridgeHalf, va = riverV(u) - RW - 0.9, vb = riverV(u) + RW + 0.9;
    statics.push({ x: u, y: (va + vb) / 2, c: 1, s: 0, hl: 0.05, hw: (vb - va) / 2 });
  }

  /* ---------- sidewalks ---------- */
  const pnodes: PNode[] = [], pedges: PEdge[] = [];
  const pmap = new Map<string, PNode>();
  const pnode = (x: number, y: number, term = false) => {
    const k = `${Math.round(x * 100)},${Math.round(y * 100)}`;
    let n = pmap.get(k);
    if (!n) { n = { x, y, edges: [], term }; pnodes.push(n); pmap.set(k, n); }
    return n;
  };
  const pedge = (pts: [number, number][], cross: [number, number] | null, side: [number, number] | null, park = false, aTerm = false, bTerm = false) => {
    const a = pnode(...pts[0], aTerm), b = pnode(...pts[pts.length - 1], bTerm);
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const e: PEdge = { a, b, pts, cum, len: cum[cum.length - 1], cross, side, park };
    if (e.len < 0.05) return e;
    a.edges.push(e); b.edges.push(e); pedges.push(e);
    return e;
  };
  // Junction points where the park path meets the avenue sidewalks.
  const pA = parkPts[0], pB = parkPts[parkPts.length - 1];
  const jA: [number, number] = [5 + walkOff(1), pA[1]], jB: [number, number] = [MAIN_U - walkOff(1.8), pB[1]];
  for (const [list, av] of [[avenues, true], [streets, false]] as const) {
    for (const [c, w] of list) {
      const o = walkOff(w);
      for (const sg of [-1, 1]) {
        const lc = c + sg * o;
        const pos = (t: number): [number, number] => (av ? [lc, t] : [t, lc]);
        let t0 = NaN, t1 = NaN;
        for (let t = -14; t <= 44; t += 0.05) if (onScreen(...pos(t), 14)) { if (Number.isNaN(t0)) t0 = t; t1 = t; }
        if (Number.isNaN(t0)) continue;
        // Break points: corners of each crossing road.
        type BP = { t: number; k: 'term' | 'c0' | 'c1' | 'j'; li?: number };
        const bps: BP[] = [{ t: t0, k: 'term' }];
        for (const [cc, cw] of av ? streets : avenues) {
          const co = walkOff(cw);
          if (cc - co <= t0 + 0.3 || cc + co >= t1 - 0.3) continue;
          const li = lights.findIndex(([a, b]) => (av ? a === c && b === cc : a === cc && b === c));
          bps.push({ t: cc - co, k: 'c0', li }, { t: cc + co, k: 'c1', li });
        }
        if (av && c === 5 && sg === 1) bps.push({ t: jA[1], k: 'j' });
        if (av && c === MAIN_U && sg === -1) bps.push({ t: jB[1], k: 'j' });
        bps.push({ t: t1, k: 'term' });
        bps.sort((a, b) => a.t - b.t);
        const side: [number, number] = av ? [sg, 0] : [0, sg];
        for (let i = 0; i + 1 < bps.length; i++) {
          const a = bps[i], b = bps[i + 1];
          if (a.k === 'c0' && b.k === 'c1') {
            // Across the crossing road: only on zebras.
            if ((a.li ?? -1) >= 0) pedge([pos(a.t), pos(b.t)], [a.li!, av ? 1 : 0], null);
            continue;
          }
          if (av && c !== MAIN_U) {
            const r0 = riverV(lc) - RW - 0.95, r1 = riverV(lc) + RW + 0.95;
            if (b.t > r0 && a.t < r1) {
              // Dead-end stubs down to the river bank.
              if (a.t < r0) pedge([pos(a.t), pos(r0)], null, side, false, a.k === 'term');
              if (b.t > r1) pedge([pos(r1), pos(b.t)], null, side, false, false, b.k === 'term');
              continue;
            }
          }
          if (av && c === MAIN_U) {
            // Over the bridge: step in to walk inside the parapet.
            const bu = c + sg * (bridgeHalf - 0.17);
            const vn = riverV(bu) - RW - 1.0, vs = riverV(bu) + RW + 1.0;
            if (a.t < vn - 0.4 && b.t > vs + 0.4) {
              pedge([pos(a.t), [lc, vn - 0.4], [bu, vn], [bu, vs], [lc, vs + 0.4], pos(b.t)], null, null, false, a.k === 'term', b.k === 'term');
              continue;
            }
          }
          pedge([pos(a.t), pos(b.t)], null, side, false, a.k === 'term', b.k === 'term');
        }
      }
    }
  }
  pedge([jA, ...parkPts, jB], null, null, true);

  const nearestEdge = (x: number, y: number) => {
    let best = 1e9, be = pedges[0], bd = 0;
    for (const e of pedges) {
      if (e.cross) continue;
      for (let i = 0; i + 1 < e.pts.length; i++) {
        const [ax, ay] = e.pts[i], [bx, by] = e.pts[i + 1];
        const L = e.cum[i + 1] - e.cum[i]; if (L < 1e-6) continue;
        const k = clamp(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / (L * L), 0, 1);
        const dd = Math.hypot(ax + (bx - ax) * k - x, ay + (by - ay) * k - y);
        if (dd < best) { best = dd; be = e; bd = e.cum[i] + k * L; }
      }
    }
    return { e: be, d: bd, dist: best };
  };
  const edgeAt = (e: PEdge, d: number): [number, number, number, number] => {
    d = clamp(d, 0, e.len);
    let i = 0; while (i < e.pts.length - 2 && e.cum[i + 1] < d) i++;
    const L = e.cum[i + 1] - e.cum[i] || 1, k = (d - e.cum[i]) / L;
    const [ax, ay] = e.pts[i], [bx, by] = e.pts[i + 1];
    return [ax + (bx - ax) * k, ay + (by - ay) * k, (bx - ax) / L, (by - ay) / L];
  };
  // Bus stops on the sidewalk graph.
  const stops = busStops.map((s) => {
    const px = s.dir === 1 ? MAIN_U - walkOff(1.8) : MAIN_U + walkOff(1.8);
    const ne = nearestEdge(px, s.v);
    return { ...s, px, e: ne.e, d: ne.d, waiting: [] as Person[] };
  });

  /* ---------- state ---------- */
  const vehicles: Veh[] = [], people: Person[] = [], fx: Fx[] = [], skids: Skid[] = [];
  let env: Env = { wx: 'sunny', sky: 'day' }, prm = envParams(env);
  let nid = 1, stepNo = 0, dirTimer = 0, pTimer = 0, busDir = 1;
  const pointer = { on: false, x: 0, y: 0, vx: 0, vy: 0, grab: null as Veh | null, lx: 0, ly: 0, gx: 0, gy: 0 };
  const stats = { crashes: 0, spawned: 0 };

  const mkVeh = (kind: K): Veh => {
    const [hl, hw, m, vmax] = DIM[kind];
    return {
      id: nid++, kind, hl, hw, m, I: (m * ((2 * hl) ** 2 + (2 * hw) ** 2)) / 12, vmax, col: Math.floor(rnd() * 7),
      mode: M.Drive, path: [], si: 0, d: 0, v: 0, lat: 0, latT: 0, x: 0, y: 0, th: 0, vx: 0, vy: 0, w: 0,
      brake: false, ind: 0, haz: false, hold: null, req: null, reqT: 0, reqS: -9, mvIn: 0, mvTurn: 0,
      stop: null, done: false, timer: 0, settle: 0, rec: null, wait: 0, fade: 0,
    };
  };
  const tmp: Pt = { x: 0, y: 0, tx: 1, ty: 0 };
  const pathAt = (V: Veh, off: number, o: Pt) => {
    let i = V.si, d = V.d + off;
    while (d < 0 && i > 0) { i--; d += V.path[i].len; }
    while (d > V.path[i].len && i < V.path.length - 1) { d -= V.path[i].len; i++; }
    const s = V.path[i];
    s.at(clamp(d, 0, s.len), o);
    const e = d < 0 ? d : d > s.len ? d - s.len : 0;
    o.x += o.tx * e; o.y += o.ty * e;
  };
  const tmpR: Pt = { x: 0, y: 0, tx: 1, ty: 0 };
  /** Pose on the path: the body is the chord between its front and rear axles, so long vehicles cut corners instead of swinging out. */
  const place = (V: Veh) => {
    const k = V.hl * 0.7;
    pathAt(V, k, tmp); pathAt(V, -k, tmpR);
    let tx = tmp.x - tmpR.x, ty = tmp.y - tmpR.y; const n = Math.hypot(tx, ty) || 1; tx /= n; ty /= n;
    V.x = (tmp.x + tmpR.x) / 2 - ty * V.lat; V.y = (tmp.y + tmpR.y) / 2 + tx * V.lat;
    V.th = Math.atan2(ty, tx); V.vx = tx * V.v; V.vy = ty * V.v;
  };
  const chooseNext = (V: Veh, L: Lane) => {
    const n = L.to;
    let opts = n.outs.filter((o) => o.dir !== (L.dir + 2) % 4);
    if (!opts.length) return null;
    if (V.kind === K.Bus) { const st = opts.find((o) => o.dir === L.dir); if (st) return st; }
    const excess = countKind(V.kind) > target(V.kind);
    if (excess) { const ex = opts.filter((o) => o.to.term); if (ex.length && rnd() < 0.7) return pick(ex); }
    // Big vehicles keep to the main roads where they can.
    if (V.kind !== K.Car) { const mn = opts.filter((o) => o.main); if (mn.length && rnd() < 0.6) opts = mn; }
    let tot = 0; const wts = opts.map((o) => { const w = o.dir === L.dir ? 0.55 : o.dir === (L.dir + 1) % 4 ? 0.25 : 0.2; tot += w; return w; });
    let r = rnd() * tot;
    for (let i = 0; i < opts.length; i++) { r -= wts[i]; if (r <= 0) return opts[i]; }
    return opts[opts.length - 1];
  };
  const extend = (V: Veh) => {
    for (let guard = 0; guard < 3; guard++) {
      const last = V.path[V.path.length - 1];
      const ahead = V.path.length - 1 - V.si;
      if (ahead >= 2) return;
      const L = last.lane ?? last.out;
      if (!L || L.to.term) return;
      if (last.lane) {
        const O = chooseNext(V, L); if (!O) return;
        V.path.push(turnSeg(L, O), O.seg);
      } else return;
    }
  };
  const countKind = (k: K) => { let n = 0; for (const v of vehicles) if (v.kind === k && v.mode !== M.Dead) n++; return n; };
  const target = (k: K) => (k === K.Car ? prm.cars : k === K.Truck ? prm.trucks : k === K.Bus ? prm.bus : prm.plough);

  /** True if no vehicle body lies within [d0, d1] along a lane (sampled). */
  const laneFree = (seg: Seg, d0: number, d1: number, self?: Veh, r = 0.12) => {
    for (let d = Math.max(0, d0); d <= Math.min(seg.len, d1) + 1e-6; d += 0.2) {
      seg.at(d, tmp);
      for (const o of vehicles) if (o !== self && o.mode !== M.Dead && ptObb(obbOf(o), tmp.x, tmp.y) < r + 0.05) return false;
    }
    return true;
  };
  const spawnVeh = (kind: K, lane: Lane, d: number, v: number) => {
    const V = mkVeh(kind);
    V.path = [lane.seg]; V.si = 0; V.d = d; V.v = v;
    if (kind === K.Bus) V.col = 0;
    extend(V); place(V); vehicles.push(V); stats.spawned++;
    return V;
  };

  /* ---------- reservations ---------- */
  const conflict = (a: Veh, b: Veh) => {
    if (a.mvIn === b.mvIn) return false;
    if ((a.kind !== K.Car && a.mvTurn) || (b.kind !== K.Car && b.mvTurn)) return true; // long vehicles sweep wide
    if ((a.mvIn + 2) % 4 === b.mvIn) return a.mvTurn === -1 || b.mvTurn === -1;
    return !(a.mvTurn === 1 && b.mvTurn === 1 && a.kind === K.Car && b.kind === K.Car); // long vehicles sweep wide
  };
  const release = (V: Veh) => { V.hold = null; V.req = null; };
  const canEnter = (V: Veh, n: Node) => {
    for (const o of vehicles) {
      if (o === V || o.mode === M.Dead) continue;
      if (o.hold === n && conflict(V, o)) return false;
      if (o.req === n && o.reqS >= stepNo - 1 && o.reqT < V.reqT && conflict(V, o)) return false;
    }
    return true;
  };

  /* ---------- mode changes ---------- */
  const toPhys = (V: Veh) => {
    if (V.mode === M.Phys) return;
    if (V.mode === M.Drive) { V.vx = Math.cos(V.th) * V.v; V.vy = Math.sin(V.th) * V.v; }
    if (V.mode === M.Recover) { V.vx = V.vy = 0; }
    release(V); V.stop = null; V.mode = M.Phys; V.settle = 0; V.haz = true; V.ind = 0; V.brake = true; V.rec = null;
  };

  /* ---------- drive step ---------- */
  const samp: Pt = { x: 0, y: 0, tx: 1, ty: 0 };
  const near: Veh[] = [];
  const driveStep = (V: Veh, dt: number) => {
    extend(V);
    const vmax = V.vmax * prm.vF * (V.path[V.si].lane?.main ? 1.08 : 1);
    const T = prm.T, s0 = prm.s0, bc = 2.4;
    let vT = vmax;
    // Speed limits of segments ahead (turns).
    {
      let acc = -V.d;
      for (let i = V.si; i < V.path.length && acc < 6; i++) {
        const s = V.path[i];
        const dist = Math.max(0, acc - V.hl * 0.3);
        vT = Math.min(vT, Math.sqrt(s.limit * s.limit * prm.vF + 2 * bc * dist));
        acc += s.len;
      }
    }
    // Obstacles along the path ahead.
    const LA = Math.max(2.2, (V.v * V.v) / (2 * bc) + V.v * T + s0 + 1.2);
    near.length = 0;
    for (const o of vehicles) if (o !== V && o.mode !== M.Dead && Math.abs(o.x - V.x) < LA + 2.6 && Math.abs(o.y - V.y) < LA + 2.6) near.push(o);
    let gap = 1e9;
    {
      let i = V.si, d = V.d + V.hl + 0.08, s = 0.08;
      const r = V.hw * 0.85 + 0.03;
      outer: while (s < LA && i < V.path.length) {
        const seg = V.path[i];
        if (d > seg.len) { d -= seg.len; i++; continue; }
        seg.at(d, samp);
        const px = samp.x - samp.ty * V.lat * 0.5, py = samp.y + samp.tx * V.lat * 0.5;
        for (const o of near) if (ptObb(obbOf(o), px, py) < r) { gap = s; break outer; }
        for (const p of people) if (p.mode >= 0 && p.a > 0.3 && Math.hypot(p.x + p.ox - px, p.y + p.oy - py) < V.hw + 0.1) { gap = s; break outer; }
        if (pointer.on && !pointer.grab && Math.hypot(pointer.vx, pointer.vy) < 1.2 && Math.hypot(pointer.x - px, pointer.y - py) < V.hw + 0.18) { gap = s; break outer; }
        d += 0.2; s += 0.2;
      }
    }
    // Stop line: signal, reservation, room on the far side.
    const cur = V.path[V.si];
    if (cur.lane && !cur.lane.to.term) {
      const n = cur.lane.to, distStop = cur.len - V.d - V.hl;
      const turnS = V.path[V.si + 1], outS = V.path[V.si + 2];
      // A red that we can still stop for cancels a reservation taken early.
      if (V.hold === n && n.li >= 0 && sig(n.li, cur.lane.dir % 2) === 0 && distStop > (V.v * V.v) / (2 * 3.2) + 0.05) V.hold = null;
      if (V.hold !== n && distStop < (V.v * V.v) / (2 * bc) + 1.4) {
        let ok = !!turnS && !!outS;
        if (ok && n.li >= 0) {
          const st = sig(n.li, cur.lane.dir % 2);
          ok = st === 2 || (st === 1 && distStop < (V.v * V.v) / (2 * 3.2) - 0.05);
        }
        if (ok) {
          V.mvIn = cur.lane.dir; V.mvTurn = turnS.turn;
          if (V.req !== n) { V.req = n; V.reqT = time; }
          V.reqS = stepNo;
          ok = canEnter(V, n) && laneFree(outS, 0, V.hl * 2 + 0.45, V, V.hw);
        } else if (V.req === n) V.req = null;
        if (ok) { V.hold = n; V.req = null; }
        else gap = Math.min(gap, Math.max(0, distStop) + 0.04 + s0 * 0.2);
      }
    }
    // Curb stops (bus stop, truck unloading).
    if (V.stop) {
      let ds = -V.d;
      for (let i = V.si; i < V.path.length; i++) { if (V.path[i] === V.stop.seg) { ds += V.stop.d; break; } ds += V.path[i].len; if (i === V.path.length - 1) ds = 1e9; }
      if (ds < 3) V.latT = V.kind === K.Bus ? 0.12 : 0.09;
      if (ds < 0.12 && V.v < 0.6) {
        V.v = 0; V.haz = V.kind !== K.Bus; V.brake = true;
        if (!V.stop.ev) { V.stop.ev = true; if (V.stop.kind === 0) busArrive(V, V.stop.stop!); else truckUnload(V); }
        V.stop.t -= dt;
        if (V.stop.t > 0 || (V.stop.who && V.stop.who.mode >= 0)) return; // the porter rides along
        V.stop = null; V.done = true; V.latT = 0; V.haz = false;
      } else if (ds < 1e8) vT = Math.min(vT, Math.sqrt(2 * bc * Math.max(0, ds - 0.02)) + 0.05);
    }
    if (gap < 1e8) {
      const g = Math.max(0, gap - s0);
      vT = Math.min(vT, g / T, Math.sqrt(2 * bc * g));
      if (gap < 0.05) vT = 0;
    }
    const prevV = V.v;
    V.v = V.v < vT ? Math.min(vT, V.v + 1.5 * dt) : Math.max(vT, V.v - 7 * dt);
    V.brake = V.v < prevV - 1e-4 || V.v < 0.02;
    V.lat += (V.latT - V.lat) * Math.min(1, dt * 1.6);
    V.d += V.v * dt;
    while (V.d > V.path[V.si].len) {
      const s = V.path[V.si];
      V.d -= s.len;
      if (V.si + 1 >= V.path.length) {
        if (s.lane && s.lane.to.term) { V.mode = M.Dead; release(V); return; } // left the map
        V.d = s.len; V.v = 0; break; // nowhere to go yet: wait at the end
      }
      V.si++;
      const ns = V.path[V.si];
      if (ns.lane && V.kind === K.Truck && !V.done && !V.stop && ns.len > 4 && rnd() < 0.55) {
        const L = ns.lane, rx = DU[(L.dir + 1) % 4], ry = DV[(L.dir + 1) % 4], reach = L.wo - L.lo + 0.34;
        for (let k = 0; k < 4; k++) {
          const d = ns.len * (0.38 + rnd() * 0.26);
          ns.at(d, tmp);
          if (onScreen(tmp.x, tmp.y, -30) && inBox(tmp.x + rx * reach, tmp.y + ry * reach)) { V.stop = { seg: ns, d, t: 5.5, kind: 1 }; break; }
        }
      }
      if (ns.lane && V.kind === K.Bus && ns.lane.main && ns.lane.c === MAIN_U) {
        const st = stops.findIndex((b) => b.dir === (ns.lane!.dir === 1 ? 1 : -1));
        const b = busStops[st];
        const d = ns.lane.dir === 1 ? b.v - ns.ay : ns.ay - b.v;
        if (d > V.hl && d < ns.len - V.hl) V.stop = { seg: ns, d, t: 4, kind: 0, stop: st };
      }
    }
    // Turn indicators: from ~2.5 units before a turn until it is done.
    V.ind = 0;
    { let acc = -V.d; for (let i = V.si; i < V.path.length && acc < 2.6; i++) { if (V.path[i].turn) { V.ind = V.path[i].turn; break; } acc += V.path[i].len; } }
    if (V.stop && V.stop.t < 4 && V.stop.kind === 1) V.ind = 0;
    if (V.hold && V.path[V.si].lane?.from === V.hold && V.d > V.hl + 0.1) V.hold = null;
    if (V.si > 2) { V.path.splice(0, V.si - 1); V.si = 1; }
    place(V);
  };

  /* ---------- physics ---------- */
  const physStep = (V: Veh, dt: number) => {
    const c = Math.cos(V.th), s = Math.sin(V.th);
    if (pointer.grab === V) {
      const rx = pointer.lx * c - pointer.ly * s, ry = pointer.lx * s + pointer.ly * c;
      const gx = V.x + rx, gy = V.y + ry;
      const pvx = V.vx - V.w * ry, pvy = V.vy + V.w * rx;
      const K = 70 * V.m, C = 2 * Math.sqrt(K * V.m) * 0.75;
      let fx = K * (pointer.x - gx) - C * pvx, fy = K * (pointer.y - gy) - C * pvy;
      const fm = Math.hypot(fx, fy), fmax = 160 * V.m;
      if (fm > fmax) { fx *= fmax / fm; fy *= fmax / fm; }
      V.vx += (fx / V.m) * dt; V.vy += (fy / V.m) * dt;
      V.w += ((rx * fy - ry * fx) / V.I) * dt * 0.6;
    }
    // Tyre friction: strong lateral grip, rolling drag forward, damping on spin.
    let vf = V.vx * c + V.vy * s, vl = -V.vx * s + V.vy * c;
    const grip = (pointer.grab === V ? 3 : 7) * (env.wx === 'snow' ? 0.5 : env.wx === 'rain' || env.wx === 'storm' ? 0.75 : 1);
    if (Math.abs(vl) > 0.9 || Math.abs(V.w) > 3) addSkid(V, dt);
    vl -= Math.sign(vl) * Math.min(Math.abs(vl), grip * dt);
    vf -= Math.sign(vf) * Math.min(Math.abs(vf), (pointer.grab === V ? 0.5 : 2.2) * dt);
    V.vx = vf * c - vl * s; V.vy = vf * s + vl * c;
    V.w -= Math.sign(V.w) * Math.min(Math.abs(V.w), 3.2 * dt); V.w *= Math.exp(-1.2 * dt);
    const sp = Math.hypot(V.vx, V.vy);
    if (sp > 10) { V.vx *= 10 / sp; V.vy *= 10 / sp; }
    V.w = clamp(V.w, -14, 14);
    V.x += V.vx * dt; V.y += V.vy * dt; V.th += V.w * dt;
    const still = sp < 0.12 && Math.abs(V.w) < 0.2 && pointer.grab !== V;
    if (V.mode === M.Phys) {
      V.settle = still ? V.settle + dt : 0;
      if (V.settle > 0.35) { V.mode = M.Crash; V.timer = 2.2 + rnd() * 1.3; V.vx = V.vy = V.w = 0; }
    } else if (V.mode === M.Crash) {
      if (V.fade > 0) { V.fade += dt * 1.4; if (V.fade >= 2) V.mode = M.Dead; return; }
      if (!still) V.mode = M.Phys;
      else if ((V.timer -= dt) <= 0) startRecover(V);
    }
    if (!onScreen(V.x, V.y, 70)) { V.mode = M.Dead; if (pointer.grab === V) pointer.grab = null; }
  };
  let skidT = 0;
  const addSkid = (V: Veh, dt: number) => {
    skidT += dt; if (skidT < 0.04) return; skidT = 0;
    const c = Math.cos(V.th), s = Math.sin(V.th);
    for (const sy of [-1, 1]) {
      const x = V.x - c * V.hl * 0.6 - s * sy * V.hw * 0.8, y = V.y - s * V.hl * 0.6 + c * sy * V.hw * 0.8;
      const px = x - V.vx * 0.045, py = y - V.vy * 0.045;
      skids.push({ x0: px, y0: py, x1: x, y1: y, t: 0 });
    }
    while (skids.length > 70) skids.shift();
  };
  const startRecover = (V: Veh) => {
    const cands: { seg: Seg; d: number; cost: number }[] = [];
    for (const L of straightLanes) {
      const s = L.seg;
      if (!onScreen((s.ax + s.bx) / 2, (s.ay + s.by) / 2, 40)) continue;
      const lx = s.bx - s.ax, ly = s.by - s.ay, len = s.len;
      if (len < V.hl * 2 + 0.6) continue;
      const k = clamp(((V.x - s.ax) * lx + (V.y - s.ay) * ly) / (len * len), (V.hl + 0.25) / len, 1 - (V.hl + 0.25) / len);
      const px = s.ax + lx * k, py = s.ay + ly * k;
      cands.push({ seg: s, d: k * len, cost: Math.hypot(px - V.x, py - V.y) + 0.5 * (1 - Math.cos(angDiff(V.th, Math.atan2(ly, lx)))) });
    }
    cands.sort((a, b) => a.cost - b.cost);
    const taken = (x: number, y: number) => vehicles.some((o) => o !== V && o.rec && Math.hypot(o.rec.x1 - x, o.rec.y1 - y) < V.hl + o.hl + 0.4);
    // Ahead of the queue it may have caused first, then behind.
    for (const best of cands.slice(0, 4)) {
      for (const off of [0, 0.6, 1.2, 1.9, 2.7, 3.6, -0.6, -1.2, -2]) {
        const d = best.d + off;
        if (d < V.hl + 0.2 || d > best.seg.len - V.hl - 0.2) continue;
        if (!laneFree(best.seg, d - V.hl - 1.8, d + V.hl + 0.45, V, V.hw)) continue;
        best.seg.at(d, tmp);
        if (taken(tmp.x, tmp.y)) continue;
        const t1 = V.th + angDiff(V.th, Math.atan2(tmp.ty, tmp.tx));
        const dist = Math.hypot(tmp.x - V.x, tmp.y - V.y);
        V.rec = { x0: V.x, y0: V.y, t0: V.th, x1: tmp.x, y1: tmp.y, t1, t: 0, T: clamp(0.7 + dist * 0.45 + Math.abs(t1 - V.th) * 0.3, 0.9, 2.4), seg: best.seg, d };
        V.mode = M.Recover;
        return;
      }
    }
    // Nowhere to rejoin: after a few tries a tow clears it (fades out where it stands).
    if (++V.wait > 5) { V.fade = 1; V.mode = M.Crash; V.timer = 1e9; return; }
    V.timer = 0.6;
  };
  const recoverStep = (V: Veh, dt: number) => {
    const r = V.rec!;
    r.t += dt;
    const k = Math.min(1, r.t / r.T), e = k * k * (3 - 2 * k);
    V.x = r.x0 + (r.x1 - r.x0) * e; V.y = r.y0 + (r.y1 - r.y0) * e; V.th = r.t0 + (r.t1 - r.t0) * e;
    V.vx = V.vy = V.w = 0;
    if (k >= 1) {
      const ob = obbOf(V);
      if (vehicles.some((o) => o !== V && o.mode === M.Drive && sat(ob, obbOf(o)))) return; // wait for the gap
      V.mode = M.Drive; V.path = [r.seg]; V.si = 0; V.d = r.d; V.v = 0; V.lat = V.latT = 0; V.haz = false; V.rec = null; V.stop = null; V.wait = 0;
      V.th = Math.atan2(r.seg.by - r.seg.ay, r.seg.bx - r.seg.ax);
      extend(V); place(V);
    }
  };

  const fxPush = (f: Fx) => { fx.push(f); if (fx.length > 40) fx.shift(); };
  const impact = (x: number, y: number, mag: number, c: number) => {
    stats.crashes++;
    const n = Math.min(4, 1 + Math.floor(mag));
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2, sp = 0.2 + rnd() * 0.5;
      fxPush({ k: 0, x, y, z: 0.1, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: 0.2, t: 0, T: 0.7 + rnd() * 0.4, c });
    }
    if (mag > 1.6) for (let i = 0; i < 3; i++) {
      const a = rnd() * Math.PI * 2, sp = 0.6 + rnd() * 1.2;
      fxPush({ k: 1, x, y, z: 0.3, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: 1.5 + rnd() * 1.5, t: 0, T: 1.6, c });
    }
  };
  const collide = () => {
    // Vehicle pairs: at least one body free (phys/crash).
    for (let i = 0; i < vehicles.length; i++) {
      // Recovering vehicles ghost back to their lane; traffic waits for them instead.
      const a = vehicles[i]; if (a.mode === M.Dead || a.mode === M.Recover) continue;
      for (let j = i + 1; j < vehicles.length; j++) {
        const b = vehicles[j]; if (b.mode === M.Dead || b.mode === M.Recover) continue;
        const free = a.mode !== M.Drive || b.mode !== M.Drive;
        if (!free) continue;
        const rr = a.hl + b.hl + 0.1;
        if (Math.abs(a.x - b.x) > rr || Math.abs(a.y - b.y) > rr) continue;
        const h = sat(obbOf(a), obbOf(b)); if (!h) continue;
        resolve(a, b, h);
      }
    }
    // Free bodies against the city.
    for (const V of vehicles) {
      if (V.mode !== M.Phys && V.mode !== M.Crash) continue;
      const ob = obbOf(V), R = V.hl + 0.05;
      for (const S of statics) {
        if (Math.abs(S.x - V.x) > S.hl + R || Math.abs(S.y - V.y) > S.hw + R) continue;
        const h = sat(ob, S); if (!h) continue;
        resolve(V, null, h);
        ob.x = V.x; ob.y = V.y;
      }
    }
  };
  const resolve = (a: Veh, b: Veh | null, h: Hit) => {
    if (b && a.mode === M.Drive) toPhys(a);
    if (b && b.mode === M.Drive) toPhys(b);
    const ima = 1 / a.m, imb = b ? 1 / b.m : 0, iia = 1 / a.I, iib = b ? 1 / b.I : 0;
    const rax = h.cx - a.x, ray = h.cy - a.y, rbx = b ? h.cx - b.x : 0, rby = b ? h.cy - b.y : 0;
    const vax = a.vx - a.w * ray, vay = a.vy + a.w * rax;
    const vbx = b ? b.vx - b.w * rby : 0, vby = b ? b.vy + b.w * rbx : 0;
    const rvx = vbx - vax, rvy = vby - vay, vn = rvx * h.nx + rvy * h.ny;
    // Positional correction.
    const corr = Math.max(0, h.pen - 0.005) * 0.85 / (ima + imb);
    a.x -= h.nx * corr * ima; a.y -= h.ny * corr * ima;
    if (b) { b.x += h.nx * corr * imb; b.y += h.ny * corr * imb; }
    if (vn >= 0) return;
    if (vn < -0.3) { if (a.mode === M.Crash) a.mode = M.Phys; if (b && b.mode === M.Crash) b.mode = M.Phys; }
    const rna = rax * h.ny - ray * h.nx, rnb = rbx * h.ny - rby * h.nx;
    const e = b ? 0.3 : 0.25;
    const j = (-(1 + e) * vn) / (ima + imb + rna * rna * iia + rnb * rnb * iib);
    const jx = j * h.nx, jy = j * h.ny;
    a.vx -= jx * ima; a.vy -= jy * ima; a.w -= (rax * jy - ray * jx) * iia;
    if (b) { b.vx += jx * imb; b.vy += jy * imb; b.w += (rbx * jy - rby * jx) * iib; }
    // Friction along the contact.
    const tx = -h.ny, ty = h.nx, vt = rvx * tx + rvy * ty;
    const jt = clamp(-vt / (ima + imb), -0.35 * j, 0.35 * j);
    a.vx -= tx * jt * ima; a.vy -= ty * jt * ima;
    if (b) { b.vx += tx * jt * imb; b.vy += ty * jt * imb; }
    if (-vn > 0.9) impact(h.cx, h.cy, -vn, b ? b.col : a.col);
  };

  /* ---------- pointer ---------- */
  const shove = (dt: number) => {
    if (!pointer.on || pointer.grab) return;
    const sp = Math.hypot(pointer.vx, pointer.vy);
    if (sp < 2.6) return; // only a brisk sweep knocks cars; slow moves just hover
    for (const V of vehicles) {
      if (V.mode === M.Dead) continue;
      const dist = ptObb(obbOf(V), pointer.x, pointer.y);
      if (dist > 0.3) continue;
      const fall = 1 - Math.max(0, dist) / 0.3;
      const rvx = pointer.vx - V.vx, rvy = pointer.vy - V.vy;
      if (rvx * pointer.vx + rvy * pointer.vy <= 0) continue;
      if (V.mode === M.Drive || V.mode === M.Recover) toPhys(V);
      const k = fall * (1 - Math.exp(-16 * dt)) / Math.pow(V.m, 0.7);
      const dvx = rvx * k, dvy = rvy * k;
      V.vx += dvx; V.vy += dvy;
      const rx = pointer.x - V.x, ry = pointer.y - V.y;
      V.w += ((rx * dvy - ry * dvx) * V.m) / V.I * 0.5;
      if (V.mode === M.Crash) V.mode = M.Phys;
    }
  };
  const shock = (x: number, y: number) => {
    fxPush({ k: 2, x, y, z: 0, vx: 0, vy: 0, vz: 0, t: 0, T: 0.6, c: 0 });
    for (const V of vehicles) {
      if (V.mode === M.Dead) continue;
      const dx = V.x - x, dy = V.y - y, d = Math.hypot(dx, dy);
      if (d > 1.9) continue;
      toPhys(V);
      const mag = (3.4 * (1 - d / 1.9)) / Math.sqrt(V.m);
      V.vx += (dx / (d || 1)) * mag; V.vy += (dy / (d || 1)) * mag;
      V.w += (rnd() - 0.5) * 6 / V.m;
      V.mode = M.Phys;
    }
    for (const p of people) if (p.mode >= 0) { const d = Math.hypot(p.x - x, p.y - y); if (d < 2.2) dodge(p, x, y, 2.2); }
  };
  const vehicleAt = (x: number, y: number) => {
    let best: Veh | null = null, bd = 0.22;
    for (const V of vehicles) {
      if (V.mode === M.Dead) continue;
      const d = ptObb(obbOf(V), x, y);
      if (d < bd) { bd = d; best = V; }
    }
    return best;
  };
  const grab = (x: number, y: number) => {
    const V = vehicleAt(x, y);
    if (!V) return false;
    toPhys(V);
    const c = Math.cos(V.th), s = Math.sin(V.th), dx = x - V.x, dy = y - V.y;
    pointer.lx = clamp(dx * c + dy * s, -V.hl, V.hl); pointer.ly = clamp(-dx * s + dy * c, -V.hw, V.hw);
    pointer.grab = V; pointer.x = x; pointer.y = y;
    return true;
  };
  const drop = () => {
    const V = pointer.grab; pointer.grab = null;
    if (V) { const sp = Math.hypot(V.vx, V.vy); if (sp > 9) { V.vx *= 9 / sp; V.vy *= 9 / sp; } }
  };

  /* ---------- people ---------- */
  const mkPerson = (): Person => ({
    id: nid++, mode: 0, e: pedges[0], d: 0, fwd: true, sp: 0.42 + rnd() * 0.2, lat: 0.05 + rnd() * 0.05, x: 0, y: 0, z: 0, zv: 0,
    ox: 0, oy: 0, ovx: 0, ovy: 0, a: 1, phase: rnd() * 10, pause: 0, leave: false,
    umb: prm.umbrella ? 1 : 0, umbDelay: rnd() * 1.6, parcel: false, script: [], si: 0, then: 0, col: Math.floor(rnd() * 8), skin: Math.floor(rnd() * 3), ucol: Math.floor(rnd() * 5),
    stopI: -1, prev: null, moving: true, hop: 0,
  });
  const walkable = pedges.filter((e) => !e.cross && !e.park);
  const placeP = (p: Person) => {
    const [x, y, tx, ty] = edgeAt(p.e, p.d);
    const sg = p.fwd ? 1 : -1;
    p.x = x - ty * sg * p.lat; p.y = y + tx * sg * p.lat;
  };
  const spawnPerson = (atDoor: boolean, init = false) => {
    const p = mkPerson();
    if (init || atDoor) {
      const e = init && rnd() < 0.18 ? pedges.find((q) => q.park)! : pick(walkable.filter((q) => q.side && onScreen(...edgeAt(q, q.len / 2).slice(0, 2) as [number, number], -10)));
      if (!e) return;
      p.e = e; p.d = rnd() * e.len; p.fwd = rnd() < 0.5; placeP(p);
      if (!init && e.side) {
        const [sx, sy] = e.side;
        let k = 0;
        while (!inBox(p.x + sx * 0.32, p.y + sy * 0.32) && k++ < 12) { p.d = rnd() * e.len; placeP(p); }
        if (k > 12) return;
        const ex = p.x, ey = p.y;
        p.x += sx * 0.32; p.y += sy * 0.32; p.a = 0; p.mode = 1;
        p.script = [{ x: p.x, y: p.y, a: 1 }, { x: ex, y: ey }]; p.si = 0; p.then = 0;
      }
    } else {
      const ends = pnodes.filter((n) => n.term && n.edges.length);
      const n = pick(ends); if (!n) return;
      const e = n.edges[0]; p.e = e; p.fwd = e.a === n; p.d = p.fwd ? 0 : e.len; placeP(p);
    }
    if (p.e.park) p.sp *= 0.8;
    people.push(p);
  };
  const dodge = (p: Person, x: number, y: number, k: number) => {
    const dx = p.x + p.ox - x, dy = p.y + p.oy - y, d = Math.hypot(dx, dy) || 1;
    p.ovx += (dx / d) * k; p.ovy += (dy / d) * k;
    if (p.z <= 0.001 && p.hop <= 0) { p.zv = 2.2 + rnd() * 0.5; p.hop = 0.9; }
    p.pause = Math.max(p.pause, 0.5);
  };
  const busArrive = (V: Veh, si: number) => {
    const st = stops[si];
    const c = Math.cos(V.th), s = Math.sin(V.th);
    const doorX = V.x + c * (V.hl - 0.35) - s * (V.hw + 0.05), doorY = V.y + s * (V.hl - 0.35) + c * (V.hw + 0.05);
    for (const p of st.waiting) { p.mode = 1; p.script = [{ x: doorX, y: doorY }, { x: doorX + s * 0.05, y: doorY - c * 0.05, a: 0 }]; p.si = 0; p.then = 1; }
    st.waiting.length = 0;
    const n = people.filter((p) => p.mode >= 0).length < prm.people + 1 ? Math.floor(rnd() * 2.2) : 0;
    for (let i = 0; i < n; i++) {
      const p = mkPerson(); p.a = 0; p.mode = 1; p.x = doorX + s * 0.05; p.y = doorY - c * 0.05;
      p.e = st.e; p.d = clamp(st.d + (rnd() - 0.5) * 0.6, 0, st.e.len); p.fwd = rnd() < 0.5;
      const [ex, ey] = edgeAt(p.e, p.d);
      p.script = [{ x: doorX, y: doorY, a: 1, w: i * 0.5 }, { x: ex, y: ey }]; p.si = 0; p.then = 0;
      people.push(p);
    }
  };
  const truckUnload = (V: Veh) => {
    const L = V.stop!.seg.lane; if (!L) return;
    const c = Math.cos(V.th), s = Math.sin(V.th);
    const rx = -s, ry = c; // right of travel
    const bx = V.x - c * (V.hl - 0.1) + rx * (V.hw + 0.06), by = V.y - s * (V.hl - 0.1) + ry * (V.hw + 0.06);
    // The door is the one checked when the stop was chosen: straight across from the stop point.
    V.stop!.seg.at(V.stop!.d, tmp);
    const wx = tmp.x + rx * (L.wo - L.lo), wy = tmp.y + ry * (L.wo - L.lo);
    const dx = wx + rx * 0.34, dy = wy + ry * 0.34;
    const p = mkPerson(); p.mode = 1; p.a = 0; p.x = bx; p.y = by; p.col = 4; p.sp = 0.55;
    p.script = [
      { x: bx, y: by, a: 1, w: 0.3, parcel: true }, { x: wx, y: wy, parcel: true }, { x: dx, y: dy, a: 0, parcel: true }, { x: dx, y: dy, w: 1.1 },
      { x: dx, y: dy, a: 1 }, { x: wx, y: wy }, { x: bx, y: by }, { x: bx - c * 0.05, y: by - s * 0.05, a: 0 },
    ];
    p.si = 0; p.then = 1; people.push(p); V.stop!.who = p;
  };
  const walkOK = (e: PEdge) => {
    if (!e.cross) return true;
    const [li, axis] = e.cross;
    // Pedestrians cross with the traffic that runs parallel to them.
    return greenLeft(li, axis) > 2.4;
  };
  const personStep = (p: Person, dt: number) => {
    // Rain gear.
    const want = prm.umbrella ? 1 : 0;
    if (p.umb !== want) { if (p.umbDelay > 0) p.umbDelay -= dt; else p.umb = clamp(p.umb + (want ? dt : -dt) * 2.6, 0, 1); }
    else p.umbDelay = rnd() * 1.6;
    // Scatter from the pointer and from loose vehicles.
    if (pointer.on && (Math.hypot(pointer.vx, pointer.vy) > 0.5 || pointer.grab)) {
      const d = Math.hypot(p.x + p.ox - pointer.x, p.y + p.oy - pointer.y);
      if (d < 0.75) dodge(p, pointer.x, pointer.y, 3 * (1 - d / 0.75) * dt * 8);
    }
    for (const V of vehicles) {
      if (V.mode !== M.Phys && V.mode !== M.Recover) continue;
      const d = ptObb(obbOf(V), p.x + p.ox, p.y + p.oy);
      if (d < 0.5) dodge(p, V.x, V.y, (V.mode === M.Phys ? 6 : 2) * dt * 6 * (1 - d / 0.5));
    }
    // Dodge spring back to the path, hop.
    p.hop -= dt;
    p.ovx += (-14 * p.ox - 5.5 * p.ovx) * dt; p.ovy += (-14 * p.oy - 5.5 * p.ovy) * dt;
    p.ox += p.ovx * dt; p.oy += p.ovy * dt;
    const om = Math.hypot(p.ox, p.oy); if (om > 0.7) { p.ox *= 0.7 / om; p.oy *= 0.7 / om; }
    if (p.z > 0 || p.zv > 0) { p.zv -= 17 * dt; p.z += p.zv * dt; if (p.z <= 0) { p.z = 0; p.zv = 0; } }

    const sp = p.sp * prm.hurry;
    p.moving = false;
    if (p.mode === 1) {
      const st = p.script[p.si];
      if (!st) { if (p.then === 1) p.mode = -1; else { p.mode = 0; } return; }
      p.parcel = !!st.parcel;
      const dx = st.x - p.x, dy = st.y - p.y, d = Math.hypot(dx, dy);
      const stepL = sp * dt;
      if (d > stepL) { p.x += (dx / d) * stepL; p.y += (dy / d) * stepL; p.moving = true; }
      else { p.x = st.x; p.y = st.y; }
      // Fade only on arrival (a doorway, a bus door), never while crossing open ground.
      if (st.a !== undefined && (st.a > p.a ? d <= stepL : d < 0.1)) p.a = clamp(p.a + Math.sign(st.a - p.a) * dt * 2.4, 0, 1);
      if (d <= stepL && (st.a === undefined || Math.abs(p.a - st.a) < 1e-3)) {
        if (st.w && st.w > 0) st.w -= dt; else p.si++;
      }
      if (p.si >= p.script.length) { p.parcel = false; if (p.then === 1) p.mode = -1; else { p.mode = 0; } }
      return;
    }
    if (p.mode === 2) { // waiting at the bus stop
      p.phase += dt * 0.2;
      return;
    }
    if (p.pause > 0) { p.pause -= dt; return; }
    if (p.mode === 3) { // at a crossing, waiting for the green man
      const e = p.e;
      if (walkOK(e)) p.mode = 0; else return;
    }
    // Walk.
    const dir = p.fwd ? 1 : -1;
    p.d += dir * sp * dt; p.moving = true; p.phase += dt * sp * 9;
    // Occasional pauses; bus stops; going home through a door.
    if (!p.e.cross && rnd() < dt * 0.025) p.pause = 0.8 + rnd() * 2.2;
    for (let i = 0; i < stops.length; i++) {
      const st = stops[i];
      if (st.e === p.e && Math.abs(p.d - st.d) < 0.04 && st.waiting.length < 2 && !p.leave && rnd() < 0.5 && !st.waiting.includes(p)) {
        p.mode = 2; st.waiting.push(p); p.stopI = i;
        const off = st.waiting.length === 1 ? 0.18 : -0.22;
        const [x, y] = edgeAt(p.e, clamp(st.d + off, 0, p.e.len)); p.x = x; p.y = y;
        return;
      }
    }
    if (p.leave && p.e.side && p.d > 0.3 && p.d < p.e.len - 0.3 && rnd() < dt * 1.5 && inBox(p.x + p.e.side[0] * 0.32, p.y + p.e.side[1] * 0.32)) {
      const [sx, sy] = p.e.side;
      p.mode = 1; p.script = [{ x: p.x + sx * 0.32, y: p.y + sy * 0.32, a: 0 }]; p.si = 0; p.then = 1;
      return;
    }
    if (p.d < 0 || p.d > p.e.len) {
      const n = p.d < 0 ? p.e.a : p.e.b;
      const over = p.d < 0 ? -p.d : p.d - p.e.len;
      if (n.term) { p.mode = -1; return; }
      let opts = n.edges.filter((e) => e !== p.e);
      if (!opts.length) { // dead end: look at the river, turn round
        p.fwd = !p.fwd; p.d = p.d < 0 ? 0 : p.e.len; p.pause = 1 + rnd() * 2; placeP(p); return;
      }
      if (p.leave) { const t = opts.filter((e) => (e.a === n ? e.b : e.a).term); if (t.length) opts = t; }
      // Crossings are taken less often than walking on.
      const wts = opts.map((e) => (e.cross ? 0.5 : e.park ? 0.8 : 1));
      let r = rnd() * wts.reduce((a, b) => a + b, 0), next = opts[opts.length - 1];
      for (let i = 0; i < opts.length; i++) { r -= wts[i]; if (r <= 0) { next = opts[i]; break; } }
      p.prev = p.e; p.e = next; p.fwd = next.a === n; p.d = p.fwd ? Math.min(over, 0.05) : next.len - Math.min(over, 0.05);
      if (next.cross && !walkOK(next)) { p.mode = 3; p.d = p.fwd ? 0 : next.len; }
    }
    placeP(p);
  };

  /* ---------- director ---------- */
  const director = (dt: number) => {
    dirTimer -= dt; pTimer -= dt;
    if (dirTimer <= 0) {
      dirTimer = 0.6 + rnd() * 0.9;
      const kinds: K[] = [K.Bus, K.Plough, K.Truck, K.Car];
      for (const k of kinds) {
        if (countKind(k) >= target(k)) continue;
        let cand = entries.filter((l) => l.from.term);
        if (k === K.Bus) cand = cand.filter((l) => l.c === MAIN_U && l.dir === (busDir > 0 ? 1 : 3));
        else if (k !== K.Car) cand = cand.filter((l) => l.main || rnd() < 0.3);
        const L = pick(cand);
        if (!L || !laneFree(L.seg, 0, DIM[k][0] * 2 + 1.6)) continue;
        spawnVeh(k, L, DIM[k][0] + 0.05, DIM[k][3] * prm.vF * 0.8);
        if (k === K.Bus) busDir = -busDir;
        break;
      }
    }
    if (pTimer <= 0) {
      pTimer = 0.5 + rnd() * 0.8;
      const alive = people.filter((p) => p.mode >= 0 && !p.leave);
      if (alive.length < prm.people) spawnPerson(rnd() < 0.55);
      else if (alive.length > prm.people) {
        const c = alive.filter((p) => p.mode === 0 || p.mode === 3);
        const p = c.length ? pick(c) : null;
        if (p) p.leave = true;
      }
    }
  };

  /* ---------- public ---------- */
  const step = (dt: number) => {
    time += dt; stepNo++;
    shove(dt);
    for (const V of vehicles) {
      if (V.mode === M.Drive) driveStep(V, dt);
      else if (V.mode === M.Phys || V.mode === M.Crash) physStep(V, dt);
      else if (V.mode === M.Recover) recoverStep(V, dt);
    }
    collide();
    for (const p of people) if (p.mode >= 0) personStep(p, dt);
    for (const s of stops) s.waiting = s.waiting.filter((p) => p.mode === 2);
    for (const f of fx) {
      f.t += dt; f.x += f.vx * dt; f.y += f.vy * dt;
      if (f.k === 1) { f.vz -= 9 * dt; f.z += f.vz * dt; if (f.z < 0) { f.z = 0; f.vz *= -0.3; f.vx *= 0.5; f.vy *= 0.5; } }
      else { f.vx *= Math.exp(-3 * dt); f.vy *= Math.exp(-3 * dt); }
    }
    for (const s of skids) s.t += dt;
    while (fx.length && fx[0].t > fx[0].T) fx.shift();
    while (skids.length && skids[0].t > 6) skids.shift();
    director(dt);
    for (let i = vehicles.length - 1; i >= 0; i--) if (vehicles[i].mode === M.Dead) vehicles.splice(i, 1);
    for (let i = people.length - 1; i >= 0; i--) if (people[i].mode < 0) people.splice(i, 1);
  };
  const setEnv = (e: Env) => { env = e; prm = envParams(e); };
  /** Fill the map at once (first paint and reduced motion): vehicles parked along visible lanes, people on sidewalks. */
  const populate = () => {
    vehicles.length = 0; people.length = 0;
    const want: K[] = [K.Bus, ...Array(prm.plough).fill(K.Plough), ...Array(prm.trucks).fill(K.Truck), ...Array(prm.cars).fill(K.Car)];
    const vis = lanes.filter((l) => onScreen((l.seg.ax + l.seg.bx) / 2, (l.seg.ay + l.seg.by) / 2, -20) && l.seg.len > 2.6);
    for (const k of want) {
      for (let tries = 0; tries < 30; tries++) {
        const L = k === K.Bus ? pick(vis.filter((l) => l.c === MAIN_U && l.main)) : pick(vis);
        if (!L) break;
        const hl = DIM[k][0], d = hl + 0.3 + rnd() * (L.seg.len - 2 * hl - 1.2);
        if (d < hl || !laneFree(L.seg, d - hl - 0.6, d + hl + 0.6)) continue;
        spawnVeh(k, L, d, DIM[k][3] * prm.vF * 0.7);
        break;
      }
    }
    for (let i = 0; i < prm.people; i++) spawnPerson(true, true);
    for (const p of people) p.umb = prm.umbrella ? 1 : 0;
  };

  return {
    vehicles, people, fx, skids, pointer, stats, lanes, nodes, pedges, statics,
    get time() { return time; }, get env() { return env; },
    sig, step, setEnv, populate, grab, drop, shock, vehicleAt,
    obbOf, sat, ptObb, inBox,
  };
}
