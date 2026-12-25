// Komyut on the web: accounts, the live map, driver mode with a passenger count, friends and driver approval.
// The map is the app's own komyut_map.html. Live data comes over one WebSocket, everything else over /api.
(async function () {
  const $ = (id) => document.getElementById(id), show = (id, on) => { $(id).hidden = !on; }, frameEl = $('map');
  const el = (tag, text, ...kids) => { const e = document.createElement(tag); if (text) e.textContent = text; e.append(...kids); return e; };
  const PLACES = [['SM City Lipa', 13.9541, 121.16374], ['Lipa Public Market', 13.94106, 121.16326], ['Robinsons Place Lipa', 13.9435, 121.1503], ['DLSL Gate 1, Marawoy', 13.9579, 121.1636], ['Big Ben, Sabang', 13.9482, 121.1605], ['Tambo Rotonda', 13.9472, 121.1325], ['Redemptorist Lipa', 13.93905, 121.15875], ['Ibaan Public Market', 13.82507, 121.13583]];
  const KIND = { JEEPNEY: 'Jeepney', TRICYCLE: 'Tricycle', BUS: 'Bus' }, PACE = { SMOOTH: ['Clear', '#1E9E5A'], MODERATE: ['Slow', '#F2C200'], HEAVY: ['Heavy', '#F07C12'], SEVERE: ['Jammed', '#D42A2A'] };
  const nice = (route) => (route || '').replace(' → ', ' – ');
  let api = '', token = null, user = null, me = {}, ws = null, wsUp = false, retry = 1000, serverLag = 0;
  let vehicles = {}, friendsLive = [], waitingNear = [], corridors = [], picked = null, following = false, start = null, eta = null, trafficOn = true;
  let fix = null, watch = null, sentAt = 0, wantLive = false, resume = false, lock = null, busy = false;
  try { token = localStorage.getItem('komyut-token'); } catch { /* storage blocked: sign in each time */ }

  const mapReady = new Promise((ok) => { const ready = () => frameEl.contentWindow.frame ? ok() : setTimeout(ready, 50); ready(); });
  const paths = fetch('/app/routes.json').then((r) => r.json()).catch(() => ({}));
  await mapReady;
  const map = frameEl.contentWindow;

  let hide; const toast = (t) => { $('toast').textContent = t; show('toast', true); clearTimeout(hide); hide = setTimeout(() => show('toast', false), 4000); };

  // ---------- server ----------
  async function call(method, path, body) {
    if (!api) throw new Error('No connection to Komyut yet. Try again in a moment.');
    let r;
    try {
      r = await fetch(api + '/api' + path, { method, signal: AbortSignal.timeout(120000), headers: { ...(token && { Authorization: 'Bearer ' + token }), ...(body && { 'Content-Type': 'application/json' }) }, body: body && JSON.stringify(body) });
    } catch { throw new Error('Can’t reach Komyut. Check your connection and try again.'); }
    const data = await r.json().catch(() => null);
    if (r.ok) return data;
    if (r.status === 401 && token) signedOut();
    throw new Error(data?.message || 'Something went wrong. Try again.');
  }
  // a tap that waits for the server: the button cannot be pressed twice
  const wait = (button, work, onError = toast) => async (e) => { e?.preventDefault(); button.disabled = true; try { await work(e); } catch (x) { (typeof onError === 'function' ? onError : (t) => { onError.textContent = t; })(x.message); } finally { button.disabled = false; } };

  function connect() {
    if (!api || !user || ws || !navigator.onLine) return;
    const s = ws = new WebSocket(api.replace(/^http/, 'ws') + '/ws/live', ['komyut', token]);   // browsers cannot send an Authorization header here
    s.onopen = () => { wsUp = true; resume = true; retry = 1000; vehicles = {}; map.clearLive(); map.reportView(); if (wantLive) send({ t: 'online', on: true }); draw(); };
    s.onmessage = (e) => { if (ws === s) receive(JSON.parse(e.data)); };
    s.onclose = () => { if (ws !== s) return; ws = null; wsUp = false; draw(); if (user) { setTimeout(connect, retry); retry = Math.min(retry * 2, 20000); } };
  }
  const send = (m) => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); };

  function receive(f) {
    serverLag = Date.now() - f.now;
    for (const v of f.vehicles || []) vehicles[v.plate] = v;
    for (const p of f.gone || []) delete vehicles[p];
    if (f.friends) friendsLive = f.friends;
    if (f.commuters) waitingNear = f.commuters;
    map.frame(f);
    if (f.me) {
      // after a server restart the count is gone, so give it back
      if (f.me.online && f.me.passengers == null && me.online && me.passengers != null && Date.now() - tapped > 3000) seats(me.passengers);
      me = f.me.online && Date.now() - tapped < 3000 ? { ...f.me, passengers: me.passengers } : f.me;
      if (resume && me.online) wantLive = true;   // the page was reloaded during a trip
      resume = false;
      locationNeeds();
    }
    if (picked && f.gone?.includes(picked)) { toast(`${picked} is no longer live.`); pick(''); }
    draw();
  }
  setInterval(() => send({ t: 'ping' }), 25000);

  // ---------- account ----------
  async function signedIn(session) {
    if (session) { token = session.token; try { localStorage.setItem('komyut-token', token); } catch { /* stays signed in until closed */ } }
    user = session ? session.user : await call('GET', '/me');
    connect(); loadTraffic(); draw();
    if (user.admin) loadDrivers().catch(() => {});
  }
  function signedOut() {
    token = user = null; wantLive = false; me = {}; vehicles = {}; friendsLive = []; waitingNear = [];
    try { localStorage.removeItem('komyut-token'); } catch { /* nothing was stored */ }
    const s = ws; ws = null; wsUp = false; s?.close();
    map.clearLive(); map.traffic(null); corridors = []; pick(''); locationNeeds(); draw();
  }

  let joining = true;
  function openAccount(isNew) {
    joining = isNew;
    const f = $('form'), driver = isNew && f.role.value === 'DRIVER';
    $('account').querySelector('h1').textContent = isNew ? 'Create an account' : 'Sign in';
    $('formGo').textContent = isNew ? 'Create account' : 'Sign in'; $('swap').textContent = isNew ? 'I already have an account' : 'Create an account instead';
    $('formError').textContent = ''; show('roles', isNew);
    for (const e of f.querySelectorAll('.new')) e.hidden = !isNew || (e.classList.contains('drv') && !driver);
    f.fullName.required = isNew; f.vehiclePlate.required = f.terminal.required = driver; f.password.minLength = isNew ? 8 : 1; f.password.autocomplete = isNew ? 'new-password' : 'current-password';
    if (driver && !f.terminal.options.length) f.terminal.replaceChildren(new Option('Loading… this can take a minute', ''));
    if (driver && f.terminal.options.length < 2) call('GET', '/terminals').then((list) => f.terminal.replaceChildren(new Option('Choose', ''), ...list.map((t) => new Option(`${t.name} (${nice(t.routeName)})`, t.name)))).catch((x) => { $('formError').textContent = x.message; });
    if (!$('account').open) $('account').showModal();
  }
  $('join').onclick = () => openAccount(true); $('signIn').onclick = () => openAccount(false); $('swap').onclick = () => openAccount(!joining); $('roles').onchange = () => openAccount(true);
  $('form').onsubmit = wait($('formGo'), async () => {
    $('formError').textContent = '';
    const d = Object.fromEntries(new FormData($('form')));
    await signedIn(await call('POST', joining ? '/auth/register' : '/auth/login', joining ? d : { email: d.email, password: d.password }));
    $('account').close(); $('form').reset();
  }, $('formError'));
  $('signOut').onclick = wait($('signOut'), async () => { try { await call('POST', '/auth/logout'); } finally { signedOut(); $('profile').close(); } });

  // ---------- this phone's location ----------
  const sharing = () => user && (wantLive || me.shareFriends || me.shareDrivers);
  let wasSharing = false;
  function locationNeeds() {
    const now = !!sharing();
    if (now && !wasSharing) { sentAt = 0; startGps(true); } else if (!now && watch != null) stopGps();
    wasSharing = now;
    // a phone that sleeps stops sending its position, so keep the screen on while driving
    if (wantLive && !lock && document.visibilityState === 'visible') navigator.wakeLock?.request('screen').then((l) => { lock = l; l.onrelease = () => { lock = null; }; }).catch(() => {});
    if (!wantLive) lock?.release();
  }
  function moved({ coords: c }) {
    const first = !fix; fix = { lat: c.latitude, lng: c.longitude, acc: c.accuracy, at: Date.now() };
    map.me(fix.lat, fix.lng, fix.acc);
    if (sharing() && Date.now() - sentAt >= (wantLive ? 2500 : 8000)) { sentAt = Date.now(); send({ t: 'loc', lat: fix.lat, lng: fix.lng, acc: c.accuracy, spd: c.speed, hdg: c.heading }); }
    if (first) draw();
  }
  function gpsFailed(e) {
    if (e.code !== 1) return;
    stopGps(); wasSharing = false;
    if (wantLive) setLive(false);
    toast('Location is off. Allow it for Komyut in your phone’s settings, then try again.');
  }
  const stopGps = () => { if (watch != null) navigator.geolocation.clearWatch(watch); watch = null; };
  // a phone standing still reports nothing new, but starting the watch again always gives one fresh reading
  function startGps(again) {
    if (!navigator.geolocation) return toast('This phone can’t share its location here.');
    if (again) stopGps();
    if (watch == null) watch = navigator.geolocation.watchPosition(moved, gpsFailed, { enableHighAccuracy: true, maximumAge: 1000 });
  }
  setInterval(() => { if (sharing() && Date.now() - sentAt > 12000) startGps(true); }, 6000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { locationNeeds(); if (sharing()) startGps(true); connect(); } });

  // ---------- driver ----------
  function setLive(on) { wantLive = on; send({ t: 'online', on }); if (!on) me = { ...me, online: false, passengers: null }; locationNeeds(); draw(); }
  $('live').onclick = async () => {
    if (user.driverVerified) return setLive(!wantLive);
    try { user = await call('GET', '/me'); draw(); toast(user.driverVerified ? 'You’re approved. Tap Go live when you start your trip.' : 'Not approved yet.'); } catch (x) { toast(x.message); }
  };
  let tapped = 0, seatTimer;   // quick taps go out as one count, and an older count coming back must not undo them
  function seats(n) { if (!me.online || n < 0 || n > me.capacity) return; me = { ...me, passengers: n }; tapped = Date.now(); clearTimeout(seatTimer); seatTimer = setTimeout(() => send({ t: 'seats', n }), 250); draw(); }
  $('less').onclick = () => seats((me.passengers ?? 0) - 1); $('more').onclick = () => seats((me.passengers ?? 0) + 1); $('empty').onclick = () => seats(0); $('full').onclick = () => seats(me.capacity);

  // ---------- map and vehicles ----------
  map.tell = (what, a) => {
    if (what === 'view') send({ t: 'view', s: +a.s, w: +a.w, n: +a.n, e: +a.e });
    if (what === 'unfollow') { following = false; draw(); }
    if (what === 'select') {
      const [kind, id] = [a.key.slice(0, 2), a.key.slice(2)];
      if (kind === 'v:' || !a.key) pick(id);
      const f = kind === 'f:' && friendsLive.find((x) => String(x.id) === id);
      if (f) toast(f.plate ? `${f.name} is on ${f.plate}` : `${f.name} is ${{ STILL: 'standing still', WALKING: 'walking', RIDING: 'on the move', DRIVING: 'driving' }[f.activity] || 'nearby'}`);
      if (kind === 'c:') toast('A commuter is waiting around here.');
    }
  };
  async function pick(plate) {
    picked = vehicles[plate] ? plate : null; following = false; eta = null; map.followKey(null);
    if (!picked) { map.select(null); map.route(null); return draw(); }
    draw(); loadEta();
    const path = (await paths)[nice(vehicles[plate].route)];
    if (picked === plate) map.route(path ? { path } : null);
  }
  const here = () => start || fix;
  async function loadEta() {
    const plate = picked, at = here();
    if (!plate || !at || !user) return;
    try { const r = await call('GET', `/vehicles/${encodeURIComponent(plate)}/eta?lat=${at.lat}&lng=${at.lng}`); if (picked === plate) { eta = r; draw(); } } catch { eta = null; }
  }
  async function loadTraffic() { if (!user || document.hidden) return; try { corridors = await call('GET', '/traffic'); if (trafficOn) map.traffic(corridors); draw(); } catch { /* the last one stays on the map */ } }
  setInterval(loadEta, 12000); setInterval(loadTraffic, 60000); setInterval(() => { if (picked) draw(); }, 15000);

  $('closeCar').onclick = () => pick('');
  $('follow').onclick = () => { following = !following; map.followKey(following ? 'v:' + picked : null); draw(); };
  $('ride').onclick = wait($('ride'), async () => {
    if (me.aboard === picked) { await call('DELETE', '/ride'); me = { ...me, aboard: null }; toast('You got off. Ingat!'); return draw(); }
    if (!fix) { startGps(); return toast('Turn on location first, so Komyut can check you’re at the vehicle.'); }
    await call('POST', '/ride', { plate: picked, lat: fix.lat, lng: fix.lng }); me = { ...me, aboard: picked }; toast(`You’re riding ${picked}`); draw();
  });
  $('chips').onclick = (e) => { const t = e.target.dataset.t; if (t) setType(t); };
  function setType(t) { map.setFilter(t, null); for (const b of $('chips').children) b.setAttribute('aria-pressed', String(b.dataset.t === t)); }
  setType('ALL');
  $('traffic').onclick = () => { trafficOn = !trafficOn; $('traffic').setAttribute('aria-pressed', String(trafficOn)); map.traffic(trafficOn ? corridors : null); };
  $('locate').onclick = () => { startGps(); if (fix) map.goTo(fix.lat, fix.lng, 16); else toast('Finding you…'); };
  $('jam').onclick = () => { const c = worst(); if (c) map.route({ path: c.path }, true); };

  // ---------- sharing, friends, approval ----------
  const share = (box, key) => async () => {
    const want = { friends: !!me.shareFriends, drivers: !!me.shareDrivers, [key]: box.checked };
    try { const s = await call('PUT', '/me/sharing', want); me = { ...me, shareFriends: s.friends, shareDrivers: s.drivers }; locationNeeds(); } catch (x) { toast(x.message); }
    draw();
  };
  $('waiting').onchange = share($('waiting'), 'drivers'); $('shareFriends').onchange = share($('shareFriends'), 'friends');

  const person = (name, detail, ...buttons) => { const d = el('div', '', el('p', name, el('small', detail)), ...buttons.map(([text, yes, work]) => { const b = el('button', text); b.type = 'button'; if (yes) b.className = 'yes'; b.onclick = wait(b, work); return b; })); d.className = 'person'; return d; };
  function drawFriends(f) {
    const back = (method, path, body) => async () => drawFriends(await call(method, '/friends' + path, body));
    const part = (title, list, row) => list.length ? [el('h2', title), ...list.map(row)] : [];
    $('friendList').replaceChildren(
      ...part('Wants to be your friend', f.incoming, (x) => person(x.name, x.email, ['Accept', true, back('POST', '', { email: x.email })], ['Decline', false, back('DELETE', '/' + x.id)])),
      ...part('Your friends', f.friends, (x) => { const l = friendsLive.find((y) => y.id === x.id); return person(x.name, l ? 'On the map now' : x.sharing ? 'Shares location, not moving around now' : 'Not sharing location', ...(l ? [['Show', true, async () => { $('friends').close(); map.goTo(l.lat, l.lng, 16); }]] : []), ['Remove', false, back('DELETE', '/' + x.id)]); }),
      ...part('Waiting for them to accept', f.outgoing, (x) => person(x.name, x.email, ['Cancel', false, back('DELETE', '/' + x.id)])));
    if (!f.incoming.length && !f.friends.length && !f.outgoing.length) $('friendList').append(el('p', 'Add a friend with the email they use for Komyut. They have to accept.'));
  }
  const loadFriends = async () => { $('friendError').textContent = ''; try { drawFriends(await call('GET', '/friends')); } catch (x) { $('friendError').textContent = x.message; } };
  $('openFriends').onclick = () => { $('friends').showModal(); loadFriends(); };
  $('addFriend').onsubmit = wait($('addFriend').querySelector('button'), async () => { $('friendError').textContent = ''; drawFriends(await call('POST', '/friends', { email: $('addFriend').email.value })); $('addFriend').reset(); }, $('friendError'));

  async function loadDrivers() {
    const list = await call('GET', '/admin/drivers'), waiting = list.filter((d) => d.status === 'WAITING').length;
    $('badge').textContent = waiting; show('badge', waiting > 0);
    const decide = (d, approved) => async () => { await call('PUT', '/admin/drivers/' + d.id, { approved }); await loadDrivers(); };
    const STATE = { WAITING: 'Waiting', APPROVED: 'Approved', DECLINED: 'Declined' };
    $('driverList').replaceChildren(...list.map((d) => person(d.fullName, [STATE[d.status], KIND[d.vehicleType], d.vehiclePlate, d.terminal, d.email].filter(Boolean).join(', '),
      ...(d.status !== 'APPROVED' ? [['Approve', true, decide(d, true)]] : []), ...(d.status !== 'DECLINED' ? [[d.status === 'APPROVED' ? 'Remove' : 'Decline', false, decide(d, false)]] : []))));
    if (!list.length) $('driverList').append(el('p', 'No drivers have signed up yet.'));
  }
  $('openProfile').onclick = () => { $('who').replaceChildren(el('b', user.fullName), el('small', user.email), el('small', user.role === 'DRIVER' ? `${KIND[user.vehicleType] || 'Driver'} ${user.vehiclePlate}, ${nice(user.route)}` : 'Commuter')); show('admin', user.admin); $('profile').showModal(); if (user.admin) loadDrivers().catch((x) => toast(x.message)); };
  // an approved driver, or a new request, shows up without reopening the app
  setInterval(async () => { if (document.hidden || !user) return; try { if (user.admin) await loadDrivers(); if (user.role === 'DRIVER' && !user.driverVerified) { user = await call('GET', '/me'); if (user.driverVerified) toast('You’re approved. Tap Go live when you start your trip.'); draw(); } } catch { /* next time */ } }, 25000);

  // ---------- what the bottom panel says ----------
  const worst = () => { const order = Object.keys(PACE); return corridors.filter((c) => c.source === 'LIVE' && PACE[c.level]).sort((a, b) => order.indexOf(b.level) - order.indexOf(a.level))[0]; };
  function draw() {
    const v = picked && vehicles[picked], driver = user?.role === 'DRIVER', c = worst(), n = Object.keys(vehicles).length;
    show('home', !v); show('car', !!v); show('signedOut', !user); show('commuter', !!user && !driver); show('driver', driver); show('openFriends', !!user); show('openProfile', !!user);
    $('jamBar').style.background = c ? PACE[c.level][1] : '#C3CAD9';
    if (!user) { $('jamText').textContent = token ? 'Signing you in…' : 'Welcome to Komyut'; $('jamSub').textContent = token ? 'The server may take a minute to wake up' : ''; show('signedOut', !token); }
    else if (!wsUp) { $('jamText').textContent = 'Connecting…'; $('jamSub').textContent = 'Positions may be out of date'; }
    else { $('jamText').textContent = c ? `${PACE[c.level][0]} on ${nice(c.name)}` : n ? `${n} ${n === 1 ? 'ride' : 'rides'} on the map` : 'No rides live around here'; $('jamSub').textContent = c ? `${c.kph} km/h, measured from live rides` : n ? 'Tap one to see how full it is' : 'They show up when a driver goes live'; }

    $('waiting').checked = !!me.shareDrivers; $('shareFriends').checked = !!me.shareFriends;
    if (driver) {
      const ok = user.driverVerified;
      show('counter', wantLive && !!me.online); show('quick', wantLive && !!me.online);
      $('live').textContent = !ok ? 'Check again' : wantLive ? 'Stop being live' : 'Go live'; $('live').classList.toggle('live-on', wantLive);
      $('driverHint').textContent = !ok ? (user.driverDeclined ? 'Your driver request was declined. Ask the Komyut team about it.' : 'Waiting for approval. You can use the map in the meantime.')
        : !wantLive ? 'Go live so commuters can see your vehicle and how full it is.'
        : wsUp && !me.online ? 'Putting you on the map…' : !fix ? 'Finding your location…' : fix.acc > 100 ? 'Your GPS signal is weak. Move near a window or outside.'
        : `You’re on the map. ${waitingNear.length ? `${waitingNear.length} waiting within 1 km. ` : ''}Keep Komyut open while driving.`;
      $('count').textContent = me.passengers ?? '?'; $('countOf').textContent = me.passengers == null ? 'Count your passengers' : me.passengers === me.capacity ? 'Full' : `of ${me.capacity} seats taken`;
      $('less').disabled = !me.passengers; $('more').disabled = me.passengers === me.capacity;
    }
    if (v) {
      const taken = v.passengers, age = taken == null ? 0 : Math.max(0, Math.floor((Date.now() - serverLag - v.passengersAt) / 60000));
      const src = `/media/${v.type.toLowerCase()}.webp`; if ($('carPic').getAttribute('src') !== src) $('carPic').src = src;
      $('carName').textContent = `${KIND[v.type] || v.type} ${v.plate}`;
      $('carRoute').textContent = `${nice(v.route)}. ${v.status === 'DELAYED' ? 'Signal is delayed' : v.status === 'PARKED' ? 'Parked' : v.kph ? v.kph + ' km/h' : 'Stopped'}`;
      $('seatText').textContent = taken == null ? 'Passengers not counted yet' : taken >= v.capacity ? `Full, all ${v.capacity} seats taken` : `${taken} of ${v.capacity} seats taken`;
      $('seatAge').textContent = taken == null ? `This vehicle has ${v.capacity} seats` : `${taken < v.capacity ? `${v.capacity - taken} free. ` : ''}Counted by the driver ${age < 1 ? 'just now' : age < 60 ? `${age} min ago` : 'over an hour ago'}`;
      show('seatBar', taken != null); $('seatBar').firstChild.style.width = taken == null ? 0 : `${taken / v.capacity * 100}%`;
      const mine = driver && v.plate === user.vehiclePlate;
      $('eta').textContent = mine ? 'This is your vehicle.' : !here() ? 'Choose where you are to see when it arrives.' : !eta ? 'Checking arrival time…' : eta.available ? `Arrives in about ${eta.minMinutes} to ${eta.maxMinutes} min${start ? ' at ' + start.name : ''}` : eta.reason;
      $('follow').textContent = following ? 'Stop following' : 'Follow'; show('ride', !driver); $('ride').textContent = me.aboard === v.plate ? 'I got off' : 'I’m riding this';
    }
  }
  const fit = () => { const h = $('sheet').offsetHeight; document.documentElement.style.setProperty('--sheet', h + 'px'); map.setPad(h); };
  new ResizeObserver(fit).observe($('sheet')); fit();

  // ---------- places and windows ----------
  $('search').onclick = () => $('places').showModal();
  document.addEventListener('click', (e) => { const d = e.target.closest('dialog'); if (d && (e.target === d || e.target.closest('[data-close]'))) d.close(); });
  PLACES.forEach(([name, lat, lng]) => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = '<img src="/app/ic_pin.svg" alt="">'; b.append(name); b.onclick = () => { start = { name, lat, lng }; eta = null; $('where').textContent = 'From ' + name; $('whereSub').textContent = 'Tap a vehicle to see when it arrives'; map.here(lat, lng, name); $('places').close(); draw(); loadEta(); }; $('placeList').append(b); });

  // ---------- start ----------
  async function begin() {
    if (!api || user) return connect();
    if (!token || busy) return;
    busy = true;
    try { await signedIn(); } catch { if (token) setTimeout(begin, 5000); } finally { busy = false; }
  }
  const useApi = (a) => { api = a; begin(); };
  addEventListener('komyut-api', (e) => { try { localStorage.setItem('komyut-api', e.detail); } catch { /* asked again next time */ } useApi(e.detail); });
  addEventListener('online', begin);
  try { const a = window.komyutApi || localStorage.getItem('komyut-api'); if (a) useApi(a); } catch { /* guide.js asks for it */ }
  draw();
  document.body.dataset.ready = '1';
})();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js', { scope: '/app' }).catch(() => {});
