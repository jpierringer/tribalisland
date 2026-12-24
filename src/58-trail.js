/* ===== Life away from camp: a hide tent with a small fire, a rug, a canteen, and what they look like ===== */
const HIDE = (k = 1) => RGB(.36 * k, .205 * k, .105 * k);
function tentGeo() { // a ridge pole on two pairs of crossed sticks, hides laid over and tied down; the door looks along +Z
  const G = new Geo(), L = 1.35, W = 1.08, H = 1.5, pole = (i, k) => RGB(.34, .22, .125).multiplyScalar(wobble(i, k));
  for (const z of [-L, L]) for (const s of [-1, 1]) G.tube([V3(s * (W + .05), -.25, z), V3(0, H, z), V3(-s * .17, H + .24, z)], [.042, .036, .026], 6, pole); G.tube([V3(.012, H + .05, -L - .22), V3(0, H + .02, 0), V3(-.012, H + .04, L + .25)], [.036, .034, .030], 6, pole);
  for (const z of [-L, L]) for (let k = 0; k < 4; k++) { const y = H - .05 + k * .032, P = Array.from({ length: 9 }, (_, i) => V3(Math.sin(i / 8 * 6.2832 + .2) * .062, y + .004 * (i % 2), z + Math.cos(i / 8 * 6.2832 + .2) * .062)); G.tube(P, P.map(() => .012), 4, () => RGB(.52, .36, .2)); }
  const nu = 16, nv = 9, hide = (s, i, j) => { const u = i / nu, v = j / nv, z = lerp(-L - .06, L + .10, u), sag = .10 * Math.sin(v * Math.PI) * (.5 + .5 * Math.sin(u * Math.PI)), flare = v > .85 ? (v - .85) * .55 : 0; return V3(s * (.035 + W * v - sag * .55 + flare), H + .05 - (H - .02) * v - sag * .4 + .018 * perlin(u * 7 + s * 3, v * 6), z + .03 * perlin(v * 5, u * 3 + s)); };
  for (const s of [-1, 1]) for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = [hide(s, i, j), hide(s, i + 1, j), hide(s, i + 1, j + 1), hide(s, i, j + 1)], n = V3(s * .8, .6, 0), patch = (i / 5.4 | 0) + (j > 4 ? 3 : 0) + (s > 0 ? 7 : 0), k = [.95, 1.25, .8, 1.1, .86, 1.3, 1, 1.18, .9, 1.05, 1.28, .82, 1.12, .92][patch % 14], seam = Math.abs(i % 5.4 - .1) < .5 || j === 5; for (const o of [0, 1]) { const v = q.map(p => G.v(o ? p.clone().addScaledVector(n, -.012) : p, o ? n.clone().negate() : n, HIDE(k * (seam ? .62 : 1) * (.88 + .24 * perlin(p.z * 4, p.y * 5)) * (o ? .55 : 1)), 0, o ? .45 : lerp(.55, 1, sstep(0, .5, p.y)))); (s > 0) !== !!o ? G.i.push(v[0], v[2], v[1], v[0], v[3], v[2]) : G.i.push(v[0], v[1], v[2], v[0], v[2], v[3]); } }
  { const z = -L + .02, t = [V3(0, H, z), V3(-W, 0, z), V3(W, 0, z)]; for (const o of [0, 1]) { const v = t.map(p => G.v(p, V3(0, 0, o ? 1 : -1), HIDE(o ? .5 : .9), 0, .7)); G.i.push(...(o ? [v[0], v[1], v[2]] : [v[0], v[2], v[1]])); } } // back
  for (const s of [-1, 1]) { const z = L + .05, a = [V3(s * .03, H - .02, z), V3(s * W, .02, z), V3(s * (W * .66), .02, z + .22), V3(s * .10, H - .35, z + .10)]; for (const o of [0, 1]) { const v = a.map(p => G.v(p.clone().add(V3(0, 0, o * -.01)), V3(s * .3, .1, o ? -1 : 1).normalize(), HIDE(o ? .6 : 1.15), 0, .8)); G.i.push(v[0], v[1], v[2], v[0], v[2], v[3], v[0], v[2], v[1], v[0], v[3], v[2]); } } // door flaps, tied back
  for (const s of [-1, 1]) for (const z of [-1.1, 0, 1.15]) { G.tube([V3(s * (W + .06), .05, z), V3(s * (W + .34), -.02, z * 1.06)], [.007, .007], 4, () => RGB(.52, .36, .2)); G.tube([V3(s * (W + .33), -.12, z * 1.06), V3(s * (W + .38), .13, z * 1.06)], [.022, .016], 5, pole); }
  for (let i = 0; i < 9; i++) for (let j = 0; j < 5; j++) { const p = (a, b) => V3(lerp(-.55, .55, a / 9), .035 + .02 * perlin(a, b * 2), lerp(-1.1, .95, b / 5)), q = [p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)].map(v => G.v(v, UP, RGB(.42, .31, .19).multiplyScalar(.8 + .3 * perlin(v.x * 5, v.z * 5)), 0, .55)); G.i.push(q[0], q[2], q[1], q[0], q[3], q[2]); } // sleeping hide
  return G.build();
}
/* a hide with its natural outline, lying on whatever ground is under it */
function rugGeo(x, z, yaw) {
  const G = new Geo(), n = 44, m = 7, c = Math.cos(yaw), s = Math.sin(yaw), y0 = heightAt(x, z), R = a => { const f = Math.abs(Math.cos(a)), leg = Math.exp(-(((Math.abs(Math.sin(2 * a)) - .86) / .16) ** 2)); return (.92 + .22 * f + .27 * leg) * (1 + .03 * Math.sin(a * 9)); }, V = [];
  for (let j = 0; j <= m; j++) for (let i = 0; i < n; i++) { const a = i / n * 6.2832, r = R(a) * j / m, X = Math.cos(a) * r * 1.05, Z = Math.sin(a) * r * .74, wx = x + X * c + Z * s, wz = z - X * s + Z * c, t = j / m, spine = Math.exp(-((Z / .16) ** 2)); V.push(G.v(V3(X, heightAt(wx, wz) - y0 + (j === m ? -.01 : .045 + .012 * perlin(X * 3, Z * 3)), Z), UP, RGB(.20, .075, .03).lerp(RGB(.05, .022, .012), spine * .85).lerp(RGB(.66, .50, .33), sstep(.78, .97, t) * .85).multiplyScalar(.82 + .36 * perlin(X * 6 + 3, Z * 6)), 0, 1)); }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = V[j * n + i], b = V[j * n + (i + 1) % n], d = V[(j + 1) * n + i], e = V[(j + 1) * n + (i + 1) % n]; G.i.push(a, b, d, b, e, d); } return G.build();
}
function canteenGeo() { const G = new Geo(), P = [[0, .0], [.045, .012], [.066, .045], [.062, .085], [.038, .12], [.017, .14], [.016, .165], [.020, .172]]; G.tube(P.map(p => V3(0, -p[1], 0)), P.map(p => p[0] + .001).reverse().map((_, i) => P[i][0] + .001), 12, i => HIDE(i > 5 ? .5 : 1.15 - .1 * (i % 2)), () => 0, () => .9); return G.build(); }

