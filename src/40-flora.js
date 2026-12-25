/* ===== Flora and rocks: procedural geometry, scattered over the island ===== */
class Geo {
  constructor() { this.p = []; this.n = []; this.c = []; this.s = []; this.a = []; this.i = []; }
  get count() { return this.p.length / 3; }
  v(p, n, c, s = 0, a = 1) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.c.push(c.r, c.g, c.b); this.s.push(s); this.a.push(a); return this.count - 1; }
  tube(pts, rad, sides, colf, sway = () => 0, ao = () => 1, up = V3(0, 0, 1)) { // `up` must not run along the tube
    const b0 = this.count;
    pts.forEach((q, i) => {
      const t = pts[Math.min(i + 1, pts.length - 1)].clone().sub(pts[Math.max(i - 1, 0)]).normalize(), a = V3().crossVectors(t, up).normalize(), b = V3().crossVectors(t, a);
      for (let k = 0; k < sides; k++) { const w = k / sides * 6.2832, d = a.clone().multiplyScalar(Math.cos(w)).addScaledVector(b, Math.sin(w)); this.v(q.clone().addScaledVector(d, rad[i]), d, colf(i, k), sway(i), ao(i)); }
    });
    for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < sides; k++) { const a = b0 + i * sides + k, b = b0 + i * sides + (k + 1) % sides; this.i.push(a, b, a + sides, b, b + sides, a + sides); }
  }
  add(g, m, col, s = 0, a = 1) { // merge a three geometry
    const p = g.attributes.position, n = g.attributes.normal, b = this.count, q = V3(), o = V3(), nm = new THREE.Matrix3().getNormalMatrix(m);
    for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(p, i).applyMatrix4(m); o.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); this.v(q, o, col, s, a); }
    if (g.index) for (const x of g.index.array) this.i.push(b + x); else for (let i = 0; i < p.count; i++) this.i.push(b + i);
  }
  build() {
    const g = new THREE.BufferGeometry(), F = THREE.Float32BufferAttribute;
    g.setAttribute('position', new F(this.p, 3)); g.setAttribute('normal', new F(this.n, 3)); g.setAttribute('color', new F(this.c, 3)); g.setAttribute('aSway', new F(this.s, 1)); g.setAttribute('aAO', new F(this.a, 1)); g.setIndex(this.i); return g;
  }
}
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), RGB = (r, g, b) => new THREE.Color(r, g, b), UP = V3(0, 1, 0);

