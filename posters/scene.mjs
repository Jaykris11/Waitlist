// Renders scene.js to a see-through picture:  node scene.mjs <app repo> <folder that has node_modules/three> <word.png> <out.png> <width> <height> ['{"options"}']
import fs from 'fs'; import http from 'http'; import os from 'os'; import path from 'path'; import { spawn } from 'child_process'; import { fileURLToPath } from 'url';
const [app, mods, word, out, w, h, opt = '{}'] = process.argv.slice(2), here = path.dirname(fileURLToPath(import.meta.url));
let page = fs.readFileSync(path.join(app, 'brand/tools/vehicles.html'), 'utf8');
// on navy the jeepney is white with the name on its side, like the logo
const jeep = page.slice(page.indexOf('function jeepney()'), page.indexOf('function tricycle()')).replace('jeepney()', 'posterJeepney()').replace('body = paint(C.navy), yel = paint(C.white)', 'body = paint(C.white), yel = paint(C.navy)').replace(/^.*painted bands\n.*\n/m, '').replace("[-.62, .62]) box(-3.0, 1.3, 2.075, 2.115, z - .15, z + .15, body", "[-.62, .62]) box(-3.0, 1.3, 2.075, 2.115, z - .15, z + .15, yel");
page = page.replace('window.ready = true;', () => jeep + fs.readFileSync(path.join(here, 'scene.js'), 'utf8') + '\nwindow.ready = true;');
const types = { '.js': 'text/javascript', '.png': 'image/png', '.ttf': 'font/ttf' };
const server = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]); if (u === '/') { r.writeHead(200, { 'Content-Type': 'text/html' }); return r.end(page); }
  const f = u === '/posters/word.png' ? word : u.startsWith('/three/') ? path.join(mods, 'node_modules', u) : u.startsWith('/fonts/') ? path.join(app, 'SakaynectApp/Resources/Fonts', path.basename(u)) : path.join(here, path.basename(u));
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': types[path.extname(f)] ?? 'text/plain' }); fs.createReadStream(f).pipe(r);
}).listen(0, '127.0.0.1'); await new Promise((d) => server.once('listening', d));
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'komyut-poster-'));
const child = spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + profile, '--no-first-run', '--enable-unsafe-swiftshader', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
try {
  const port = await new Promise((ok, no) => { let b = ''; child.stderr.on('data', (d) => { b += d; const m = b.match(/127\.0\.0\.1:(\d+)/); if (m) ok(m[1]); }); setTimeout(() => no(new Error('browser did not start')), 20000); });
  const tab = await (await fetch(`http://127.0.0.1:${port}/json/new?http://127.0.0.1:${server.address().port}/`, { method: 'PUT' })).json(), ws = new WebSocket(tab.webSocketDebuggerUrl), waiting = {}; let id = 0;
  await new Promise((d) => { ws.onopen = d; });
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id) waiting[m.id](m.result); else if (m.method === 'Runtime.exceptionThrown') console.error(m.params.exceptionDetails.exception?.description); };
  const run = (expression) => new Promise((ok, no) => { waiting[++id] = (r) => (r.exceptionDetails ? no(new Error(r.exceptionDetails.exception?.description)) : ok(r.result?.value)); ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } })); });
  waiting[++id] = () => {}; ws.send(JSON.stringify({ id, method: 'Runtime.enable' }));
  for (let i = 0; i < 100 && !(await run('!!window.ready')); i++) await new Promise((d) => setTimeout(d, 200));
  fs.writeFileSync(out, Buffer.from((await run(`poster(${w},${h},${opt})`)).split(',')[1], 'base64')); console.log(out);
} finally { child.kill(); server.close(); setTimeout(() => { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5 }); process.exit(); }, 600); }
