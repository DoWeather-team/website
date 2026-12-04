// Smart Map city geometry, shared by the build (Maps.astro renders it) and the client
// (traffic needs the same footprints for painter's order and collisions).
// World units (u, v) on the ground, z up. Screen = isometric projection into 400 x 260.

export const A = 11, B = 6.35, Z = 6.2, OX = 200, OY = -30;
export const P = (u: number, v: number, z = 0): [number, number] => [OX + (u - v) * A, OY + (u + v) * B - z * Z];
export const r1 = (n: number) => Math.round(n * 10) / 10;
export const path = (pts: [number, number, number?][]) =>
  'M' + pts.map(([u, v, z]) => P(u, v, z ?? 0).map(r1).join(' ')).join('L') + 'Z';

export const riverV = (u: number) => 18.6 + 0.9 * Math.sin(u * 0.3 + 0.5);
export const RW = 1.7;

// Streets: constant-u avenues and constant-v streets (centre, width).
export const avenues: [number, number][] = [[-2, 1], [5, 1], [12.6, 1.8], [20, 1], [27.5, 1]];
export const streets: [number, number][] = [[-3, 1], [4, 1], [11.5, 1.6], [24.6, 1]];
export const MAIN_U = 12.6;
// Only the main avenue crosses the river (on the bridge).
export const bridgeHalf = 0.9;

// Signalised crossings with zebras: [avenue u, street v].
export const lights: [number, number][] = [[12.6, 11.5], [12.6, 4], [20, 11.5], [12.6, 24.6]];
/** Sidewalk line offset from a road's centre line. */
export const walkOff = (w: number) => w / 2 + 0.2;

// Park between the avenues, south of the main street.
export const park = { u0: 5.6, u1: 11.6, v0: 12.4, v1: riverV(8) - RW - 1.0 };
export const parkPts: [number, number][] = (() => {
  const pts: [number, number][] = [];
  for (let i = 0; i <= 12; i++) {
    const k = i / 12;
    const u = park.u0 + 0.3 + k * (park.u1 - park.u0 - 0.6);
    const v = park.v0 + 1 + (park.v1 - park.v0 - 2) * (0.5 + 0.45 * Math.sin(k * 5.2));
    pts.push([u, v]);
  }
  return pts;
})();

// Bus stops: one per direction on the main avenue, between v = 4 and v = 11.5.
// dir: +1 = southbound (+v, kerb on the -u side), -1 = northbound.
export const busStops = [
  { dir: 1, v: 8.0, u0: 11.27, u1: 11.42, v0: 7.45, v1: 8.55 },
  { dir: -1, v: 7.0, u0: 13.78, u1: 13.93, v0: 6.45, v1: 7.55 },
];

export type Box = { kind: 'box'; u0: number; v0: number; u1: number; v1: number; h: number; key: number };
export type Tree = { kind: 'tree'; u: number; v: number; s: number; key: number };
export type Para = { kind: 'para'; u: number; va: number; vb: number; key: number };
export type Pole = { kind: 'pole'; u: number; v: number; li: number; axis: 0 | 1; key: number };
export type Shelter = { kind: 'shelter'; u0: number; v0: number; u1: number; v1: number; key: number };
export type Item = Box | Tree | Para | Pole | Shelter;

export const tower = { u0: 21.6, v0: 12.7, u1: 24.4, v1: 15.0, h: 9.5 };