/* one feather-shaped frond: a drooping rib with folded leaflets */
function frond(G, o, yaw, { len, rise, droop, n, w, c0, c1, sway = .4, ao = 1, sag = .5, thick = 1 }, r) {
  const out = V3(Math.sin(yaw), 0, Math.cos(yaw)), side = V3(out.z, 0, -out.x), at = t => o.clone().addScaledVector(out, len * t * (1 - .18 * t)).add(V3(0, rise * t - droop * t * t, 0));
  const seg = 6, rib = []; for (let i = 0; i <= seg; i++) rib.push(at(i / seg));
  G.tube(rib, rib.map((_, i) => .035 * thick * (1 - i / seg * .85)), 3, () => c1.clone().multiplyScalar(.9), i => sway * (i / seg) ** 1.5, () => ao);
  for (let i = 0; i < n; i++) {
    const t = .1 + .9 * (i + .5) / n, q = at(t), tan = at(Math.min(1, t + .03)).sub(at(t - .03)).normalize(), L = w * Math.pow(Math.sin(Math.PI * Math.min(1, t * .84 + .13)), .75) * (.9 + .2 * r()), hw = len / n * .42;
    for (const sd of [-1, 1]) {
      const d = side.clone().multiplyScalar(sd * .86).addScaledVector(tan, .5).add(V3(0, -.12 - sag * .35, 0)).normalize(), tip = q.clone().addScaledVector(d, L).add(V3(0, -sag * L * .55, 0)), mid = q.clone().addScaledVector(d, L * .42);
      const nr = UP.clone().multiplyScalar(.8).addScaledVector(side, sd * .35).addScaledVector(out, .25).normalize(), k = .85 + .3 * r(), a = c0.clone().multiplyScalar(k * .8), b = c0.clone().lerp(c1, .5 + .5 * t).multiplyScalar(k), s = sway * t ** 1.5;
      const A = G.v(q, nr, a, s, ao * .72), B = G.v(mid.clone().addScaledVector(tan, hw), nr, b, s * 1.1, ao), C = G.v(mid.clone().addScaledVector(tan, -hw), nr, b, s * 1.1, ao), D = G.v(tip, nr, b.clone().lerp(c1, .4), s * 1.3 + .02, ao);
      G.i.push(A, B, C, B, D, C);
    }
  }
}
function palmGeo(seed, lod) {
  const r = mulberry(seed), G = new Geo(), h = 6.2 + r() * 3.2, lean = .8 + r() * 1.9, la = r() * 6.28, seg = lod ? 6 : 30, pts = [], rad = [];
  for (let i = 0; i <= seg; i++) { const t = i / seg, b = lean * Math.pow(t, 1.7) - .35 * lean * t * t * t; pts.push(V3(Math.cos(la) * b, h * t - .3, Math.sin(la) * b)); rad.push((.27 * (1 - t) ** 3 + .165 - .05 * t) * (lod ? 1 : 1 + .09 * (i % 3 === 1))); }
  G.tube(pts, rad, lod ? 5 : 9, (i, k) => { const s = .75 + .3 * ((i * 7 + k * 3) % 5) / 5; return RGB(.34 * s, .245 * s, .155 * s).lerp(RGB(.2, .2, .1), i % 3 ? 0 : .7).multiplyScalar(i % 3 ? 1.05 : .62); }, i => .22 * (i / seg) ** 2, i => .55 + .45 * Math.min(1, i / seg * 5) - .3 * Math.max(0, i / seg - .85) / .15);
  const top = pts[seg].clone(), nf = lod ? 9 : 13;
  for (let i = 0; i < nf; i++) { const ring = i % 3, yaw = i / nf * 6.283 * 2.0 + r() * .5; frond(G, top, yaw, { len: 3.1 + r() * .7, rise: [2.3, 1.2, .1][ring] + r() * .4, droop: [2.9, 2.9, 2.5][ring] + r() * .5, n: lod ? 6 : 19, w: lod ? 1.05 : .95, c0: RGB(.075, .185, .03), c1: RGB(.27, .40, .075), sway: .5, ao: [1, .85, .62][ring], sag: .65 }, r); }
  if (!lod) {
    for (let i = 0; i < 3; i++) frond(G, top.clone().add(V3(0, -.15, 0)), r() * 6.28, { len: 2.1, rise: -.7, droop: 1.9, n: 10, w: .55, c0: RGB(.27, .17, .07), c1: RGB(.42, .29, .13), sway: .3, ao: .6, sag: 1 }, r);
    const nut = new THREE.IcosahedronGeometry(.17, 1); for (let i = 0; i < 5; i++) { const a = i * 1.35 + r(); G.add(nut, new THREE.Matrix4().makeTranslation(top.x + Math.cos(a) * .27, top.y - .22 - r() * .1, top.z + Math.sin(a) * .27), i % 2 ? RGB(.20, .12, .05) : RGB(.24, .27, .07), .22, .7); }
  }
  return G.build();
}
function treeGeo(seed, lod) {
  const r = mulberry(seed), G = new Geo(), h = 5.5 + r() * 3, bark = (i, k) => RGB(.21, .155, .11).multiplyScalar(.75 + .4 * ((i * 5 + k * 3) % 4) / 4), blobs = [];
  const trunk = [V3(0, -.4, 0), V3(.05, .25, 0), V3(.12, h * .35, .1), V3(.3 * (r() - .5), h * .68, .3 * (r() - .5))]; G.tube(trunk, [.62, .34, .25, .19], lod ? 5 : 8, bark, i => i * .02, i => [.45, .6, .8, .5][i]);
  const n = 5; for (let i = 0; i < n; i++) { const a = i / n * 6.28 + r(), d = i ? 1.6 + r() * 1.1 : 0, y = i ? h * (.70 + r() * .24) : h * 1.04; const c = V3(Math.cos(a) * d, y, Math.sin(a) * d); blobs.push([c, 1.45 + r() * .75]); if (!lod) G.tube([trunk[3], trunk[3].clone().lerp(c, .55).add(V3(0, .2, 0)), c], [.17, .1, .05], 5, bark, () => .05, () => .45); }
  const hue = r(), dark = RGB(.035 + .02 * hue, .105, .025), light = RGB(.19 + .09 * hue, .31, .055), core = new THREE.IcosahedronGeometry(1, lod ? 1 : 2);
  for (const [c, R] of blobs) {
    G.add(core, new THREE.Matrix4().compose(c, new THREE.Quaternion(), lod ? V3(R * .88, R * .72, R * .88) : V3(R * .70, R * .56, R * .70)), lod ? dark.clone().lerp(light, .3) : dark.clone().multiplyScalar(.8), .08, lod ? .7 : .4);
    const m = lod ? 90 : 640;
    for (let i = 0; i < m; i++) {
      const y = 1 - 2 * (i + .5) / m, q = Math.sqrt(1 - y * y), a = i * 2.39996 + r() * .4, d = V3(q * Math.cos(a), y, q * Math.sin(a)), inner = !lod && i % 3 === 0, rr = (inner ? .84 : 1) * R * (.80 + .34 * r() * r() + .10 * Math.sin(d.x * 5 + d.y * 4) * Math.cos(d.z * 5)), p = c.clone().add(V3(d.x * rr, d.y * rr * .82, d.z * rr));
      if (blobs.some(([o, S]) => o !== c && p.distanceTo(o) < S * .72)) continue;
      const nrm = d.clone().lerp(p.clone().sub(V3(0, h * .6, 0)).normalize(), .4).add(V3(0, .25, 0)).normalize(), t1 = V3().crossVectors(d, V3(r() - .5, r() - .5, r() - .5)).normalize(), t2 = V3().crossVectors(d, t1).addScaledVector(d, (r() - .3) * .9).normalize(), L = (lod ? .50 : .235) * (.7 + .7 * r()), W = L * .5;
      const occ = clamp(.42 + .42 * d.y + .25 * r() + .1 * (p.y - h * .7), .25, 1) * (inner ? .62 : 1), col = dark.clone().lerp(light, clamp(.22 + .34 * d.y + .62 * r(), 0, 1)), sw = .12 + .08 * r();
      const A = G.v(p.clone().addScaledVector(t2, -L), nrm, col, sw, occ), B = G.v(p.clone().addScaledVector(t1, W), nrm, col, sw + .03, occ), C = G.v(p.clone().addScaledVector(t2, L).addScaledVector(d, -.1), nrm, col.clone().lerp(light, .3), sw + .06, occ), D = G.v(p.clone().addScaledVector(t1, -W), nrm, col, sw + .03, occ);
      G.i.push(A, B, C, A, C, D);
    }
  }
  return G.build();
}
function fernGeo(seed) { const r = mulberry(seed), G = new Geo(), n = 9; for (let i = 0; i < n; i++) frond(G, V3(0, .02, 0), i / n * 6.28 + r() * .4, { len: .75 + r() * .4, rise: .75 + r() * .35, droop: .85 + r() * .2, n: 9, w: .24, c0: RGB(.06, .17, .03), c1: RGB(.24, .39, .08), sway: .07, ao: .8, sag: .25, thick: .3 }, r); return G.build(); }
/* big paddle leaves (banana / taro) */
function paddleGeo(seed) {
  const r = mulberry(seed), G = new Geo(), n = 8;
  for (let k = 0; k < n; k++) {
    const yaw = k / n * 6.28 * 1.6 + r() * .6, out = V3(Math.sin(yaw), 0, Math.cos(yaw)), side = V3(out.z, 0, -out.x), L = 1.0 + r() * .6, up = 1.15 + r() * .7, seg = 7, b0 = G.count, base = RGB(.07, .20, .035), tipc = RGB(.25, .42, .085);
    for (let i = 0; i <= seg; i++) {
      const t = i / seg, q = out.clone().multiplyScalar(.1 + L * t * t * .95 + .15 * t).add(V3(0, up * (t * 1.55 - t * t * .95), 0)), w = t < .3 ? .02 : .29 * Math.pow(Math.sin(Math.PI * Math.min(1, (t - .3) / .7 * .9 + .06)), .7), nr = UP.clone().addScaledVector(out, .5 * t).normalize();
      for (const e of [-1, 0, 1]) G.v(q.clone().addScaledVector(side, e * w).add(V3(0, Math.abs(e) * w * .32, 0)), nr.clone().addScaledVector(side, -e * .28).normalize(), base.clone().lerp(tipc, (e ? .35 : .75) + .25 * t * r()), .12 * t * t, .45 + .55 * t);
      if (i) for (const e of [0, 1]) { const a = b0 + (i - 1) * 3 + e; G.i.push(a, a + 3, a + 1, a + 1, a + 3, a + 4); }
    }
  }
  return G.build();
}
function bushGeo(seed, flower) {
  const r = mulberry(seed), G = new Geo(), dark = RGB(.04, .115, .025), light = RGB(.20, .33, .06); G.add(new THREE.IcosahedronGeometry(1, 1), new THREE.Matrix4().compose(V3(0, .3, 0), new THREE.Quaternion(), V3(.60, .40, .56)), dark, .02, .45);
  for (let i = 0; i < 330; i++) {
    const y = 1 - 1.35 * (i + .5) / 330, q = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996, d = V3(q * Math.cos(a), y, q * Math.sin(a)), lb = i % 3, p = V3(d.x * .50 + [.30, -.32, .02][lb], [.26, .30, .42][lb] + d.y * .42, d.z * .50 + [.16, .12, -.30][lb]).multiplyScalar(.9 + .25 * r()), t1 = V3().crossVectors(d, V3(r() - .5, r() - .5, r() - .5)).normalize(), t2 = V3().crossVectors(d, t1).addScaledVector(d, r() * .8).normalize(), L = .125 * (.7 + .7 * r()), nr = d.clone().add(V3(0, .4, 0)).normalize(), c = dark.clone().lerp(light, clamp(.2 + .35 * d.y + .6 * r(), 0, 1)), o = clamp(.4 + .6 * p.y, .3, 1);
    const A = G.v(p.clone().addScaledVector(t2, -L), nr, c, .03, o), B = G.v(p.clone().addScaledVector(t1, L * .5), nr, c, .04, o), C = G.v(p.clone().addScaledVector(t2, L), nr, c, .05, o), D = G.v(p.clone().addScaledVector(t1, -L * .5), nr, c, .04, o); G.i.push(A, B, C, A, C, D);
  }
  if (flower) for (let i = 0; i < 9; i++) {
    const a = i * 2.4 + r(), y = .35 + .6 * r(), q = Math.sqrt(1 - y * y), d = V3(q * Math.cos(a), y, q * Math.sin(a)), p = V3(d.x * .72, .32 + d.y * .58, d.z * .72), t1 = V3().crossVectors(d, UP).normalize(), t2 = V3().crossVectors(d, t1), ce = G.v(p, d, RGB(.85, .55, .08), .05, 1), ring = [];
    for (let k = 0; k < 10; k++) { const w = k / 10 * 6.283, R = k % 2 ? .055 : .12; ring.push(G.v(p.clone().addScaledVector(t1, Math.cos(w) * R).addScaledVector(t2, Math.sin(w) * R).addScaledVector(d, .035), d, flower.clone().multiplyScalar(k % 2 ? .7 : 1.05), .05, 1)); }
    for (let k = 0; k < 10; k++) G.i.push(ce, ring[k], ring[(k + 1) % 10]);
  }
  return G.build();
}
function reedGeo(seed) { const r = mulberry(seed), G = new Geo(); for (let k = 0; k < 15; k++) { const a = r() * 6.28, d = r() * .4, o = V3(Math.cos(a) * d, -.5, Math.sin(a) * d), h = 1.3 + r() * .9, b = V3(r() - .5, 0, r() - .5).multiplyScalar(.7), c = RGB(.13, .24, .05).lerp(RGB(.32, .36, .12), r()); G.tube([o, o.clone().add(V3(b.x * .3, h * .5, b.z * .3)), o.clone().add(V3(b.x, h, b.z))], [.018, .016, .003], 3, () => c, i => i * .06, i => [.4, .8, 1][i]); if (k % 4 === 0) G.tube([o.clone().add(V3(b.x * .9, h * .93, b.z * .9)), o.clone().add(V3(b.x * 1.05, h * 1.13, b.z * 1.05))], [.035, .03], 5, () => RGB(.24, .12, .05), () => .12); } return G.build(); }
function lilyGeo(seed) { const r = mulberry(seed), G = new Geo(); for (let k = 0; k < 6; k++) { const c = V3((r() - .5) * 2.6, .02 + k * .003, (r() - .5) * 2.6), R = .2 + r() * .22, a0 = r() * 6.28, col = RGB(.075, .22, .05).lerp(RGB(.2, .34, .08), r()), m = G.v(c, UP, col.clone().multiplyScalar(1.4), .0, 1); let p = -1; for (let i = 0; i <= 14; i++) { const w = a0 + .25 + i / 14 * 5.8, q = G.v(c.clone().add(V3(Math.cos(w) * R, .012, Math.sin(w) * R)), UP, col, 0, 1); if (p >= 0) G.i.push(m, q, p); p = q; } if (k % 3 === 0) for (let i = 0; i < 9; i++) { const w = i / 9 * 6.28, d = V3(Math.cos(w), 0, Math.sin(w)), s = V3(-d.z, 0, d.x), pk = RGB(.95, .55, .66), nr = d.clone().add(UP).normalize(); const A = G.v(c.clone().add(V3(0, .03, 0)), nr, RGB(.95, .85, .6)), B = G.v(c.clone().addScaledVector(d, .08).addScaledVector(s, .035).add(V3(0, .09, 0)), nr, pk), C = G.v(c.clone().addScaledVector(d, .15).add(V3(0, .14, 0)), nr, pk), D = G.v(c.clone().addScaledVector(d, .08).addScaledVector(s, -.035).add(V3(0, .09, 0)), nr, pk); G.i.push(A, B, C, A, C, D); } } return G.build(); }
function logGeo(seed) { const r = mulberry(seed), G = new Geo(), pts = [], rad = []; for (let i = 0; i <= 8; i++) { pts.push(V3((i / 8 - .5) * 3.4, .16 + .1 * Math.sin(i * .9 + seed), .22 * Math.sin(i * .7))); rad.push(.19 * (1 - i / 8 * .55) * (.9 + .2 * r()) * (i === 0 || i === 8 ? .6 : 1)); } const c = (i, k) => RGB(.44, .37, .29).multiplyScalar(.7 + .5 * ((k * 5 + i) % 4) / 4); G.tube(pts, rad, 8, c, () => 0, i => .85); G.tube([pts[4], pts[4].clone().add(V3(.2, .4, .25)), pts[4].clone().add(V3(.35, .75, .6))], [.08, .06, .02], 5, c); return G.build(); }