class TrailCamp {
  constructor(scene, flora, mat) {
    this.scene = scene; this.flora = flora; this.mat = mat; this.list = [];
    this.ghost = new THREE.Mesh(tentGeo(), new THREE.MeshBasicMaterial({ color: '#8dff9a', transparent: true, opacity: .4, depthWrite: false, fog: false })); this.ghost.visible = false; this.ghost.renderOrder = 21; scene.add(this.ghost); this.placing = false;
  }
  front(x, z, yaw, d = 2.55) { return [x + Math.sin(yaw) * d, z + Math.cos(yaw) * d]; }
  problem(x, z, yaw, home, sites) {
    if (home && Math.hypot(x - home[0], z - home[1]) < 5) return 'Too close to the fire'; for (const t of this.list) if (Math.hypot(t.at[0] - x, t.at[1] - z) < 3.4 || Math.hypot(t.f[0] - x, t.f[1] - z) < 2.4) return 'Too close to the other tent'; const F = this.front(x, z, yaw), y = heightAt(x, z);
    for (const [a, b, r] of [[x, z, 1.7], [...F, .7]]) { for (let i = 0; i < 8; i++) { const X = a + Math.cos(i * .785) * r, Z = b + Math.sin(i * .785) * r; if (waterDepth(X, Z) > -.12) return 'Too wet here'; if (Math.abs(heightAt(X, Z) - y) > .75) return 'The ground is too uneven'; } for (const c of COLLIDERS) if (Math.hypot(c.x - a, c.z - b) < c.r + r * .85) return 'Trees or rocks are in the way'; if (!walkable(a, b)) return 'Something is in the way'; }
    for (const k in sites) if (Math.hypot(sites[k].x - x, sites[k].z - z) < sites[k].c.r + 3) return 'Something is built here'; return '';
  }
  pitch(x, z, yaw) {
    const F = this.front(x, z, yaw), T = { at: [x, z, yaw], f: F, c: { x, z, r: 1.35 }, c2: { x: F[0], z: F[1], r: .5 }, fire: new Campfire(this.scene) }, m = T.m = new THREE.Mesh(this.ghost.geometry, this.mat); this.list.push(T); this.scene.remove(T.fire.light, T.fire.ghost); T.fire.g.scale.setScalar(.78); // it lights the ground through the glow map, not with a lamp of its own
    m.position.set(x, heightAt(x, z), z); m.rotation.y = yaw; m.castShadow = m.receiveShadow = true; this.scene.add(m); setSolid(T.c, true); setSolid(T.c2, true); this.bare(T, true); this.flora.clear(x, z, 1.9); this.flora.clear(...F, 1.5); T.fire.at(...F); T.fire.g.visible = true; return T;
  }
  bare(T, on) { bareGround(T.at[0], T.at[1], 1.7, 1.7, on); bareGround(...T.f, 1.5, 1.5, on); }
  strike(T) { const i = this.list.indexOf(T); if (i < 0) return; this.list.splice(i, 1); this.scene.remove(T.m, T.fire.g); setSolid(T.c2, false); setSolid(T.c, false); this.bare(T, false); for (const o of this.list) this.bare(o, true); }
  clear() { [...this.list].forEach(T => this.strike(T)); }
  near(p, d = 12) { let b = null; for (const T of this.list) { const l = Math.hypot(p.x - T.at[0], p.z - T.at[1]); if (l < d) { d = l; b = T; } } return b; }
  /* a place to sit by the small fire */
  seat(T, p) { let b = null; for (let i = 0; i < 16; i++) { const a = i / 16 * 6.2832, x = T.f[0] + Math.cos(a) * 1.35, z = T.f[1] + Math.sin(a) * 1.35; if (!walkable(x, z) || Math.hypot(x - T.at[0], z - T.at[1]) < 2) continue; const d = Math.hypot(x - p.x, z - p.z); if (!b || d < b[0]) b = [d, x, z]; } return b ? [b[1], b[2]] : [p.x, p.z]; }
  update(dt, t) { for (const T of this.list) T.fire.update(dt, t, true); }
}
