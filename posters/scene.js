// The poster's 3D scene. It runs inside the app's own brand/tools/vehicles.html, so the vehicles are the same models as on the map.
const tex = async (u) => { const t = await new T.TextureLoader().loadAsync(u); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 16; return t; };
const rounded = (w, h, r) => { const s = new T.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2); s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, 1.5 * Math.PI); return s; };
const PW = 9.4, PH = 20.3;
window.poster = async (w, h, o = {}) => {
  for (const k in MODELS) scene.remove(MODELS[k][0]);
  scene.environmentIntensity = .8; sun.position.set(-9, 26, 20); sun.intensity = 2.3; sun.shadow.mapSize.set(4096, 4096); sun.shadow.radius = 9;
  Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, far: 90 }); sun.shadow.camera.updateProjectionMatrix();
  floor.scale.set(5, 5, 1); floor.material.opacity = .42;

  const phone = new T.Group(); phone.position.set(...(o.phone ?? [5.2, 10.3, -4])); phone.rotation.set(-.2, o.yaw ?? -.34, 0, 'YXZ'); scene.add(phone);
  const body = new T.Mesh(new T.ExtrudeGeometry(rounded(PW - .2, PH - .2, 1.45), { depth: .7, bevelSize: .14, bevelThickness: .14, bevelSegments: 8, curveSegments: 40 }), new T.MeshPhysicalMaterial({ color: 0x20242E, metalness: .9, roughness: .28, clearcoat: 1 }));
  body.position.z = -.84; body.castShadow = body.receiveShadow = true; phone.add(body);
  const face = (gw, gh, r, m, z) => { const g = new T.ShapeGeometry(rounded(gw, gh, r), 40), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / gw + .5, p.getY(i) / gh + .5); const q = new T.Mesh(g, m); q.position.z = z; phone.add(q); return q; };
  face(PW - .06, PH - .06, 1.4, new T.MeshBasicMaterial({ color: 0x05070C }), .005);
  face(PW - .5, (PW - .5) * 844 / 390, 1.17, new T.MeshBasicMaterial({ map: await tex('/posters/screen.png'), toneMapped: false }), .02);
  const shade = face(PW - .5, (PW - .5) * 844 / 390, 1.17, new T.ShadowMaterial({ opacity: .3, color: 0x0B2265 }), .03); shade.receiveShadow = true;
  phone.updateMatrixWorld(true);

  // the green road: a thin line on the map that grows into a real road
  const on = (x, y, z) => phone.localToWorld(new T.Vector3(x, y, z)), P = o.road ?? [[3.2, 4.9, .06], [1.2, 3.1, .1], [-1.9, 1.2, .16], [-2.4, -1.4, .5], [.2, -3.6, 1.7]];
  const pts = [...P.map((p) => on(...p)), ...(o.ground ?? [[4.2, 3.8, 2.4], [-1.5, 1.7, 5], [-7.4, .5, 6.6], [-9, .3, 10.4], [-4, .3, 14], [5, .3, 17], [14, .3, 21.5], [24, .3, 28]]).map((p) => new T.Vector3(...p))];
  const curve = new T.CatmullRomCurve3(pts, false, 'centripetal'), N = 420, up0 = new T.Vector3(0, 0, 1).transformDirection(phone.matrixWorld), Y = new T.Vector3(0, 1, 0);
  const ease = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const at = (u) => { const p = curve.getPointAt(u), t = curve.getTangentAt(u), up = up0.clone().lerp(Y, ease(.2, .5, u)).normalize(), side = new T.Vector3().crossVectors(t, up).normalize(); return { p, t, side, up: new T.Vector3().crossVectors(side, t).normalize(), w: .34 + 3.5 * ease(.03, .62, u) }; };
  const ribbon = (k, lift, mat, shift = 0, dash) => {
    const v = [], idx = [];
    for (let i = 0; i <= N; i++) { const s = at(i / N), a = s.p.clone().addScaledVector(s.up, lift * s.w); for (const e of [-1, 1]) v.push(...a.clone().addScaledVector(s.side, s.w * (shift + e * k)).toArray()); if (i < N && (!dash || i % 14 < 7)) { const j = i * 2; idx.push(j, j + 2, j + 1, j + 1, j + 2, j + 3); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setIndex(idx); g.computeVertexNormals(); mat.side = T.DoubleSide;
    const m = new T.Mesh(g, mat); m.castShadow = !dash; m.receiveShadow = true; scene.add(m);
  };
  const flat = (c) => new T.MeshStandardMaterial({ color: c, roughness: .55 });
  ribbon(.62, 0, flat(0xFFFFFF)); ribbon(.52, .02, flat(0x067A3A)); ribbon(.022, .035, flat(0xFFFFFF), 0, true);

  const place = (m, u, k, turn = 0) => { const s = at(u), g = new T.Group(); m.rotation.set(0, turn, 0); g.add(m); g.matrixAutoUpdate = false; g.matrix.makeBasis(s.t, s.up, s.side).setPosition(s.p.clone().addScaledVector(s.up, .035 * s.w)); g.matrix.scale(new T.Vector3(k, k, k)); m.traverse((q) => { if (q.isMesh) q.castShadow = q.receiveShadow = true; }); scene.add(g); };
  const j = posterJeepney(), word = await tex('/posters/word.png');
  for (const s of [-1, 1]) { const q = new T.Mesh(new T.PlaneGeometry(2.36, 2.36 * word.image.height / word.image.width), new T.MeshStandardMaterial({ map: word, transparent: true, roughness: .4 })); q.position.set(-.22, .92, s * 1.012); if (s < 0) q.rotation.y = Math.PI; j.add(q); }
  const cars = o.cars ?? { jeep: [.672, 1.5], tri: [.475, 1.05], bus: [.27, .46] };
  place(j, ...cars.jeep); place(MODELS.tricycle[0], ...cars.tri); place(MODELS.bus[0], ...cars.bus);

  const cam = new T.PerspectiveCamera(o.fov ?? 27, w / h, .1, 300); cam.position.set(...(o.cam ?? [0, 17, 66])); cam.lookAt(...(o.look ?? [0, 10, 0]));
  R.setPixelRatio(1); R.setSize(w, h); R.render(scene, cam); return R.domElement.toDataURL('image/png');
};
