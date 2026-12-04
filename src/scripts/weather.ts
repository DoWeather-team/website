// Live weather for the hero sky: a demo condition that changes every 10 s
// (clear, cloudy, rain, snow, storm) drawn in raw WebGL over the flat sky field.
// The Blender cloud renders are the cloud textures, warped by the pointer; rain,
// snow, sun rays, stars and lightning are one procedural full-screen pass.
// Never runs under reduced motion; pauses off-screen, in hidden tabs and on demand.

type Wx = 'sunny' | 'cloudy' | 'rain' | 'snow' | 'storm';
const ORDER: Wx[] = ['sunny', 'cloudy', 'rain', 'snow', 'storm'];
const CYCLE_MS = 10_000;

// Which cloud slots are out in each condition (2 primary + 5 extra).
const SLOTS: Record<Wx, number[]> = {
  sunny: [1, 1, 0, 0, 0, 0, 0],
  cloudy: [1, 1, 1, 1, 1, 0, 0],
  rain: [1, 1, 1, 1, 1, 1, 1],
  snow: [1, 1, 1, 1, 0, 1, 0],
  storm: [1, 1, 1, 1, 1, 1, 1],
};
// Extra clouds, as fractions of the hero: x, y, width, texture (0 = a, 1 = b), flipped, depth.
const EXTRA = [
  [0.02, -0.04, 0.24, 1, 1, 0.4],
  [0.3, -0.1, 0.36, 0, 0, 0.6],
  [0.52, 0.5, 0.3, 1, 1, 0.9],
  [-0.1, 0.46, 0.32, 0, 0, 0.5],
  [0.76, 0.3, 0.28, 1, 0, 0.7],
];
// Narrow screens: extra clouds stay in the band above the headline's subline.
const EXTRA_NARROW = [
  [-0.28, 0.0, 0.72, 1, 1, 0.4],
  [0.34, -0.07, 0.8, 0, 0, 0.6],
  [0.42, 0.34, 0.66, 1, 1, 0.9],
  [-0.34, 0.22, 0.62, 0, 0, 0.5],
  [0.62, 0.12, 0.6, 1, 0, 0.7],
];

// Cloud shading per condition: tint toward a grey, brightness, opacity.
type Shade = { tint: [number, number, number]; amt: number; bright: number; alpha: number };
const DAY_SHADE: Record<Wx, Shade> = {
  sunny: { tint: [1, 1, 1], amt: 0, bright: 1, alpha: 1 },
  cloudy: { tint: [0.86, 0.89, 0.94], amt: 0.35, bright: 1, alpha: 1 },
  rain: { tint: [0.66, 0.7, 0.77], amt: 0.75, bright: 0.95, alpha: 1 },
  snow: { tint: [0.9, 0.92, 0.95], amt: 0.55, bright: 1.02, alpha: 1 },
  storm: { tint: [0.36, 0.39, 0.46], amt: 0.9, bright: 0.9, alpha: 1 },
};
const NIGHT_SHADE: Shade = { tint: [0.5, 0.56, 0.72], amt: 1, bright: 0.5, alpha: 0.5 };

const VERT = `
attribute vec2 aPos;
uniform vec4 uRect; uniform vec2 uRes; uniform float uPad;
varying vec2 vUv; varying vec2 vPx;
void main(){
  vec2 q = aPos * 0.5 + 0.5; q.y = 1.0 - q.y;
  vec2 px = uRect.xy + q * uRect.zw;
  vPx = px;
  vUv = (q - uPad) / (1.0 - 2.0 * uPad);
  vec2 c = px / uRes * 2.0 - 1.0;
  gl_Position = vec4(c.x, -c.y, 0.0, 1.0);
}`;

