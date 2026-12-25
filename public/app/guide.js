// Routes, fares and terminals that work without internet, the backend check that keeps them fresh, and the install banner.
(async function () {
  const $ = (id) => document.getElementById(id), KEY = 'komyut-saved', KIND = { JEEPNEY: 'Jeepney', TRICYCLE: 'Tricycle', BUS: 'Bus' };
  const store = { get: (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage is full or blocked, the bundled copy still works */ } } };
  const el = (tag, text, ...kids) => { const e = document.createElement(tag); if (text) e.textContent = text; e.append(...kids); return e; };
  const peso = (n) => '₱' + n.toFixed(2);

  function say(text) { delete $('net').dataset.tap; for (const id of ['net', 'guideNet']) { $(id).textContent = text; $(id).hidden = !text; } }

  let base = null;
  function draw() {
    if (!base) return;
    const saved = store.get(KEY), f = base.fares, fare = (km, t) => t.base + Math.max(0, Math.ceil(km - f.baseKm)) * t.perKm;
    const routes = base.routes.map((r) => ({ ...r }));
    for (const live of saved?.routes || []) { const r = routes.find((x) => x.name === live.name); if (r) r.stops = [...new Set([...r.stops, ...live.stops])]; else routes.push({ name: live.name, stops: live.stops }); }
    const list = routes.map((r) => el('details', '', el('summary', r.name, el('small', [KIND[r.type], r.minutes && `about ${r.minutes[0]} to ${r.minutes[1]} min`, r.type === 'JEEPNEY' && `about ${peso(fare(r.km, f.jeepney))}`].filter(Boolean).join(', '))),
      el('p', `${r.km ? `About ${r.km} km from end to end. ` : ''}${r.stops.length ? `Stops: ${r.stops.join(', ')}. ` : ''}${r.type === 'JEEPNEY' ? `A modern jeepney is about ${peso(fare(r.km, f.modern))}.` : ''}`)));
    const row = (tag, ...c) => el('tr', '', ...c.map((x) => el(tag, x)));
    const terminals = saved?.terminals?.length ? saved.terminals.map((t) => `${t.name}: ${t.area}`) : base.terminals.map((t) => `${t.name}: ${t.rides}`);
    $('guideBody').replaceChildren(
      el('h2', 'Routes'), ...list, el('h2', 'Schedule'), el('p', `${base.schedule} Travel times are estimates from the length of each road, not live.`),
      el('h2', 'Jeepney fares'), el('table', '', row('th', 'Type', `First ${f.baseKm} km`, 'Each km after'), row('td', 'Traditional', peso(f.jeepney.base), peso(f.jeepney.perKm)), row('td', 'Modern', peso(f.modern.base), peso(f.modern.perKm))),
      el('p', `National rates since ${new Date(f.from).toLocaleDateString('en-PH', { month: 'long', day: 'numeric', year: 'numeric' })}.`),
      el('h2', 'Terminals'), el('ul', '', ...terminals.map((t) => el('li', t))), el('h2', 'Good to know'), el('ul', '', ...base.tips.map((t) => el('li', t))),
      el('small', `Saved ${new Date(saved?.at || base.updated).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })}`));
  }

  const get = async (url, ms) => { const r = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(ms) }); if (!r.ok) throw new Error(r.status); return r.json(); };
  const OFFLINE = 'Offline mode — showing saved routes & estimated schedules';
  let busy = false;
  async function refresh() {
    if (!navigator.onLine) { say(OFFLINE); if (!document.querySelector('dialog[open]')) $('guide').showModal(); return; }
    if (busy) return;
    busy = true;
    say('');
    const slow = setTimeout(() => say('Server waking up… showing saved routes for now'), 4000);
    try {
      const { api } = await get('/api/config', 10000);
      window.komyutApi = api;
      if (api) window.dispatchEvent(new CustomEvent('komyut-api', { detail: api }));
      if (api) { // empty until the backend is hosted: the saved copy is then all there is
        const [routes, terminals] = await Promise.all([get(api + '/api/routes', 240000), get(api + '/api/terminals', 240000)]);
        store.set(KEY, { at: Date.now(), routes: routes.map((r) => ({ name: r.name.replace(' → ', ' – '), stops: r.stops.map((s) => s.name) })), terminals: terminals.map((t) => ({ name: t.name, area: t.areaName })) });
        draw();
      }
      clearTimeout(slow); say('');
    } catch {
      clearTimeout(slow); say(navigator.onLine ? 'Can’t reach the server — showing saved routes & estimated schedules' : OFFLINE);
    } finally { busy = false; }
  }

  $('openRoutes').onclick = () => $('guide').showModal();
  addEventListener('online', refresh); addEventListener('offline', refresh);

  // install banner
  const installed = navigator.standalone || matchMedia('(display-mode: standalone)').matches, iphone = /iphone|ipad|ipod/i.test(navigator.userAgent) || (/macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  const hide = () => { $('install').hidden = true; };
  if (!installed && !store.get('komyut-no-install')) {
    let ask;
    if (iphone) { $('installHow').textContent = 'Tap the Share button below, then Add to Home Screen. No Share button? Tap ••• first.'; $('install').hidden = false; }
    addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); if (store.get('komyut-no-install')) return; ask = e; $('installHow').textContent = 'It opens like any other app.'; $('installGo').hidden = false; $('install').hidden = false; });
    $('installGo').onclick = () => { ask?.prompt(); hide(); };
    $('installNo').onclick = () => { store.set('komyut-no-install', 1); hide(); };
    addEventListener('appinstalled', hide);
  }

  base = await fetch('/offline-data.json').then((r) => r.json()).catch(() => null);
  draw(); refresh();
})();