/* boulder: sphere chiselled by random planes, edges kept crisp */
function rockGeo(seed, det = 7, squash = .72) {
  const r = mulberry(seed), g = new THREE.IcosahedronGeometry(1, det), p = g.attributes.position, pl = [], q = V3();
  for (let i = 0; i < 17; i++) { const y = r() * 1.7 - .7, a = r() * 6.28, s = Math.sqrt(Math.max(0, 1 - y * y)); pl.push([V3(s * Math.cos(a), y, s * Math.sin(a)).normalize(), .58 + r() * .30]); }
  for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(p, i); for (const [n, d] of pl) { const e = q.dot(n) - d; if (e > 0) q.addScaledVector(n, -e * .94); } q.multiplyScalar(1 + .05 * perlin(q.x * 2.5 + seed, q.y * 2.5 + q.z * 2)); p.setXYZ(i, q.x * (1 + .25 * Math.sin(seed)), q.y * squash, q.z); }
  const o = toCreasedNormals(g, .55), n = o.attributes.position.count, ao = new Float32Array(n); for (let i = 0; i < n; i++) ao[i] = clamp(.62 + .7 * o.attributes.position.getY(i), .3, 1);
  o.setAttribute('aAO', new THREE.BufferAttribute(ao, 1)); o.deleteAttribute('uv'); return o;
}

