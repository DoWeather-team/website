// One-off generator for the social cards and touch icon in public/.
// Run `node scripts/og-render.mjs`, open http://localhost:4500/ in a browser,
// and the page draws each image on a canvas and posts it back here.
import { createServer } from 'node:http';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const font = readFileSync(`${root}public/fonts/instrument-serif-400-latin.woff2`);
const italic = readFileSync(`${root}public/fonts/instrument-serif-400-italic-latin.woff2`);
const mono = readFileSync(`${root}public/fonts/ibm-plex-mono-500-latin.woff2`);
const cloudImg = readFileSync(`${root}public/sky/cloud-a.webp`);
const targets = new Set(['og-it.png', 'og-en.png', 'apple-touch-icon.png']);
const done = new Set();

const page = `<!doctype html><meta charset="utf-8"><title>og</title><body style="margin:0;background:#222">
<script>
const cards = [
  { file: 'og-it.png', lines: ['Cosa fare,', 'quando,', 'dove.'], sub: 'Il meteo che ti aiuta a organizzare la giornata.', soon: 'Presto su iOS e Android' },
  { file: 'og-en.png', lines: ['What to do,', 'when,', 'where.'], sub: 'The forecast that helps you plan your day.', soon: 'Coming soon to iOS and Android' },
];
function sky(ctx, w, h) {
  ctx.fillStyle = '#4f97e8'; ctx.fillRect(0, 0, w, h);
}
function sun(ctx, x, y, r) {
  const halo = ctx.createRadialGradient(x, y, 0, x, y, r * 4);
  halo.addColorStop(0, 'rgba(255,255,255,0.45)'); halo.addColorStop(0.35, 'rgba(255,255,255,0.12)'); halo.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(x, y, r * 4, 0, 7); ctx.fill();
  const g = ctx.createRadialGradient(x, y, 0, x, y, r * 1.6);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.55, '#fffaf0'); g.addColorStop(0.68, 'rgba(255,244,214,0.8)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 1.6, 0, 7); ctx.fill();
}
async function post(file, canvas) {
  const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
  await fetch('/save?f=' + file, { method: 'POST', body: blob });
}
(async () => {
  for (const [n, u, st] of [['S', '/font.woff2', 'normal'], ['S', '/italic.woff2', 'italic'], ['M', '/mono.woff2', 'normal']]) document.fonts.add(await new FontFace(n, 'url(' + u + ')', { style: st }).load());
  const cloud = new Image(); cloud.src = '/cloud.webp'; await cloud.decode();
  for (const c of cards) {
    const cv = document.createElement('canvas'); cv.width = 1200; cv.height = 630;
    const ctx = cv.getContext('2d');
    sky(ctx, 1200, 630);
    sun(ctx, 890, 150, 66);
    ctx.drawImage(cloud, 650, 170, 560, 328);
    ctx.fillStyle = '#0b1f4d';
    c.lines.forEach((l, i) => { ctx.font = (i === 1 ? 'italic ' : '') + '400 132px S'; ctx.fillText(l, 64 + i * 64, 210 + i * 118); });
    ctx.fillRect(64, 520, 1072, 1.5);
    ctx.font = '400 40px S'; ctx.fillText('DoWeather', 64, 578);
    ctx.font = '500 20px M'; ctx.letterSpacing = '1.5px'; ctx.textAlign = 'right';
    ctx.fillText(c.soon.toUpperCase(), 1136, 572); ctx.textAlign = 'left'; ctx.letterSpacing = '0px';
    await post(c.file, cv);
  }
  const ic = document.createElement('canvas'); ic.width = 180; ic.height = 180;
  const x = ic.getContext('2d');
  sky(x, 180, 180); sun(x, 90, 90, 34);
  await post('apple-touch-icon.png', ic);
  document.body.textContent = 'done';
})();
</script>`;

const allowed = new Set(['localhost:4500', '127.0.0.1:4500']);
const MAX = 5 * 1024 * 1024;

const server = createServer((req, res) => {
  // Only answer this script's own page: blocks DNS rebinding and cross-site POSTs.
  if (!allowed.has(req.headers.host)) { res.statusCode = 403; return res.end(); }
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/') { res.setHeader('content-type', 'text/html'); return res.end(page); }
  const fonts = { '/font.woff2': font, '/italic.woff2': italic, '/mono.woff2': mono };
  if (url.pathname === '/cloud.webp') { res.setHeader('content-type', 'image/webp'); return res.end(cloudImg); }
  if (fonts[url.pathname]) { res.setHeader('content-type', 'font/woff2'); return res.end(fonts[url.pathname]); }
  if (url.pathname === '/save' && req.method === 'POST') {
    const file = url.searchParams.get('f');
    const origin = req.headers.origin;
    if (!origin || !allowed.has(origin.replace(/^http:\/\//, ''))) { res.statusCode = 403; return res.end(); }
    if (!targets.has(file)) { res.statusCode = 400; return res.end(); }
    const chunks = [];
    let size = 0;
    req.on('data', (d) => {
      size += d.length;
      if (size > MAX) { res.statusCode = 413; res.end(); req.destroy(); return; }
      chunks.push(d);
    });
    req.on('end', () => {
      if (size > MAX) return;
      writeFileSync(`${root}public/${file}`, Buffer.concat(chunks));
      done.add(file);
      console.log('wrote public/' + file);
      res.end('ok');
      if (done.size === targets.size) server.close();
    });
    return;
  }
  res.statusCode = 404; res.end();
});
server.listen(4500, '127.0.0.1', () => console.log('open http://localhost:4500/'));