export function buildItems(): Item[] {
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const items: Item[] = [];
  const colsU = [[-1.3, 4.3], [5.7, 11.5], [13.7, 19.3], [20.7, 26.8], [28.2, 34]];
  const rowsN = [[-2.3, 3.3], [4.7, 10.5], [12.5, 15.2]];
  const rowsS = [[22.0, 23.9], [25.3, 31]];

  const addBlock = (u0: number, u1: number, v0: number, v1: number, tall: number) => {
    const nu = u1 - u0 > 5 ? 2 : 1, nv = v1 - v0 > 4 ? 2 : 1;
    const gu = (u1 - u0) / nu, gv = (v1 - v0) / nv;
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const a = u0 + i * gu + 0.25, b = v0 + j * gv + 0.25;
      const c = u0 + (i + 1) * gu - 0.25, d = v0 + (j + 1) * gv - 0.25;
      if (c > tower.u0 - 0.5 && a < tower.u1 + 0.5 && d > tower.v0 - 0.5 && b < tower.v1 + 0.5) continue;
      const h = 1.4 + rnd() * 2.6 * tall + (rnd() > 0.85 ? 2.2 : 0);
      items.push({ kind: 'box', u0: a, v0: b, u1: c, v1: d, h: r1(h), key: (a + c + b + d) / 2 });
    }
  };
  for (const [u0, u1] of colsU) {
    for (const [v0, v1] of rowsN) {
      if (u0 === 5.7 && v0 === 12.5) continue; // park
      addBlock(u0, u1, v0, v1, Math.abs((u0 + u1) / 2 - 15) < 7 ? 1.3 : 1);
    }
    for (const [v0, v1] of rowsS) addBlock(u0, u1, v0, v1, 0.6);
  }
  items.push({ kind: 'box', ...tower, key: (tower.u0 + tower.u1 + tower.v0 + tower.v1) / 2 });

  // Trees: scattered in the park and in rows along both river banks.
  for (let i = 0; i < 16; i++) {
    const u = park.u0 + 0.6 + rnd() * (park.u1 - park.u0 - 1.2);
    const v = park.v0 + 0.6 + rnd() * (park.v1 - park.v0 - 1.2);
    items.push({ kind: 'tree', u, v, s: 0.8 + rnd() * 0.5, key: u + v });
  }
  for (let u = -8; u < 36; u += 1.9) {
    if (avenues.some(([c, w]) => Math.abs(u - c) < w / 2 + 0.6)) continue;
    for (const side of [-1, 1]) {
      const v = riverV(u) + side * (RW + 0.45);
      items.push({ kind: 'tree', u, v, s: 0.75 + rnd() * 0.3, key: u + v });
    }
  }

  // Front (+u) bridge parapet, in short runs so it sorts against trees and traffic.
  {
    const u = MAIN_U + bridgeHalf;
    const va = riverV(u) - RW - 0.9, vb = riverV(u) + RW + 0.9;
    const n = Math.ceil(vb - va);
    for (let i = 0; i < n; i++) {
      const a = va + ((vb - va) * i) / n, b = va + ((vb - va) * (i + 1)) / n;
      items.push({ kind: 'para', u, va: a, vb: b, key: u + (a + b) / 2 });
    }
  }
  // Traffic-light poles: one per approach, on the kerb to the right of the stop line.
  lights.forEach(([cu, cv], li) => {
    const wa = avenues.find(([c]) => c === cu)![1], ws = streets.find(([c]) => c === cv)![1];
    const ka = wa / 2 + 0.14, ks = ws / 2 + 0.14; // kerb offsets
    const sa = walkOff(ws) + 0.3, ss = walkOff(wa) + 0.3; // stop-line offsets
    // Approach +v (southbound): stops at v = cv - sa, kerb on the -u side.
    items.push({ kind: 'pole', u: cu - ka, v: cv - sa, li, axis: 1, key: 0 });
    items.push({ kind: 'pole', u: cu + ka, v: cv + sa, li, axis: 1, key: 0 });
    // Approach +u (eastbound): right is +v.
    items.push({ kind: 'pole', u: cu - ss, v: cv + ks, li, axis: 0, key: 0 });
    items.push({ kind: 'pole', u: cu + ss, v: cv - ks, li, axis: 0, key: 0 });
  });
  for (const it of items) if (it.kind === 'pole') it.key = it.u + it.v;
  for (const s of busStops) items.push({ kind: 'shelter', u0: s.u0, v0: s.v0, u1: s.u1, v1: s.v1, key: (s.u0 + s.u1 + s.v0 + s.v1) / 2 });

  items.sort((a, b) => a.key - b.key);
  return items;
}

/** Ground footprint [u0, u1, v0, v1] and screen-space height (world z) of a scene item. */
export function footprint(it: Item): [number, number, number, number, number] {
  switch (it.kind) {
    case 'box': return [it.u0, it.u1, it.v0, it.v1, it.h];
    case 'tree': return [it.u, it.u, it.v, it.v, 1.5 * it.s + 1];
    case 'para': return [it.u, it.u, it.va, it.vb, 0.3];
    case 'pole': return [it.u, it.u, it.v, it.v, 1.4];
    case 'shelter': return [it.u0, it.u1, it.v0, it.v1, 0.8];
  }
}