/* ---- instanced scatter with per-item culling and two levels of detail ---- */
class Scatter {
  constructor(scene, variants, mat, depth, { r = 3, lodAt = 60, far = 1e9, shadow = true } = {}) {
    this.v = variants.map(([hi, lo]) => ({ hi, lo, items: [] })); this.o = { r, lodAt, far, shadow }; this.mat = mat; this.depth = depth; this.scene = scene;
  }
  put(k, x, y, z, s, yaw = 0, tint = null, tilt = 0, q = null) {
    const m = new THREE.Matrix4().compose(V3(x, y, z), q || new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt * Math.cos(yaw * 3), yaw, tilt * Math.sin(yaw * 3))), typeof s === 'number' ? V3(s, s, s) : s);
    this.v[k % this.v.length].items.push({ m: m.elements, x, y, z, r: this.o.r * (typeof s === 'number' ? s : Math.max(s.x, s.y, s.z)), c: tint || [1, 1, 1] });
  }
  finish() {
    for (const v of this.v) for (const k of ['hi', 'lo']) if (v[k]) {
      const n = Math.max(1, v.items.length + (this.room || 0), this.cap || 0), im = new THREE.InstancedMesh(v[k], this.mat, n); im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.instanceColor.setUsage(THREE.DynamicDrawUsage);
      im.frustumCulled = false; im.castShadow = this.o.shadow; im.receiveShadow = true; if (this.depth) im.customDepthMaterial = this.depth; im.count = 0; this.scene.add(im); v[k + 'M'] = im;
    }
  }
  update(fr, cam, q = 1) {
    for (const v of this.v) {
      let a = 0, b = 0; const A = v.hiM, B = v.loM, ka = v.ka ??= [], kb = v.kb ??= []; let newA = false, newB = false;
      for (let i = 0; i < v.items.length; i++) { const t = v.items[i];
        const cx = t.x, cy = t.y + t.r * .5, cz = t.z, R = t.r * 1.3 + 4; let ok = true;
        for (const p of fr.planes) if (p.normal.x * cx + p.normal.y * cy + p.normal.z * cz + p.constant < -R) { ok = false; break; }
        if (!ok) continue; const d = Math.hypot(cx - cam.x, cy - cam.y, cz - cam.z); if (d > this.o.far * q) continue;
        if (B && d > this.o.lodAt * q) { if (kb[b] !== t) { kb[b] = t; newB = true; B.instanceMatrix.array.set(t.m, b * 16); B.instanceColor.array.set(t.c, b * 3); } b++; } else { if (ka[a] !== t) { ka[a] = t; newA = true; A.instanceMatrix.array.set(t.m, a * 16); A.instanceColor.array.set(t.c, a * 3); } a++; }
      }
      for (const [M, n, fresh] of [[A, a, newA], [B, b, newB]]) if (M) { M.count = n; M.visible = n > 0; if (fresh) /* send only what changed */ for (const at of [M.instanceMatrix, M.instanceColor]) { at.needsUpdate = true; } }
    }
  }
}