const CLOUD_FRAG = `
precision mediump float;
uniform sampler2D uTex;
uniform float uAlpha, uVis, uFlip, uTime, uSeed, uAmt, uBright, uFlash, uR;
uniform vec3 uTint; uniform vec2 uMouse, uPush, uVel;
varying vec2 vUv; varying vec2 vPx;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main(){
  vec2 uv = vUv;
  float t = uTime * 0.05 + uSeed;
  uv += 0.007 * vec2(n(uv * 5.0 + t) - 0.5, n(uv * 5.0 - t + 3.1) - 0.5);
  vec2 d = vPx - uMouse; float dist = length(d);
  float f = exp(-dist * dist / (uR * uR));
  float w = n(vPx * 0.012 + t * 2.0);
  vec2 dir = normalize(d + 40.0 * vec2(w - 0.5, n(vPx * 0.012 - t * 2.0 + 7.0) - 0.5) + 0.0001);
  uv -= dir * f * uPush * (0.5 + w);
  uv -= uVel * f;
  if (uFlip > 0.5) uv.x = 1.0 - uv.x;
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) discard;
  vec4 c = texture2D(uTex, uv);
  if (c.a < 0.002) discard;
  vec3 rgb = c.rgb / c.a;
  float lum = dot(rgb, vec3(0.299, 0.587, 0.114));
  rgb = mix(rgb, vec3(lum) * uTint, uAmt) * (uBright + uFlash);
  // Arriving and leaving clouds evaporate: thin edges go first, the dense core last,
  // broken up by noise, instead of the whole shape fading as one flat silhouette.
  float grain = n(vPx * 0.018 + uSeed * 3.0) * 0.6 + n(vPx * 0.05 - uSeed) * 0.4;
  float body = c.a * 0.55 + grain * 0.45;
  float th = 1.0 - uVis;
  float keep = uVis >= 0.999 ? 1.0 : smoothstep(th, th + 0.22, body + 0.11 * uVis);
  float a = c.a * uAlpha * keep;
  gl_FragColor = vec4(min(rgb, 1.0) * a, a);
}`;

