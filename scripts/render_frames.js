// Render frames to JPG.
// Range:  node scripts/render_frames.js 0 1313 1 frames     (start, end, step, folder; skips frames that exist)
// Stills: node scripts/render_frames.js --only 30,400,900 stills
const { chromium } = require('playwright'); const fs = require('fs'); const http = require('http'); const path = require('path');
const a = process.argv.slice(2), only = a[0] === '--only' ? a[1].split(',').map(Number) : null;
const out = (only ? a[2] : a[3]) || (only ? 'stills' : 'frames');
const list = only || (() => { const r = []; for (let f = +a[0]; f < +a[1]; f += +a[2] || 1) r.push(f); return r; })();
fs.mkdirSync(out, { recursive: true });
const root = path.join(__dirname, '..');
const srv = http.createServer((q, r) => { const p = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(p, (er, d) => { if (er) { r.writeHead(404); r.end(); return; } const ext = path.extname(p); r.writeHead(200, { 'Content-Type': ext === '.js' || ext === '.mjs' ? 'text/javascript' : ext === '.html' ? 'text/html' : ext === '.json' ? 'application/json' : 'application/octet-stream' }); r.end(d); }); }).listen(0, '127.0.0.1', async () => {
  const port = srv.address().port;
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const pg = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  pg.on('console', m => { if (m.type() === 'error') console.log('PAGE ERR', m.text()); });
  pg.on('requestfailed', r => console.log('REQFAIL', r.url())); pg.on('response', r => { if (r.status() > 399) console.log(r.status(), r.url()); }); pg.on('pageerror', e => console.log('PAGE EXC', e.message));
  await pg.goto(`http://localhost:${port}/index.html${process.env.MODS ? '?mods=' + process.env.MODS : ''}`);
  await pg.waitForFunction('window.ready', null, { timeout: 120000 });
  const t0 = Date.now(); let n = 0;
  for (const f of list) {
    const fn = `${out}/f${String(f).padStart(5, '0')}.jpg`; if (fs.existsSync(fn)) continue;
    const q0 = Date.now(); const d = await pg.evaluate(t => window.renderFrame(t), f / 30); if (process.env.TIM) console.log(f, Date.now() - q0);
    fs.writeFileSync(fn, Buffer.from(d.split(',')[1], 'base64')); n++;
  }
  console.log('done', n, 'frames', ((Date.now() - t0) / 1000 / Math.max(1, n)).toFixed(2), 's/frame');
  await b.close(); srv.close();
});