const COLLIDERS = [];          // {x,z,r} trunks and boulders the hero walks around
function makeFlora(scene) {
  const r = mulberry(2024), swayP = 'attribute float aSway;', swayV = `vec3 ip=instanceMatrix[3].xyz; float gst=sin(uTime*1.1+ip.x*.07+ip.z*.05)*.6+sin(uTime*2.3+ip.x*.31+position.x*1.7)*.28; transformed.xz+=vec2(.8,.5)*gst*aSway; transformed.y+=sin(uTime*2.9+position.x*3.+position.z*2.+ip.x)*.10*aSway;`;
  const leaf = softLight(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .62, side: THREE.DoubleSide }), { key: 'leaf', wrap: [.55, .62, .3], rim: .1, vertAO: true, spec: .55, vpars: swayP, vert: swayV, nfrag: 'normal=normalize(vNormal); { vec3 vd=normalize(vViewPosition); normal=normalize(normal+vd*max(0.,.3-dot(normal,vd))); }', frag: `float cd=length(vViewPosition),lim=min(uCamDist*.3,7.); vec3 hc=uLook-cameraPosition; float hl=length(hc); hc/=hl; vec3 fc=vWP-cameraPosition; float al=dot(fc,hc),pd=length(fc-hc*al),rad=clamp(hl*.09,1.1,3.2); float kp=al<hl-.9?smoothstep(rad*.75,rad*1.35,pd):1.; if(uCamDist>5.) kp=min(kp,smoothstep(lim*.62,lim,cd)); if(kp<1.){ float di=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))); if(di>=kp) discard; } diffuseColor.rgb*=.86+.28*texture2D(uNoise,vWP.xz*.35+vWP.y*.2).r;` });
  const depth = softDepth(swayP, swayV);
  const rockM = softLight(new THREE.MeshStandardMaterial({ roughness: .9 }), {
    key: 'rock', rim: .12, vertAO: true, spec: .6, pars: ROCK_GLSL,
    frag: `vec3 wn=normalize(inverseTransformDirection(normalize(vNormal),viewMatrix)); float hg; vec3 rc=rockCol(vWP*1.7,wn,hg)*1.12*diffuseColor.rgb; float mo=texture2D(uNoise,vWP.xz*.21).g; vec4 T=ht(vWP.xz);
      rc=mix(rc,grassColor(vWP.xz)*.85,smoothstep(.55,.9,wn.y+(mo-.5)*1.1)*.8*smoothstep(1.2,3.,vWP.y)); float wet=smoothstep(.45,.0,vWP.y-T.b)*smoothstep(.0,.1,max(T.b,1.-step(1.2,vWP.y))); diffuseColor.rgb=rc*mix(1.,.5,wet);`, rfrag: 'roughnessFactor=mix(.9,.35,wet);' });
  const palms = new Scatter(scene, [11, 22, 33, 44, 55].map(s => [palmGeo(s), palmGeo(s, 1)]), leaf, depth, { r: 9, lodAt: 62, far: 560 });
  const trees = new Scatter(scene, [7, 8, 9, 10].map(s => [treeGeo(s), treeGeo(s, 1)]), leaf, depth, { r: 9, lodAt: 58, far: 560 });
  const small = new Scatter(scene, [[fernGeo(3)], [paddleGeo(5)], [bushGeo(6)], [bushGeo(7, RGB(.85, .09, .08))], [bushGeo(8, RGB(.95, .62, .12))], [fernGeo(13)], [paddleGeo(15)]], leaf, depth, { r: 1.6, far: 150 });
  const wetp = new Scatter(scene, [[reedGeo(1)], [reedGeo(2)], [lilyGeo(3)], [lilyGeo(4)]], leaf, depth, { r: 2, far: 150 });
  const logs = new Scatter(scene, [[logGeo(1)], [logGeo(2)]], leaf, depth, { r: 2.2, far: 220 });
  const rocks = new Scatter(scene, [1, 2, 3, 4, 5, 6].map(s => [rockGeo(s * 13, 8), rockGeo(s * 13, 3)]), rockM, null, { r: 1.2, lodAt: 70, far: 560 });
  const tint = a => { const k = 1 - a * .75 + r() * a, w = r(); return [k * (.62 + .55 * w), k * (.86 + .16 * w), k * (1.15 - .35 * w)]; };
  const inClear = (x, z, m = 0) => Math.hypot(x - CLEARING.x, z - CLEARING.z) < CLEARING.r + m + 6 * perlin(x * .06, z * .06);
  const start = (x, z) => Math.hypot(x - 3, z - 34) < 9;
  const free = (x, z, d) => { for (const c of COLLIDERS) if ((c.x - x) ** 2 + (c.z - z) ** 2 < (d + c.r) ** 2) return false; return true; };
  const each = (step, f) => { for (let z = -HALF + 6; z < HALF - 6; z += step) for (let x = -HALF + 6; x < HALF - 6; x += step) { const px = x + (r() - .5) * step, pz = z + (r() - .5) * step; f(px, pz, heightAt(px, pz), waterAt(px, pz)); } };
  // boulders first: they claim space
  const rock = (x, z, s, sink = .25, k = r() * 6 | 0, sy = 1) => { const y = Math.min(heightAt(x, z), ...[0, 1, 2, 3].map(a => heightAt(x + Math.cos(a * 1.57) * s * .7, z + Math.sin(a * 1.57) * s * .7) + s * .12)); rocks.put(k, x, y + s * (.3 - sink), z, V3(s * (.85 + .4 * r()), s * sy * (.8 + .4 * r()), s * (.85 + .4 * r())), r() * 6.28, [.9 + .2 * r(), .9 + .18 * r(), .9 + .16 * r()], .25); if (s > .55) COLLIDERS.push({ x, z, r: s * .92 }); };
  for (const [x, z, s, sk, sy] of [[4.4, -58.6, 2.6, .1, 1.5], [15.8, -58.8, 2.9, .1, 1.4], [2.6, -54, 1.7, .3, 1], [18, -54, 1.9, .3, 1], [17.6, -49.6, 1.1, .3, 1], [3.6, -48.2, 1.0, .3, 1], [12.6, -56.2, .9, .3, 1], [7.4, -56.6, 1.1, .25, 1], [5.9, -62.6, 1.5, .2, 1.2], [14.3, -62.8, 1.7, .2, 1.2], [-9, -58, 3.4, .1, 1.7], [29, -60, 3.6, .1, 1.6], [-19, -61, 3, .1, 1.5], [39, -64, 3.2, .1, 1.5], [21.5, -56.5, 2.4, .2, 1.3], [-1.5, -57.5, 2.2, .2, 1.3]]) rock(x, z, s, sk, r() * 6 | 0, sy);
  each(6, (x, z, h, w) => {
    if (inClear(x, z) || start(x, z)) return; const sl = slopeAt(x, z), n = perlin(x * .045, z * .045, 256, 88);
    if (h < -.4 || (w && h < w - .3)) return;
    const p = sl > .55 ? .32 : h < 1.6 ? (n > .3 ? .55 : .02) : n > .42 ? .3 : .025; if (r() < p) { const big = r() < .22 ? 1.5 + r() * 1.3 : .35 + r() * .8; if (!free(x, z, big)) return; rock(x, z, big); for (let i = 0; i < 3; i++) if (r() < .7) { const a = r() * 6.28; rock(x + Math.cos(a) * big * 1.4, z + Math.sin(a) * big * 1.4, big * (.2 + .25 * r())); } }
  });
  for (let i = 0; i < CREEK.length; i += 3) for (const s of [-1, 1]) if (r() < .5) { const c = CREEK[i], d = CREEK[Math.min(i + 1, CREEK.length - 1)], o = CREEK[Math.max(0, i - 1)], tx = d.x - o.x, tz = d.z - o.z, l = Math.hypot(tx, tz) || 1, k = 2.1 + r() * 1.6; rock(c.x - tz / l * k * s, c.z + tx / l * k * s, .22 + r() * .42); }
  for (let i = 0; i < 46; i++) { const a = r() * 6.28, d = POND.r + 1.5 + r() * 2; const x = POND.x + Math.cos(a) * d, z = POND.z + Math.sin(a) * d / 1.15; if (Math.abs(heightAt(x, z) - POND.level) < .5) rock(x, z, .22 + r() * .55); }
  // sea stacks offshore
  for (const [a, d, s] of [[.2, 205, 7], [.28, 214, 4.5], [2.9, 208, 6], [-2.6, 212, 8], [-2.5, 221, 4.5], [1.35, 216, 5]]) { const x = Math.cos(a) * d, z = Math.sin(a) * d; for (let i = 0; i < 4; i++) rocks.put(r() * 6 | 0, x + (r() - .5) * s * 1.6, -1.5 + r() * 1.5, z + (r() - .5) * s * 1.6, V3(s * (.5 + .4 * r()), s * (.8 + .9 * r()), s * (.5 + .4 * r())), r() * 6, [.95, .95, .95], .2); }
  // palms: beaches, pond rim, a few inland
  each(5.2, (x, z, h, w) => {
    if (h < .85 || w || slopeAt(x, z) > .5 || start(x, z)) return; const beach = sstep(4.6, 1.6, h), n = perlin(x * .035, z * .035, 256, 21), p = beach * (n > .02 ? .5 : .05) + (Math.hypot(x - POND.x, z - POND.z) < 30 ? .16 : 0) + (inClear(x, z, 4) ? 0 : .012); if (r() > p * (inClear(x, z) ? .15 : 1) || !free(x, z, 1.5)) return;
    palms.put(r() * 5 | 0, x, h, z, .85 + r() * .45, r() * 6.28, tint(.3), .06); COLLIDERS.push({ x, z, r: .34 });
  });
  // jungle
  each(5.4, (x, z, h, w) => {
    if (h < 2.6 || w || inClear(x, z, 5) || start(x, z) || Math.hypot(x - POND.x, z - POND.z) < 24 || nearestOn(CREEK, x, z).d < 6 || (Math.abs(x - FALL.x) < 9 && z > -70 && z < -30)) return; const sl = slopeAt(x, z); if (sl > .8) return;
    const n = fbm(x * .017, z * .017, 3, 70), p = sstep(-.06, .16, n) * .62 * (h > 34 ? .4 : 1); if (r() > p || !free(x, z, 1.6)) return; trees.put(r() * 4 | 0, x, h - .1, z, .8 + r() * .55, r() * 6.28, tint(.35), .05); COLLIDERS.push({ x, z, r: .42 });
  });
  // undergrowth
  each(3.1, (x, z, h, w) => {
    if (h < 1.7 || (w && h < w + .35) || slopeAt(x, z) > .8) return; const n = fbm(x * .017, z * .017, 3, 70), nearW = nearestOn(CREEK, x, z).d < 9 || Math.hypot(x - POND.x, z - POND.z) < 23 || (Math.abs(x - FALL.x) < 16 && z > -66 && z < -40), p = inClear(x, z, 2) ? .012 : nearW ? .34 : sstep(-.12, .15, n) * .34 + .03; if (r() > p || !free(x, z, .4)) return;
    const q = r(), k = nearW ? (q < .4 ? 1 : q < .6 ? 6 : q < .8 ? 0 : 3) : q < .3 ? 0 : q < .5 ? 5 : q < .62 ? 1 : q < .84 ? 2 : q < .93 ? 3 : 4; small.put(k, x, h - .05, z, .75 + r() * .7, r() * 6.28, tint(.35));
  });
  for (let i = 0; i < 260; i++) { const a = r() * 6.28, d = POND.r * (.5 + .75 * r()), x = POND.x + Math.cos(a) * d, z = POND.z + Math.sin(a) * d / 1.15, dp = POND.level - heightAt(x, z), n = perlin(x * .12, z * .12, 256, 14); if (dp > .02 && dp < .55 && n > -.05) wetp.put(r() * 2 | 0, x, POND.level - .1, z, .8 + r() * .5, r() * 6.28, tint(.3)); else if (dp > .7 && n > .12) wetp.put(2 + (r() * 2 | 0), x, POND.level + .02, z, .9 + r() * .5, r() * 6.28, tint(.2)); }
  each(17, (x, z, h) => { if (h > .5 && h < 1.7 && r() < .3 && !start(x, z)) logs.put(r() * 2 | 0, x, h, z, .8 + r() * .6, r() * 6.28, [1, 1, 1]); });
  // keep the camp shelf open (done last, so the rest of the island is unchanged)
  { const near = o => Math.hypot(o.x - CAMP.x, o.z - CAMP.z) < CAMP.r, tall = o => Math.hypot(o.x - CAMP.x, o.z - CAMP.z - 6) < 16; for (const s of [palms, trees, small, rocks]) for (const v of s.v) v.items = v.items.filter(o => !(near(o) || ((s === palms || s === trees) && tall(o))) || (s === small && Math.hypot(o.x - CAMP.x, o.z - CAMP.z) > CAMP.r * .8)); for (let i = COLLIDERS.length; i--;) if (near(COLLIDERS[i]) || (COLLIDERS[i].r < .5 && tall(COLLIDERS[i]))) COLLIDERS.splice(i, 1); }
  plantIsles({ palms, trees, small, rocks, logs });
  const all = [palms, trees, small, wetp, logs, rocks]; small.room = 60; trees.room = 12; all.forEach(s => s.finish());
  return { all, palms, leafy: trees, small, stones: rocks, tint, mats: { leaf, depth, rockM }, hides(x, z) { return small.v.some(v => v.items.some(o => Math.abs(o.x - x) < 1.7 && Math.abs(o.z - z) < 1.7)); }, clear(x, z, d) { for (const s of [small]) for (const v of s.v) v.items = v.items.filter(o => Math.hypot(o.x - x, o.z - z) > d); }, counts: { palms: palms.v.reduce((a, v) => a + v.items.length, 0), trees: trees.v.reduce((a, v) => a + v.items.length, 0), rocks: rocks.v.reduce((a, v) => a + v.items.length, 0), small: small.v.reduce((a, v) => a + v.items.length, 0) }, update(f, c, q) { all.forEach(s => s.update(f, c, q)); }, trees: [...palms.v, ...trees.v].flatMap(v => v.items), rocks: rocks.v.flatMap(v => v.items) };
}