const FX_FRAG = `
precision highp float;
uniform vec2 uRes; uniform float uTime, uDpr;
uniform float uRain, uSnow, uRays, uStars, uFlash, uWind, uHas, uSnowX;
uniform vec2 uMouse, uSun, uMVel; uniform float uSunR, uGuard, uSphere;
const float PI = 3.14159265;
float h1(float x){ return fract(sin(x * 91.345) * 47453.5453); }
float h2(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 15731.743); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
vec4 acc; // premultiplied colour, alpha
void over(vec3 c, float a){ acc.rgb = c * a + acc.rgb * (1.0 - a); acc.a = a + acc.a * (1.0 - a); }
float rainLayer(vec2 p, float s, float speed, float len, float seed){
  p.x += p.y * uWind;
  float colW = 11.0 * s;
  float col = floor(p.x / colW);
  float r = h1(col + seed);
  if (r < 0.35) return 0.0;
  float x = (fract(p.x / colW) - 0.5) * colW;
  float period = 300.0 * s * (0.7 + r);
  float y = fract((p.y - uTime * speed * (0.85 + 0.3 * r)) / period + r * 7.0);
  float L = len * s / period;
  if (y > L) return 0.0;
  return (y / L) * (1.0 - smoothstep(0.35 * s, 0.9 * s, abs(x)));
}
float snowLayer(vec2 p, float cell, float speed, float size, float seed){
  p.y -= uTime * speed;
  p.x -= uSnowX * speed * 1.5;
  p.x += sin(uTime * 0.5 + p.y * 0.012 + seed) * 14.0;
  vec2 id = floor(p / cell); vec2 f = fract(p / cell);
  float r = h2(id + seed);
  if (r < 0.45) return 0.0;
  vec2 c = vec2(h2(id + 1.3 + seed), h2(id + 7.7 + seed)) * 0.7 + 0.15;
  float d = length((f - c) * cell);
  return smoothstep(size, size * 0.25, d) * (0.55 + 0.45 * r);
}
void main(){
  vec2 p = vec2(gl_FragCoord.x, uRes.y * uDpr - gl_FragCoord.y) / uDpr;
  acc = vec4(0.0);
  vec2 md = p - uMouse; float mdist = length(md);
  float R = 120.0;
  // Precipitation thins over the text block under the horizon rule.
  float guard = mix(1.0, 0.3, smoothstep(uGuard - 40.0, uGuard + 10.0, p.y));

  if (uStars > 0.001) {
    vec2 sp = p + (uMouse - uRes * 0.5) * 0.02 * uHas;
    vec2 id = floor(sp / 28.0); vec2 f = fract(sp / 28.0);
    float r = h2(id);
    if (r > 0.86) {
      vec2 c = vec2(h2(id + 3.1), h2(id + 8.4));
      float d = length((f - c) * 28.0);
      float tw = 0.55 + 0.45 * sin(uTime * (0.8 + r * 2.5) + r * 40.0);
      float s = (smoothstep(1.9, 0.0, d) + 0.25 * smoothstep(5.0, 0.0, d)) * tw * smoothstep(uRes.y * 0.85, uRes.y * 0.15, p.y);
      acc.rgb += vec3(1.0, 0.98, 0.92) * s * uStars;
    }
  }

  if (uRays > 0.001) {
    vec2 d = p - uSun; float dist = length(d); float ang = atan(d.y, d.x);
    float rays = pow(0.5 + 0.5 * sin(ang * 13.0 + uTime * 0.06), 6.0)
               + 0.6 * pow(0.5 + 0.5 * sin(ang * 7.3 - uTime * 0.045 + 1.7), 8.0)
               + 0.4 * pow(0.5 + 0.5 * sin(ang * 23.0 + uTime * 0.08 + 3.0), 10.0);
    float fall = exp(-dist / (uRes.y * 0.5)) * smoothstep(uSunR * 0.5, uSunR * 1.5, dist);
    vec2 to = uMouse - uSun;
    float aim = pow(0.5 + 0.5 * cos(ang - atan(to.y, to.x)), 14.0) * uHas;
    float near = 1.0 - smoothstep(0.0, uRes.x * 0.6, length(to));
    float r = (rays * 0.28 + aim * (0.7 + 0.6 * near) * (0.55 + 0.45 * rays)) * fall;
    acc.rgb += vec3(1.0, 0.97, 0.88) * r * uRays * 0.32;
  }

  // A liquid sphere rides the pointer in the rain: it wobbles, stretches with the
  // pointer's speed, dents where drops strike, throws splashes and leaves a dry wake.
  float sIn = 0.0, wake = 0.0, sR = 0.0, sTh = 0.0, sD = 0.0;
  vec2 sQ = vec2(0.0);
  if (uSphere > 0.001) {
    float R0 = 76.0 * (0.35 + 0.65 * uSphere);
    float sp = length(uMVel); vec2 vd = sp > 0.01 ? uMVel / sp : vec2(1.0, 0.0);
    float st = clamp(sp / 140.0, 0.0, 0.3);
    vec2 q = md; float qa = dot(q, vd); vec2 qp = q - qa * vd;
    q = vd * qa / (1.0 + st) + qp * (1.0 + st * 0.6);
    float d = length(q); float th = atan(q.y, q.x);
    vec2 qn = q / max(d, 0.001); // noise sampled on the circle: no seam where atan wraps
    float r = R0 * (1.0 + 0.11 * (vn(qn * 1.6 + vec2(9.0, uTime * 0.7)) - 0.5)
                        + 0.025 * sin(3.0 * th + uTime * 1.7) + 0.018 * sin(5.0 * th - uTime * 2.3));
    for (int k = 0; k < 6; k++) {
      float fk = float(k);
      float c = uTime * 1.5 + fk * 0.37 + h1(fk) * 3.0;
      float id = floor(c), tau = fract(c);
      float a = -PI * 0.5 + (h1(id * 7.1 + fk) - 0.5) * 2.2;
      float da = atan(sin(th - a), cos(th - a));
      r -= R0 * exp(-da * da / 0.05) * 0.09 * sin(tau * PI * 3.0) * (1.0 - tau) * uSphere;
    }
    sIn = smoothstep(1.2, -1.2, d - r);
    float below = p.y - uMouse.y;
    float dx = (p.x + p.y * uWind) - (uMouse.x + uMouse.y * uWind);
    wake = (1.0 - smoothstep(R0 * 0.7, R0 * 0.95, abs(dx))) * smoothstep(0.0, R0 * 0.6, below) * (1.0 - smoothstep(40.0, 420.0, below)) * uSphere;
    sR = r; sTh = th; sD = d; sQ = q;
  }

  if (uRain > 0.001) {
    float a = rainLayer(p, 1.0, 900.0, 34.0, 1.0) * 0.55
            + rainLayer(p + 37.0, 0.75, 700.0, 26.0, 9.0) * 0.4
            + rainLayer(p + 91.0, 0.55, 520.0, 18.0, 23.0) * 0.28;
    float shield = (1.0 - sIn * smoothstep(0.0, 0.4, uSphere)) * (1.0 - wake * 0.92);
    over(vec3(0.93, 0.96, 1.0), min(a, 1.0) * shield * guard * uRain * 0.75);
  }

  if (uSphere > 0.001) {
    float R0 = 76.0 * (0.35 + 0.65 * uSphere);
    // Splashes thrown off the upper surface.
    for (int k = 0; k < 6; k++) {
      float fk = float(k);
      float c = uTime * 1.5 + fk * 0.37 + h1(fk) * 3.0;
      float id = floor(c), tau = fract(c);
      float a = -PI * 0.5 + (h1(id * 7.1 + fk) - 0.5) * 2.2;
      vec2 hit = vec2(cos(a), sin(a)) * R0;
      for (int j = 0; j < 3; j++) {
        float fj = float(j);
        float side = h1(id * 3.3 + fj + fk * 11.0) - 0.5;
        vec2 v = vec2(cos(a), sin(a)) * (80.0 + 70.0 * h1(id + fj * 5.0)) + vec2(side * 200.0, -110.0);
        float tt = tau * 0.55;
        vec2 pos = uMouse + hit + v * tt + vec2(0.0, 900.0) * tt * tt;
        float drop = smoothstep(2.8, 0.6, length(p - pos)) * (1.0 - tau) * step(0.03, tau);
        over(vec3(0.95, 0.97, 1.0), drop * 0.85 * uSphere);
      }
    }
    // The body: clear water, a darker refracted underside, fresnel rim, one hard highlight.
    if (sIn > 0.0) {
      float rr = clamp(sD / max(sR, 1.0), 0.0, 1.0);
      vec3 n = vec3(sQ / max(sR, 1.0), sqrt(max(1.0 - rr * rr, 0.0)));
      vec3 L = normalize(vec3(-0.45, -0.65, 0.62));
      float fres = pow(1.0 - n.z, 2.5);
      float spec = pow(max(dot(reflect(-L, n), vec3(0.0, 0.0, 1.0)), 0.0), 42.0);
      float ripple = 0.5 + 0.5 * sin(sD * 0.22 - uTime * 5.0 + sTh * 2.0);
      over(vec3(0.03, 0.07, 0.15), smoothstep(0.1, 1.0, n.y) * 0.3 * sIn * uSphere);
      over(vec3(0.92, 0.96, 1.0), (0.1 + 0.75 * fres + 0.05 * ripple) * sIn * uSphere);
      acc.rgb += vec3(1.0) * spec * sIn * uSphere * 0.95;
      acc.rgb += vec3(0.9, 0.95, 1.0) * smoothstep(0.7, 1.0, rr) * smoothstep(0.3, 0.9, n.y) * 0.45 * sIn * uSphere;
    }
  }

  if (uSnow > 0.001) {
    vec2 q = p - (md / max(mdist, 1.0)) * R * 0.55 * exp(-mdist * mdist / (R * R)) * uHas;
    float a = snowLayer(q, 64.0, 46.0, 3.6, 1.0)
            + snowLayer(q + 13.0, 44.0, 32.0, 2.6, 5.0) * 0.8
            + snowLayer(q + 29.0, 30.0, 20.0, 1.8, 11.0) * 0.6;
    over(vec3(1.0), min(a, 1.0) * guard * uSnow * 0.9);
  }

  if (uFlash > 0.001) acc.rgb += vec3(0.86, 0.9, 1.0) * uFlash * 0.16 * (1.0 - p.y / uRes.y * 0.7);

  gl_FragColor = vec4(min(acc.rgb, 1.0), min(acc.a, 1.0));
}`;

