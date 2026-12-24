/* ===== Glowbells: they open after dark and light up the ground around them. Peng can dig one up at night and plant it where light is wanted =====
   Their light is painted into one map of the island that every material reads, so a hundred of them cost no more than one. */
const GM = 512, GLOWR = 8.5, GLOWMAX = 160;
function glowGeo() {
  const r = mulberry(63), G = new Geo(), C = [], E = [], tag = (c, e) => { while (C.length / 3 < G.count) { C.push(c.x, c.y, c.z); E.push(e); } };
  for (let k = 0; k < 9; k++) { const a = k / 9 * 6.2832 + r() * .4, out = V3(Math.cos(a), 0, Math.sin(a)), sd = V3(-out.z, 0, out.x), L = .26 + r() * .16, c0 = RGB(.03, .11, .075), c1 = RGB(.08, .24, .13); let p = null; for (let i = 0; i <= 5; i++) { const t = i / 5, q = out.clone().multiplyScalar(L * t).add(V3(0, .02 + .22 * t - .20 * t * t, 0)), w = .055 * Math.sin(Math.PI * (.12 + .88 * t)) + .002, n = V3(-out.x * .3, 1, -out.z * .3).normalize(), c = c0.clone().lerp(c1, t), v = [G.v(q.clone().addScaledVector(sd, -w), n, c, 0, .4 + .6 * t), G.v(q.clone().add(V3(0, -.012, 0)), n, c.clone().multiplyScalar(.7), 0, .4 + .6 * t), G.v(q.clone().addScaledVector(sd, w), n, c, 0, .4 + .6 * t)]; if (p) for (let j = 0; j < 2; j++) G.i.push(p[j], v[j], p[j + 1], p[j + 1], v[j], v[j + 1]); p = v; } }
  tag(V3(), 0);
  for (let f = 0; f < 5; f++) { const a = f / 5 * 6.2832 + .5, h = [.62, .47, .54, .40, .50][f], lean = f ? .17 : .03, s = f ? .8 : 1.05, top = V3(Math.cos(a) * lean, h, Math.sin(a) * lean); G.tube([V3(Math.cos(a) * .02, -.05, Math.sin(a) * .02), V3(Math.cos(a) * lean * .35, h * .55, Math.sin(a) * lean * .35), top], [.013, .010, .008], 5, i => RGB(.05, .16, .09).lerp(RGB(.12, .30, .22), i / 2), () => 0, i => [.4, .8, 1][i]); tag(V3(), .06);
    // six petals, modelled open; the shader folds them shut by day
    for (let k = 0; k < 6; k++) { const b = k / 6 * 6.2832 + f, out = V3(Math.cos(b), 0, Math.sin(b)), sd = V3(-out.z, 0, out.x); let p = null; for (let i = 0; i <= 4; i++) { const t = i / 4, q = top.clone().addScaledVector(out, s * (.012 + .105 * t)).add(V3(0, s * (.055 * Math.sin(t * 2.6) - .012 * t), 0)), w = s * (.036 * Math.sin(Math.PI * Math.min(1, .16 + .80 * t)) + .001), n = V3(-out.x * .5, .85, -out.z * .5).normalize(), c = RGB(.16, .34, .42).lerp(RGB(.42, .60, .62), t), v = [G.v(q.clone().addScaledVector(sd, -w), n, c), G.v(q, n, c), G.v(q.clone().addScaledVector(sd, w), n, c)]; if (p) for (let j = 0; j < 2; j++) G.i.push(p[j], v[j], p[j + 1], p[j + 1], v[j], v[j + 1]); p = v; while (C.length / 3 < G.count) { C.push(top.x, top.y, top.z); E.push(1 + .8 * (1 - t)); } } }
    G.add(new THREE.IcosahedronGeometry(.020 * s, 1), new THREE.Matrix4().makeTranslation(top.x, top.y + .035 * s, top.z), RGB(.6, .7, .4)); tag(V3(), 3); }
  const g = G.build(); g.setAttribute('aC', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('aG', new THREE.Float32BufferAttribute(E, 1)); return g;
}
class Glowbells {
  constructor(scene, nodes) {
    const d = this.d = new Uint16Array(GM * GM * 4), f = THREE.DataUtils.toHalfFloat, S = WORLD / GM; for (let j = 0; j < GM; j++) for (let i = 0; i < GM; i++) d[(j * GM + i) * 4 + 3] = f(heightAt((i + .5) * S - HALF, (j + .5) * S - HALF));
    const t = U.uGlowT.value = new THREE.DataTexture(d, GM, GM, THREE.RGBAFormat, THREE.HalfFloatType); t.magFilter = t.minFilter = THREE.LinearFilter;
    const vpars = 'attribute vec3 aC; attribute float aG; varying float vG;', vert = 'vG=aG; if(aC.y>.01){ vec3 d_=transformed-aC; float l_=length(d_.xz); d_.xz*=mix(.24,1.,uBloom); d_.y=mix(l_*1.25,d_.y,uBloom); transformed=aC+d_; }';
    this.m = new THREE.InstancedMesh(glowGeo(), softLight(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6, side: THREE.DoubleSide }), { key: 'glow', wrap: [.5, .6, .4], rim: .1, vertAO: true, spec: .5, vpars, vert, pars: 'varying float vG;', frag: 'totalEmissiveRadiance+=mix(vec3(.10,.72,.95),vec3(.70,1.,.85),smoothstep(1.4,3.,vG))*vG*uBloom*(.72+.10*sin(uTime*1.3+vWP.x*2.+vWP.z));' }), GLOWMAX); this.m.count = 0; this.m.castShadow = false; this.m.receiveShadow = true; this.m.frustumCulled = false; scene.add(this.m);
    this.ghostRing = new GroundRing(scene, '#7dffc9', .34, .5, 32); this.rings = []; this.scene = scene;
    // wild ones: a few within a short walk of the camp, the rest scattered inland
    const r = mulberry(909), L = this.list = [], put = (x, z) => { if (heightAt(x, z) < 1.6 || slopeAt(x, z) > .5 || waterDepth(x, z) > -.15 || !walkable(x, z) || !nodes.reach(x, z)) return; for (const c of COLLIDERS) if (Math.hypot(c.x - x, c.z - z) < c.r + .7) return; for (const n of nodes.list) if (Math.hypot(n.x - x, n.z - z) < 1.6) return; for (const n of L) if (Math.hypot(n.x - x, n.z - z) < 7) return; L.push({ x, z, wild: L.length, back: 0 }); };
    for (let i = 0; i < 900 && L.length < 6; i++) { const a = r() * 6.28, q = 17 + r() * 26; put(CAMP.x + Math.cos(a) * q, CAMP.z + Math.sin(a) * q); } for (let i = 0; i < 4000 && L.length < 24; i++) put((r() - .5) * 340, (r() - .5) * 340); this.paint();
  }
  get planted() { return this.list.filter(n => n.wild === undefined); }
  get open() { return U.uBloom.value > .5; }
  save() { return { p: this.planted.map(n => [+n.x.toFixed(2), +n.z.toFixed(2)]), d: this.list.filter(n => n.back).map(n => [n.wild, +n.back.toFixed(2)]) }; }
  load(s) { if (!s) return; for (const [x, z] of s.p || []) this.list.push({ x, z, back: 0 }); for (const [i, b] of s.d || []) { const n = this.list.find(n => n.wild === i); if (n) n.back = b; } this.paint(); }
  reset() { this.list = this.list.filter(n => n.wild !== undefined); this.list.forEach(n => n.back = 0); this.cancel(); this.paint(); }
  /* the plants themselves, and their light on everything around them */
  paint() {
    const L = this.list.filter(n => !n.back).slice(0, GLOWMAX), M = new THREE.Matrix4(), q = new THREE.Quaternion(), S = WORLD / GM, f = THREE.DataUtils.toHalfFloat, sum = new Map(); L.forEach((n, i) => { n.k = 'glow'; n.ready = true; n.y = heightAt(n.x, n.z); const s = 1.42 + .25 * Math.sin(n.x * 9 + n.z * 5); this.m.setMatrixAt(i, M.compose(V3(n.x, heightAt(n.x, n.z) - .01, n.z), q.setFromAxisAngle(UP, n.x * 3 + n.z), V3(s, s, s))); const i0 = Math.floor((n.x - GLOWR + HALF) / S), j0 = Math.floor((n.z - GLOWR + HALF) / S), w = Math.ceil(2 * GLOWR / S) + 1; for (let j = Math.max(0, j0); j <= Math.min(GM - 1, j0 + w); j++) for (let k = Math.max(0, i0); k <= Math.min(GM - 1, i0 + w); k++) { const d = Math.hypot((k + .5) * S - HALF - n.x, (j + .5) * S - HALF - n.z); if (d < GLOWR) { const a = 1 - d / GLOWR, o = j * GM + k; sum.set(o, (sum.get(o) || 0) + a * a * (.35 + 1.1 * a * a)); } } });
    const warm = new Map(); for (const [x, z] of this.fires || []) { const R = 11, w = Math.ceil(R / S), i0 = Math.floor((x + HALF) / S), j0 = Math.floor((z + HALF) / S); for (let j = Math.max(0, j0 - w); j <= Math.min(GM - 1, j0 + w); j++) for (let k = Math.max(0, i0 - w); k <= Math.min(GM - 1, i0 + w); k++) { const d = Math.hypot((k + .5) * S - HALF - x, (j + .5) * S - HALF - z); if (d < R) { const a = 1 - d / R; warm.set(j * GM + k, (warm.get(j * GM + k) || 0) + a * a * (.4 + 1.5 * a * a)); if (!sum.has(j * GM + k)) sum.set(j * GM + k, 0); } } }
    this.m.count = L.length; this.m.instanceMatrix.needsUpdate = true; for (const o of this.lit || []) this.d.fill(0, o * 4, o * 4 + 3); for (const [o, v] of sum) { const e = v / (1 + .4 * v); const h = warm.get(o) || 0; this.d[o * 4] = f(.30 * e + 1.05 * h); this.d[o * 4 + 1] = f(.66 * e + .46 * h); this.d[o * 4 + 2] = f(1.0 * e + .15 * h); } this.lit = [...sum.keys()]; U.uGlowT.value.needsUpdate = true;
  }
  at(x, z, r = .85) { let b = null; for (const n of this.list) if (!n.back) { const d = Math.hypot(n.x - x, n.z - z); if (d < r) { r = d; b = n; } } return b; }
  dig(n, now) { if (n.back || !this.list.includes(n)) return false; if (n.wild === undefined) this.list.splice(this.list.indexOf(n), 1); else n.back = now + 48; this.paint(); return true; }  // a wild one grows again in two days
  plant(x, z) { this.list.push({ x, z, back: 0 }); this.paint(); }
  problem(x, z, sites, home, nodes) {
    if (this.list.length >= GLOWMAX) return 'There is no more room for glowbells'; if (waterDepth(x, z) > -.08) return 'Too wet here'; if (heightAt(x, z) < .9) return 'Nothing takes root in the sand'; if (!walkable(x, z)) return 'Peng can’t plant there'; if (home && Math.hypot(x - home[0], z - home[1]) < 1.5) return 'Too close to the fire';
    for (const k in sites) if (Math.hypot(sites[k].x - x, sites[k].z - z) < sites[k].c.r + .35) return 'Something is built here'; if (this.at(x, z, .7) || this.queue.some(q => Math.hypot(q.x - x, q.z - z) < .7)) return 'There is one here already'; for (const n of nodes) if (n.ready && Math.hypot(n.x - x, n.z - z) < .7) return 'Something grows here already'; return '';
  }
  placing = false; queue = []; cur = null;
  cancel() { this.placing = false; this.queue = []; this.cur = null; this.ghostRing.m.visible = false; }
  update(dt, now) {
    U.uBloom.value += (sstep(.3, .8, WORLDNOW.dark) - U.uBloom.value) * (1 - Math.exp(-dt * 2)); let g = false; for (const n of this.list) if (n.back && n.back <= now) { n.back = 0; g = true; } if (g) this.paint();
    this.queue.forEach((q, i) => { const R = this.rings[i] ??= new GroundRing(this.scene, '#7dffc9', .16, .26, 20); R.set(q.x, q.z, 1, .8); }); for (let i = this.queue.length; i < this.rings.length; i++) this.rings[i].m.visible = false;
  }
}