/* ---- grass: a patch of tufts that wraps around the camera focus, planted by the height texture ---- */
function makeGrass(scene, light) {
  const layer = (S, n, blades, seg, hgt, wid, d0, d1, seed, key) => {
    const r = mulberry(seed), P = [], T = [], I = [];
    for (let b = 0; b < blades; b++) {
      const a = r() * 6.28, d = Math.sqrt(r()) * .17 * (hgt / .4), ox = Math.cos(a) * d, oz = Math.sin(a) * d, f = r() * 6.28, h = hgt * (.65 + .6 * r()), w = wid * (.7 + .5 * r()), be = h * (.25 + .5 * r()), b0 = P.length / 3;
      for (let i = 0; i <= seg; i++) { const t = i / seg, x = be * t * t, ww = w * (1 - t) ** .8; const q = s => { P.push(ox + Math.cos(f) * x - Math.sin(f) * ww * s, h * t * (1 - .18 * t), oz + Math.sin(f) * x + Math.cos(f) * ww * s); T.push(t, r()); }; if (i === seg) q(0); else { q(-1); q(1); } }
      for (let i = 0; i < seg; i++) { const k = b0 + i * 2; if (i === seg - 1) I.push(k, k + 1, k + 2); else I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I);
    const side = Math.ceil(Math.sqrt(n)), O = new Float32Array(n * 4), ord = Array.from({ length: n }, (_, i) => i); for (let i = n - 1; i > 0; i--) { const j = r() * (i + 1) | 0;[ord[i], ord[j]] = [ord[j], ord[i]]; }
    for (let i = 0; i < n; i++) { const c = ord[i]; O.set([((c % side) + r()) / side, ((c / side | 0) + r()) / side, r(), r()], i * 4); } g.setAttribute('aO', new THREE.InstancedBufferAttribute(O, 4)); g.instanceCount = n;
    const m = new THREE.Mesh(g, softLight(new THREE.MeshStandardMaterial({ roughness: .8, side: THREE.DoubleSide }), {
      key: 'grass' + key, wrap: [.5, .55, .25], spec: .35,
      vpars: 'attribute vec2 aT; attribute vec4 aO; varying float vT; varying float vRn;',
      nvert: `float gS=${S.toFixed(1)}; vec2 gp=aO.xy*gS; gp+=gS*floor((uFocus-gp)/gS+.5); vec4 gT=ht(gp);
        float ge=1.2; objectNormal=normalize(vec3(ht(gp-vec2(ge,0.)).r-ht(gp+vec2(ge,0.)).r,2.*ge,ht(gp-vec2(0.,ge)).r-ht(gp+vec2(0.,ge)).r));`,
      vert: `float gn=texture2D(uNoise,gp*.06).g; float keep=smoothstep(aO.w*.55+.18,aO.w*.55+.42,gT.g+(gn-.5)*.5); keep*=smoothstep(gS*.5,gS*.36,length(gp-uFocus));
        keep*=1.-campMask(gp); keep*=1.-smoothstep(${d0.toFixed(1)},${d1.toFixed(1)},uCamDist); float sc=keep*(.65+.75*gn+.35*aO.z);
        float ca=cos(aO.z*6.283),sa=sin(aO.z*6.283); vec3 q=position*sc; q.xz=mat2(ca,sa,-sa,ca)*q.xz;
        float wv=texture2D(uNoise,gp*.012-uTime*vec2(.045,.028)).r-.45; vec2 bd=vec2(.8,.5)*(wv*.9+.07*sin(uTime*3.+gp.x*2.+aO.w*9.))*aT.x*aT.x*sc*${(hgt * 1.5).toFixed(2)};
        vec2 hv=gp-uHero.xz; float hl=length(hv); bd+=hv/max(hl,.05)*smoothstep(.75,.1,hl)*.35*aT.x; q.y*=1.-.45*smoothstep(.6,.1,hl)*aT.x; q.xz+=bd;
        transformed=q+vec3(gp.x,gT.r-.03,gp.y); if(keep<.02) transformed=vec3(0.,-999.,0.); vT=aT.x; vRn=aO.w;`,
      pars: 'varying float vT; varying float vRn;', nfrag: 'normal=normalize(vNormal); { vec3 vd=normalize(vViewPosition); normal=normalize(normal+vd*max(0.,.3-dot(normal,vd))); }',
      frag: 'vec3 gc=grassColor(vWP.xz); diffuseColor.rgb=gc*mix(.45,1.55,vT)*(.85+.3*vRn); diffuseColor.rgb+=vec3(.07,.05,.0)*vT*vT*vRn; if(fract(vRn*7.)>.93&&vT>.72){ float fp=texture2D(uNoise,vWP.xz*.021+.6).r; if(fp>.52) diffuseColor.rgb=vRn>.6?vec3(.92,.88,.80):vRn>.3?vec3(.95,.62,.08):vec3(.80,.22,.42); }',
    })); m.frustumCulled = false; m.receiveShadow = true; m.userData.n = n; m.name = 'grass'; scene.add(m); return m;
  };
  return [layer(46, 34000, 5, light ? 2 : 3, .36, .021, 34, 56, 1, 'n'), layer(120, 42000, 6, 1, .46, .042, 90, 125, 2, 'f')];
}