const FX_VERT = `attribute vec2 aPos; void main(){ gl_Position = vec4(aPos, 0.0, 1.0); }`;

function program(gl: WebGLRenderingContext, vs: string, fs: string) {
  const make = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader');
    return s;
  };
  const p = gl.createProgram()!;
  gl.attachShader(p, make(gl.VERTEX_SHADER, vs));
  gl.attachShader(p, make(gl.FRAGMENT_SHADER, fs));
  gl.bindAttribLocation(p, 0, 'aPos');
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'link');
  const u: Record<string, WebGLUniformLocation | null> = {};
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) {
    const name = gl.getActiveUniform(p, i)!.name;
    u[name] = gl.getUniformLocation(p, name);
  }
  return { p, u };
}

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

export function startWeather() {
  const root = document.documentElement;
  const hero = document.querySelector<HTMLElement>('.hero');
  const art = hero?.querySelector<HTMLElement>('.sky-art');
  if (!hero || !art) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const ui = document.querySelector<HTMLElement>('[data-wx-ui]');
  const nameEl = ui?.querySelector<HTMLElement>('[data-wx-name]');
  const toggle = ui?.querySelector<HTMLButtonElement>('[data-wx-toggle]');
  const names: Record<string, string> = ui ? JSON.parse(ui.dataset.names || '{}') : {};

  let wx: Wx = 'sunny';
  let paused = false;
  let visible = true;
  let followed = false; // a page element that mirrors the weather (the phone) is on screen
  let timer = 0;

  const setWx = (next: Wx) => {
    wx = next;
    root.dataset.wx = next;
    if (nameEl) nameEl.textContent = names[next] || next;
  };
  setWx('sunny');
  // Keep state and label in step with data-wx however it changes.
  new MutationObserver(() => {
    const v = root.dataset.wx as Wx;
    if (v && v !== wx && ORDER.includes(v)) { wx = v; if (nameEl) nameEl.textContent = names[v] || v; }
  }).observe(root, { attributes: true, attributeFilter: ['data-wx'] });
  if (ui) ui.hidden = false;

  const pick = () => {
    const rest = ORDER.filter((w) => w !== wx);
    setWx(rest[Math.floor(Math.random() * rest.length)]);
  };
  const schedule = () => {
    clearInterval(timer);
    if (!paused && (visible || followed) && !document.hidden) timer = window.setInterval(pick, CYCLE_MS);
  };

  // ---- WebGL layer (optional: without it the cycle still tints the sky) ----
  const canvas = art.querySelector<HTMLCanvasElement>('canvas.wx-gl');
  const imgs = [...art.querySelectorAll<HTMLImageElement>('img.cloud')];
  const sunEl = art.querySelector<HTMLElement>('.sun');
  const moonEl = art.querySelector<HTMLElement>('.moon');
  const gl = canvas?.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false });
  let raf = 0;
  let loop: (() => void) | null = null;

  if (canvas && gl && imgs.length >= 2) {
    try {
      const cloudP = program(gl, VERT, CLOUD_FRAG);
      const fxP = program(gl, FX_VERT, FX_FRAG);
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);

      const textures: WebGLTexture[] = [];
      const upload = (img: HTMLImageElement) => {
        const t = gl.createTexture()!;
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        return t;
      };

      const dpr = Math.min(devicePixelRatio || 1, 1.5);
      let W = 0, H = 0;
      type Slot = { x: number; y: number; w: number; h: number; tex: number; flip: number; depth: number; seed: number; vis: number };
      let slots: Slot[] = [];
      let sun = { x: 0, y: 0, r: 60 };
      let guard = 1e5;

      const layout = () => {
        W = art.clientWidth; H = art.clientHeight;
        const cw = Math.round(W * dpr), ch = Math.round(H * dpr);
        if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
        const narrow = W < 860;
        const prim = imgs.slice(0, 2).map((im, i) => ({
          x: im.offsetLeft, y: im.offsetTop, w: im.offsetWidth, h: im.offsetHeight,
          tex: i, flip: 0, depth: i ? 0.8 : 1, seed: i * 3.7, vis: slots[i]?.vis ?? 1,
        }));
        const extra = (narrow ? EXTRA_NARROW : EXTRA).map(([fx, fy, fw, tex, flip, depth], i) => {
          const w = fw * W;
          const im = imgs[tex];
          return { x: fx * W, y: fy * H, w, h: (w * im.naturalHeight) / im.naturalWidth, tex, flip, depth, seed: 11 + i * 5.3, vis: slots[i + 2]?.vis ?? 0 };
        });
        slots = [...prim, ...extra];
        const row = hero.querySelector<HTMLElement>('.horizon');
        guard = row ? row.offsetTop : H;
        if (sunEl) {
          const el = root.dataset.sky === 'night' && moonEl ? moonEl : sunEl;
          sun = { x: el.offsetLeft, y: el.offsetTop, r: el.offsetWidth / 2 };
        }
        // A resized canvas is cleared: paint straight away so it never blinks empty.
        if (textures.length) draw();
      };

      // Pointer, eased.
      const fine = matchMedia('(pointer: fine)').matches;
      const m = { x: -9999, y: -9999, tx: -9999, ty: -9999, has: 0, thas: 0, vx: 0, vy: 0 };
      if (fine) {
        hero.addEventListener('pointermove', (e) => {
          const r = canvas.getBoundingClientRect();
          const x = e.clientX - r.left, y = e.clientY - r.top;
          if (m.tx > -9000) { m.vx = Math.max(-90, Math.min(90, m.vx + (x - m.tx) * 0.6)); m.vy = Math.max(-90, Math.min(90, m.vy + (y - m.ty) * 0.6)); }
          m.tx = x; m.ty = y; m.thas = 1;
          if (m.x < -9000) { m.x = x; m.y = y; }
        }, { passive: true });
        hero.addEventListener('pointerleave', () => { m.thas = 0; });
      }

      // Lightning: soft double pulse, never more than one strike every few seconds.
      let strikeAt = -1, nextStrike = 0;
      hero.addEventListener('pointerdown', (e) => {
        if (wx === 'storm' && !(e.target as Element).closest('button, a')) strikeAt = performance.now() / 1000;
      });
      const flashAt = (t: number) => {
        if (strikeAt < 0) return 0;
        const d = t - strikeAt;
        if (d > 1.2) return 0;
        return Math.exp(-d * 14) + (d > 0.2 ? 0.6 * Math.exp(-(d - 0.2) * 9) : 0);
      };

      const mix = { rain: 0, snow: 0, rays: 0, stars: 0, wind: 0.1 };
      const s0 = root.dataset.sky === 'night' ? NIGHT_SHADE : DAY_SHADE.sunny;
      const shade: Shade = { ...s0, tint: [...s0.tint] as [number, number, number] };
      let last = performance.now();
      // Clouds travel with the wind and wrap around the sky; storms push them faster.
      let drift = 0;
      let sph = 0; // the pointer sphere's own presence: quick in, quicker out, so no ghost rim lingers
      let snowX = 0; // integrated wind for snow, so a wind change never jumps the flakes
      let clock = 0; // motion time: stands still while paused
      let first = true;

      const draw = () => {
        const now = performance.now();
        const dt = Math.min((now - last) / 1000, 0.25);
        last = now;
        const mdt = paused ? 0 : dt;
        clock += mdt;
        const t = clock;
        const rt = now / 1000; // real time: lightning only, so a flash can still fade out
        const night = root.dataset.sky === 'night';
        const target = wx;
        const k = 1 - Math.exp(-dt * 1.6); // ~1.8 s crossfade

        mix.rain = lerp(mix.rain, target === 'rain' ? 1 : target === 'storm' ? 1.25 : 0, k);
        mix.snow = lerp(mix.snow, target === 'snow' ? 1 : 0, k);
        mix.rays = lerp(mix.rays, night ? 0 : target === 'sunny' ? 1 : target === 'cloudy' ? 0.35 : 0, k);
        mix.stars = lerp(mix.stars, night && target === 'sunny' ? 1 : night && target === 'cloudy' ? 0.3 : 0, k);
        const baseWind = target === 'storm' ? 0.3 : target === 'rain' ? 0.12 : target === 'snow' ? 0.2 : 0.05;
        mix.wind = lerp(mix.wind, baseWind + (m.has ? (m.x / W - 0.5) * 0.4 * m.has : 0), k);
        drift += mdt * (16 + 90 * Math.max(mix.wind, 0));
        const sphWant = target === 'rain' || target === 'storm' ? m.has : 0;
        sph = lerp(sph, sphWant, 1 - Math.exp(-dt * (sphWant > sph ? 2.5 : 6)));
        if (sph < 0.004) sph = 0;
        snowX += mdt * mix.wind;

        const sh = night ? NIGHT_SHADE : DAY_SHADE[target];
        shade.amt = lerp(shade.amt, sh.amt, k); shade.bright = lerp(shade.bright, sh.bright, k); shade.alpha = lerp(shade.alpha, sh.alpha, k);
        for (let i = 0; i < 3; i++) shade.tint[i] = lerp(shade.tint[i], sh.tint[i], k);
        // Constant-speed cloud fades (~1.6 s): no long exponential tail of near-invisible shapes.
        const want = SLOTS[target];
        const step = dt / 1.6;
        slots.forEach((s, i) => { s.vis += Math.max(-step, Math.min(step, want[i] - s.vis)); });

        m.has = lerp(m.has, m.thas, 1 - Math.exp(-dt * 4));
        if (m.tx > -9000) { m.x = lerp(m.x, m.tx, 1 - Math.exp(-dt * 10)); m.y = lerp(m.y, m.ty, 1 - Math.exp(-dt * 10)); }
        m.vx *= Math.exp(-dt * 5); m.vy *= Math.exp(-dt * 5);

        if (target === 'storm' && !paused) {
          if (!nextStrike) nextStrike = rt + 2 + Math.random() * 3;
          if (rt > nextStrike) { strikeAt = rt; nextStrike = rt + 4 + Math.random() * 5; }
        } else if (target !== 'storm') nextStrike = 0;
        const flash = flashAt(rt) * Math.min(1, Math.max(0, (mix.rain - 1) / 0.2));

        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);

        // Clouds.
        const sc = Math.min(scrollY / innerHeight, 1);
        const mx = m.has ? (m.x / W - 0.5) : 0, my = m.has ? (m.y / H - 0.5) : 0;
        gl.useProgram(cloudP.p);
        const u = cloudP.u;
        gl.uniform2f(u.uRes, W, H);
        gl.uniform1f(u.uTime, t);
        gl.uniform2f(u.uMouse, m.has > 0.01 ? m.x : -9999, m.y);
        gl.uniform1f(u.uR, 230);
        gl.uniform3f(u.uTint, shade.tint[0], shade.tint[1], shade.tint[2]);
        gl.uniform1f(u.uAmt, shade.amt);
        gl.uniform1f(u.uBright, shade.bright);
        gl.uniform1f(u.uFlash, flash * 0.55);
        const pad = 0.08;
        gl.uniform1f(u.uPad, pad);
        slots.forEach((s, i) => {
          if (s.vis <= 0) return;
          const mrg = s.w * 0.1 + 140;
          const span = W + s.w + 2 * mrg;
          const travel = ((((s.x + s.w + mrg + drift * s.depth) % span) + span) % span) - s.w - mrg - s.x;
          const dx = travel + Math.sin(t * 0.03 + s.seed) * 26 * s.depth - mx * 46 * s.depth + (i === 1 ? 50 : -80) * sc * s.depth;
          const dy = Math.cos(t * 0.025 + s.seed) * 6 * s.depth - my * 20 * s.depth + (i === 1 ? 0.03 : -0.04) * innerHeight * sc;
          const w = s.w / (1 - 2 * pad), h = s.h / (1 - 2 * pad);
          gl.uniform4f(u.uRect, s.x + dx - (w - s.w) / 2, s.y + dy - (h - s.h) / 2, w, h);
          gl.uniform2f(u.uPush, 14 * m.has / s.w, 14 * m.has / s.h);
          gl.uniform2f(u.uVel, (m.vx * 0.22) / s.w, (m.vy * 0.22) / s.h);
          gl.uniform1f(u.uFlip, s.flip);
          gl.uniform1f(u.uSeed, s.seed);
          gl.uniform1f(u.uAlpha, shade.alpha);
          gl.uniform1f(u.uVis, s.vis);
          gl.bindTexture(gl.TEXTURE_2D, textures[s.tex]);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        });

        // Precipitation, rays, stars, lightning.
        gl.useProgram(fxP.p);
        const f = fxP.u;
        gl.uniform2f(f.uRes, W, H);
        gl.uniform1f(f.uDpr, dpr);
        gl.uniform1f(f.uTime, t);
        gl.uniform1f(f.uRain, mix.rain);
        gl.uniform1f(f.uSnow, mix.snow);
        gl.uniform1f(f.uRays, mix.rays);
        gl.uniform1f(f.uStars, mix.stars);
        gl.uniform1f(f.uFlash, flash);
        gl.uniform1f(f.uWind, mix.wind);
        gl.uniform1f(f.uSnowX, snowX);
        gl.uniform1f(f.uHas, m.has);
        gl.uniform2f(f.uMouse, m.has > 0.01 ? m.x : -9999, m.y);
        gl.uniform2f(f.uSun, sun.x, sun.y);
        gl.uniform1f(f.uSunR, sun.r);
        gl.uniform1f(f.uGuard, guard);
        gl.uniform1f(f.uSphere, sph * sph * Math.min(mix.rain * 1.5, 1));
        gl.uniform2f(f.uMVel, m.vx, m.vy);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

        if (first) { first = false; root.classList.add('wx-gl'); }
      };

      const tick = () => { draw(); raf = requestAnimationFrame(tick); };
      loop = () => {
        cancelAnimationFrame(raf);
        if (visible && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(tick); }
      };

      Promise.all(imgs.slice(0, 2).map((im) => im.decode().catch(() => undefined))).then(() => {
        if (!imgs[0].naturalWidth || !imgs[1].naturalWidth) return;
        textures.push(upload(imgs[0]), upload(imgs[1]));
        layout();
        new ResizeObserver(layout).observe(art);
        new MutationObserver(layout).observe(root, { attributes: true, attributeFilter: ['data-sky'] });
        draw();
        loop?.();
      });

      canvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        cancelAnimationFrame(raf);
        loop = null;
        root.classList.remove('wx-gl');
      });
    } catch (err) {
      console.warn('[weather] WebGL layer off:', err);
      root.classList.remove('wx-gl');
    }
  }

  const sync = () => { schedule(); loop?.(); };
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; sync(); }).observe(hero);
  // The cycle keeps turning while something that follows the weather is in view.
  const followers = document.querySelectorAll('[data-phone], [data-wx-follow]');
  if (followers.length) {
    const seen = new Set<Element>();
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => (e.isIntersecting ? seen.add(e.target) : seen.delete(e.target)));
      const was = followed; followed = seen.size > 0;
      if (was !== followed) schedule();
    });
    followers.forEach((f) => io.observe(f));
  }
  document.addEventListener('visibilitychange', sync);
  toggle?.addEventListener('click', () => {
    paused = !paused;
    toggle.toggleAttribute('data-paused', paused);
    toggle.setAttribute('aria-label', (paused ? toggle.dataset.play : toggle.dataset.pause) || '');
    sync();
  });
  sync();
}
