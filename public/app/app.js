// Komyut on the web, for iPhone and Android home screens. It is a demo: the roads are real, the vehicles and traffic are made up here.
// The map itself is the app's own komyut_map.html. shortcut: no accounts and no live data, replace `fleet` with /ws/live when the backend is hosted.
(async function () {
  const $ = (id) => document.getElementById(id), frameEl = $('map');
  const ROADS = [ // name, road, pace, km/h
    ['SM City Lipa – Robinsons Lipa', 'Ayala Hwy', 'SEVERE', 6], ['Lipa Public Market – DLSL Marawoy', 'JP Laurel Hwy', 'MODERATE', 16], ['Lipa Public Market – Tambo Exit', 'Tambo', 'SMOOTH', 32],
    ['SM Lipa – STAR Tollway Express', 'STAR Tollway', 'SMOOTH', 38], ['SM City Lipa – Sabang / Big Ben', 'Sabang', 'SMOOTH', 22], ['Redemptorist Lipa – Ibaan Public Market', 'Ibaan', 'SMOOTH', 30]];
  const FLEET = [['JEEPNEY', 0, 3], ['JEEPNEY', 1, 3], ['TRICYCLE', 1, 1], ['JEEPNEY', 2, 2], ['BUS', 3, 2], ['TRICYCLE', 4, 3], ['JEEPNEY', 5, 2], ['TRICYCLE', 5, 1]];
  const PLACES = [['SM City Lipa', 13.9541, 121.16374], ['Lipa Public Market', 13.94106, 121.16326], ['Robinsons Place Lipa', 13.9435, 121.1503], ['DLSL Gate 1, Marawoy', 13.9579, 121.1636], ['Big Ben, Sabang', 13.9482, 121.1605], ['Tambo Rotonda', 13.9472, 121.1325], ['Redemptorist Lipa', 13.93905, 121.15875], ['Ibaan Public Market', 13.82507, 121.13583]];
  const KIND = { JEEPNEY: 'Jeepney', TRICYCLE: 'Tricycle', BUS: 'Bus' }, COLOR = { SMOOTH: '#1E9E5A', MODERATE: '#F2C200', SEVERE: '#D42A2A' };

  const metres = (a, b) => Math.hypot((a[0] - b[0]) * 111320, (a[1] - b[1]) * 108040);
  const [paths] = await Promise.all([fetch('/app/routes.json').then((r) => r.json()), new Promise((ok) => { const ready = () => frameEl.contentWindow.frame ? ok() : setTimeout(ready, 50); ready(); })]);
  const map = frameEl.contentWindow;
  const roads = ROADS.map(([name, road, level, kph]) => { const path = paths[name], at = [0]; for (let i = 1; i < path.length; i++) at.push(at[i - 1] + metres(path[i - 1], path[i])); return { name, road, level, kph, path, at, len: at[at.length - 1] }; });
  const fleet = FLEET.flatMap(([type, r, n], g) => Array.from({ length: n }, (_, i) => ({ plate: `DEMO ${g + 1}${i + 1}`, type, road: roads[r], offset: roads[r].len * ((i + .15 * g) / n) })));

  const spot = (road, d) => { let i = road.at.findIndex((x) => x > d); if (i < 1) i = road.at.length - 1; const a = road.path[i - 1], b = road.path[i], k = (d - road.at[i - 1]) / (road.at[i] - road.at[i - 1] || 1); return { lat: a[0] + (b[0] - a[0]) * k, lng: a[1] + (b[1] - a[1]) * k, heading: (Math.atan2((b[1] - a[1]) * .97, b[0] - a[0]) * 180 / Math.PI + 360) % 360 }; };
  const along = (v, now) => (v.offset + v.road.kph / 3.6 * now / 1000) % v.road.len;
  let start = null, picked = null, following = false, traffic = true;

  function tick() {
    const now = Date.now();
    map.frame({ vehicles: fleet.map((v) => ({ plate: v.plate, type: v.type, status: 'RIDING', route: v.road.name, ...spot(v.road, along(v, now)) })) });
    if (picked) showEta();
  }
  function showEta() {
    if (!start) { $('eta').textContent = 'Choose where you are to see when it arrives.'; return; }
    const { road } = picked, i = road.path.reduce((best, p, n) => metres(p, start.at) < metres(road.path[best], start.at) ? n : best, 0);
    if (metres(road.path[i], start.at) > 500) { $('eta').textContent = `This ride doesn’t pass ${start.name}.`; return; }
    const min = Math.round((road.at[i] - along(picked, Date.now()) + road.len) % road.len / (road.kph / 3.6) / 60);
    $('eta').textContent = min < 1 ? `Arriving at ${start.name} now` : `About ${min} min to ${start.name}`;
  }
  function pick(key) {
    picked = fleet.find((v) => 'v:' + v.plate === key) || null; following = false;
    $('home').hidden = !!picked; $('car').hidden = !picked; map.followKey(null);
    if (!picked) { map.route(null); return; }
    $('carPic').src = `/media/${picked.type.toLowerCase()}.webp`; $('carName').textContent = `${KIND[picked.type]} ${picked.plate}`; $('carRoute').textContent = picked.road.name; $('follow').textContent = 'Follow this ride';
    map.route({ path: picked.road.path }); showEta();
  }
  const drawTraffic = () => map.traffic(traffic ? roads.map((r) => ({ path: r.path, level: r.level, source: 'LIVE', kph: r.kph })) : null);
  let hide; const toast = (t) => { $('toast').textContent = t; $('toast').hidden = false; clearTimeout(hide); hide = setTimeout(() => { $('toast').hidden = true; }, 3800); };

  map.tell = (what, a) => { if (what === 'select') { if (!a.key || a.key[0] === 'v') pick(a.key); } if (what === 'unfollow') { following = false; $('follow').textContent = 'Follow this ride'; } };
  map.setPad(246); tick(); drawTraffic(); setInterval(tick, 2000);

  const worst = roads[0];
  $('jamBar').style.background = COLOR[worst.level]; $('jamText').textContent = `Jammed on ${worst.road}`; $('jamSub').textContent = `${worst.kph} km/h, SM City Lipa to Robinsons`;
  $('jam').onclick = () => map.goTo(13.9495, 121.1575, 15);
  $('chips').onclick = (e) => { const t = e.target.dataset.t; if (t) setType(t); };
  function setType(t) { map.setFilter(t, null); for (const b of $('chips').children) b.setAttribute('aria-pressed', String(b.dataset.t === t)); }
  setType('ALL');
  $('closeCar').onclick = () => { map.select(null); pick(''); };
  $('follow').onclick = () => { following = !following; map.followKey(following ? 'v:' + picked.plate : null); $('follow').textContent = following ? 'Stop following' : 'Follow this ride'; };
  $('traffic').onclick = () => { traffic = !traffic; $('traffic').setAttribute('aria-pressed', String(traffic)); drawTraffic(); };
  $('locate').onclick = () => {
    if (!navigator.geolocation) return toast('This phone can’t share its location here.');
    // the position is only drawn on this screen, it is never sent anywhere
    navigator.geolocation.getCurrentPosition(({ coords: c }) => { map.me(c.latitude, c.longitude, c.accuracy); map.goTo(c.latitude, c.longitude, 16); if (metres([c.latitude, c.longitude], [13.93, 121.155]) > 20000) toast('You’re outside Lipa and Ibaan, so there are no rides near you.'); },
      (e) => toast(e.code === 1 ? 'Location is off. Allow it for Komyut in your phone’s settings.' : 'Your location isn’t available right now. Choose a place instead.'), { enableHighAccuracy: true, timeout: 10000 });
  };
  $('search').onclick = () => $('places').showModal(); $('closePlaces').onclick = () => $('places').close();
  $('places').onclick = (e) => { if (e.target === $('places')) $('places').close(); };
  PLACES.forEach(([name, lat, lng]) => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = '<img src="/app/ic_pin.svg" alt="">'; b.append(name); b.onclick = () => { start = { name, at: [lat, lng] }; $('where').textContent = 'From ' + name; $('whereSub').textContent = 'Tap a vehicle to see when it arrives'; map.here(lat, lng, name); $('places').close(); if (picked) showEta(); }; $('placeList').append(b); });
  document.body.dataset.ready = '1';
})();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js', { scope: '/app' }).catch(() => {});
