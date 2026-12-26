/* ===== The other islands: their ground, what grows on them, where a boat can land, and the one thing each is known for ===== */
const KEEPAT = [-46, 34]; // where the Keepers live, seen from the middle of the Isle of Faces
/* six houses in a ring, open on the side of the stones. Then the places where they work: x, z from the fire, and how much room it takes */
const KEEPWORK = { cloth: [5.0, 6.0, .5], rack: [-6.3, 3.9, 1.1], wood: [-5.4, -4.8, 1.0], carve: [1.2, -7.4, .95] };
const keeperHouses = T => [0, 1, 2, 3, 4, 5].map(i => [3.02 + i * .935, 13.2, i % 3 === 2 ? 1 : 0]).map(([a, d, small]) => { const x = T.x + KEEPAT[0] + Math.sin(a) * d, z = T.z + KEEPAT[1] + Math.cos(a) * d; return { x, z, yaw: a + Math.PI, small }; });
/* The Iron Isle, seen from its middle: the walled village, its gate, and the place where the dragon sleeps */
const WALLAT = [-20, 24], WALLR = 21, GATEYAW = -2.36, LAIR = [32, -26];
const wallHouses = T => [[.9, 12.6, 0], [2.0, 13.0, 0], [3.0, 13.2, 1], [-.35, 13.4, 1]].map(([a, d, small]) => { const x = T.x + WALLAT[0] + Math.sin(a) * d, z = T.z + WALLAT[1] + Math.cos(a) * d; return { x, z, yaw: a + Math.PI, small }; });
/* where they work inside the wall: from the fire, x, z, and the room it takes */
const WALLWORK = { forge: [-7.6, 7.4, 1.9], pen: [6.6, -10.6, 0] };
const LAND = {
  iron(x, z, r, a) { // hills and forest under a black crag, with one level place for a village and one for something else
    const c = Math.cos(a), s = Math.sin(a), i = 97 + 9 * perlin(c * 1.6 + 21, s * 1.6 + 6) + 6 * perlin(c * 4 + 8, s * 4 + 3) - r, n = fbm(x * .02, z * .02, 4, 83), q = Math.hypot(x - 60, z + 32), rib = perlin(Math.atan2(z + 32, x - 60) * 2.4 + 7, q * .03, 256, 12); let h = i < 0 ? Math.max(-9, i * .16) : lerp(i * .075, 5.0 + n * 6, sstep(8, 38, i));
    h += 30 * Math.exp(-((q / 19) ** 1.9)) * (1 + .28 * rib) * sstep(0, 16, i); h = lerp(10.2 + .25 * n, h, sstep(14, 24, Math.hypot(x - LAIR[0], z - LAIR[1]))); return [i, lerp(8.0 + .08 * n, h, sstep(25, 40, Math.hypot(x - WALLAT[0], z - WALLAT[1])))];
  },
  /* each gives [distance inland, height] at x, z from its middle */
  ring(x, z, r, a) { // sand around a lagoon, open towards home
    const c = Math.cos(a), s = Math.sin(a), R0 = 52 + 7 * perlin(c * 1.7 + 3, s * 1.7 + 8), d = Math.atan2(Math.sin(a - 4.29), Math.cos(a - 4.29)), w = 14 + 5 * perlin(c * 2.6 + 9, s * 2.6 + 1) - 27 * Math.exp(-((d / .24) ** 2)), i = w - Math.abs(r - R0) + 2 * perlin(x * .06, z * .06, 256, 5);
    return [i, i < 0 ? (r < R0 ? Math.max(-2.3 - .4 * perlin(x * .05, z * .05), i * .16) : Math.max(-9, i * .16)) : Math.min(i * .17, 1.2 + i * .07) + .25 * fbm(x * .06, z * .06, 2, 40)];
  },
  fire(x, z, r, a) { // a cone with a crater
    const c = Math.cos(a), s = Math.sin(a), i = 84 + 11 * perlin(c * 1.8 + 5, s * 1.8 + 2) + 5 * perlin(c * 5, s * 5) - r, rib = perlin(a * 2.2 + 20, r * .012, 256, 31), h = i < 0 ? Math.max(-9, i * .17) : i * .055 + .5 * fbm(x * .05, z * .05, 3, 12) * sstep(0, 10, i);
    return [i, h + (33 * Math.exp(-((r / 33) ** 1.7)) * (1 + .22 * rib) - 17 * sstep(14, 5, r + 1.5 * perlin(x * .2, z * .2))) * sstep(0, 20, i)];
  },
  face(x, z, r, a) { // low jungle hills around a level clearing
    const c = Math.cos(a), s = Math.sin(a), i = 88 + 14 * perlin(c * 1.5 + 11, s * 1.5 + 4) + 8 * perlin(c * 4 + 2, s * 4 + 7) - r, n = fbm(x * .02, z * .02, 4, 61), h = i < 0 ? Math.max(-9, i * .16) : lerp(i * .07, 4.6 + n * 7, sstep(8, 40, i));
    return [i, lerp(5.4 + .1 * n, lerp(6.2 + .15 * n, h, sstep(17, 32, r)), sstep(21, 33, Math.hypot(x - KEEPAT[0], z - KEEPAT[1])))];
  },
  bird(x, z, r, a) { // a high table on the north side, a beach on the south, and a slope up in the east
    const c = Math.cos(a), s = Math.sin(a), i = 82 + 10 * perlin(c * 1.6 + 1, s * 1.6 + 13) + 6 * perlin(c * 5 + 4, s * 5 + 4) - r, dN = 4 + 9 * perlin(x * .035, 3.3) - z, w = lerp(4, 40, sstep(8, 34, x)), up = sstep(-w * .75, w * .25, dN), low = i < 0 ? Math.max(-9, i * .17) : Math.min(i * .075, 1.6 + i * .03) + .5 * fbm(x * .04, z * .04, 3, 9) * sstep(3, 15, i);
    return [i, Math.max(low, lerp(low, 15.5 + 2.2 * fbm(x * .035, z * .035, 3, 23), up * sstep(-1.5, 3.5, i + 2 * perlin(x * .16, z * .16))))];
  },
};
const TONE = { iron: { s0: [.40, .235, .15], s1: [.66, .44, .29], rock: [.50, .44, .43] }, ring: { s0: [.78, .68, .52], s1: [.95, .87, .72] }, fire: { s0: [.040, .036, .038], s1: [.115, .10, .097], rock: [.52, .42, .40] }, face: { rock: [.9, .95, .9] }, bird: { s0: [.60, .50, .36], s1: [.82, .74, .58], rock: [1.25, 1.22, 1.15] } };
function buildIsles() {
  TILES.length = 1; for (const T of ISLES) {
    const n = T.n, C = T.half; T.tone = TONE[T.id]; T.nav = false; for (const k of ['H', 'GRASS', 'SAND']) T[k] = new Float32Array(n * n); const { H, GRASS, SAND } = T;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i * CELL - C, z = j * CELL - C, r = Math.hypot(x, z), k = j * n + i, [s, h] = LAND[T.id](x, z, r, Math.atan2(z, x)); H[k] = lerp(-9, h, sstep(119, 110, r)); SAND[k] = T.id === 'ring' ? sstep(30, 9, s) : sstep(20, 8, s + 6 * perlin(x * .05, z * .05, 256, 33)) * sstep(4.6, 2.4, h); if (T.id === 'fire') SAND[k] = Math.max(SAND[k], sstep(62, 46, r + 12 * perlin(x * .04, z * .04, 256, 3)) * .9); }
    for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) { const k = j * n + i, x = i * CELL, z = j * CELL, sl = Math.hypot(H[k + 1] - H[k - 1], H[k + n] - H[k - n]) / (2 * CELL); GRASS[k] = clamp(sstep(.85, .5, sl) * (1 - sstep(.25, .6, SAND[k])) * sstep(.4, 1.5, H[k]) * (.82 + .5 * fbm(x * .05, z * .05, 2, 8)), 0, 1); }
    TILES.push(T);
  }
}
/* where a boat can lie at anchor off a coast, seen from its middle in the direction a, and where people wade ashore from it */
function landing(T, a) {
  const c = Math.cos(a), s = Math.sin(a); let r = T === HOME ? 236 : 112; while (r > 20 && waterDepth(T.x + c * r, T.z + s * r) > 1.2) r -= .5; if (r <= 20) return null; const x = T.x + c * r, z = T.z + s * r; for (const q of [0, 4, 8]) if (waterDepth(x + c * q, z + s * q) < 1.1 || rockAt(x + c * q, z + s * q, 3.4)) return null;
  for (let q = r; q > r - 22; q -= .5) { const X = T.x + c * q, Z = T.z + s * q, d = waterDepth(X, Z); if (d < .55 && walkable(X, Z)) { const I = T.x + c * (q - 9), J = T.z + s * (q - 9); if (!walkable(I, J) || waterDepth(I, J) > .3 || !canReach({ x: X, z: Z }, { x: I, z: J })) return null; return { T, a, x, z, yaw: Math.atan2(-s, c), stand: [X, Z], inland: [I, J] }; } } return null;
}
/* the landing nearest to a point, on the coast it belongs to */
function landingNear(T, p, ok = () => true) { let b = null; const n = T === HOME ? 150 : 90; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, l = landing(T, a); if (!l || !ok(l)) continue; const d = Math.hypot(l.stand[0] - p.x, l.stand[1] - p.z); if (!b || d < b[0]) b = [d, l]; } return b?.[1]; }

/* trees, bushes and boulders. With its own dice, so nothing at home moves */
function plantIsles({ palms, trees, small, rocks, logs }) {
  const r = mulberry(7431), tint = a => { const k = 1 - a * .75 + r() * a, w = r(); return [k * (.62 + .55 * w), k * (.86 + .16 * w), k * (1.15 - .35 * w)]; }, free = (x, z, d) => { for (const c of COLLIDERS) if ((c.x - x) ** 2 + (c.z - z) ** 2 < (d + c.r) ** 2) return false; return true; };
  const rock = (x, z, s, t = [1, 1, 1], sink = .25, sy = 1) => { const y = Math.min(heightAt(x, z), ...[0, 1, 2, 3].map(a => heightAt(x + Math.cos(a * 1.57) * s * .7, z + Math.sin(a * 1.57) * s * .7) + s * .12)), m = .9 + .2 * r(); rocks.put(r() * 6 | 0, x, y + s * (.3 - sink), z, V3(s * (.85 + .4 * r()), s * sy * (.8 + .4 * r()), s * (.85 + .4 * r())), r() * 6.28, t.map(v => v * m), .25); if (s > .55) COLLIDERS.push({ x, z, r: s * .92 }); };
  for (const T of ISLES) {
    const each = (step, f) => { for (let z = -108; z < 108; z += step) for (let x = -108; x < 108; x += step) { const X = T.x + x + (r() - .5) * step, Z = T.z + z + (r() - .5) * step, h = heightAt(X, Z); f(X, Z, h, slopeAt(X, Z), Math.hypot(X - T.x, Z - T.z)); } }, k = T.id, dark = k === 'fire' ? [.30, .27, .28] : k === 'bird' ? [1.25, 1.22, 1.16] : k === 'iron' ? [.55, .48, .46] : [1, 1, 1];
    each(7, (x, z, h, sl, d) => { if (h < -.5 || d < 24 && k !== 'ring') return; const p = { ring: .018, fire: h > 4 ? .22 : .05, iron: h > 13 ? .3 : .06, face: .05, bird: sl > .6 ? .3 : .05 }[k]; if (r() < p) { const s = r() < .2 ? 1.3 + r() * 1.3 : .35 + r() * .7; if (free(x, z, s)) rock(x, z, s, dark); } });
    for (let i = 0; i < { ring: 3, fire: 6, face: 4, bird: 9, iron: 7 }[k]; i++) { const a = r() * 6.28; if (Math.abs(wrapA(a - Math.atan2(-T.z, -T.x))) < .7) continue; const d = (k === 'ring' ? 80 : 96) + r() * 9, s = 2.5 + r() * 4, x = T.x + Math.cos(a) * d, z = T.z + Math.sin(a) * d; for (let q = 0; q < 3; q++) rocks.put(r() * 6 | 0, x + (r() - .5) * s * 1.5, -1.5 + r() * 1.5, z + (r() - .5) * s * 1.5, V3(s * (.5 + .4 * r()), s * (.8 + .9 * r()), s * (.5 + .4 * r())), r() * 6, dark, .2); }
    each(5, (x, z, h, sl, d) => { if (h < .8 || sl > .5) return; const p = { ring: .30, fire: h < 3.4 ? .05 : 0, face: h < 3 ? .3 : .015, iron: h < 2.6 ? .07 : 0, bird: h < 4 ? .16 : 0 }[k]; if (r() < p && free(x, z, 1.5) && !(k === 'face' && d < 24)) { palms.put(r() * 5 | 0, x, h, z, .85 + r() * .45, r() * 6.28, tint(.3), .06); COLLIDERS.push({ x, z, r: .34 }); } });
    if (k === 'iron') each(4.6, (x, z, h, sl, d) => { if (h < 2.6 || h > 15 || sl > .8) return; const X = x - T.x, Z = z - T.z, wood = sstep(-10, 25, X * .5 + Z) * sstep(-20, 14, X); if (r() < .05 + .36 * wood && free(x, z, 1.7)) { trees.put(r() * 4 | 0, x, h - .1, z, .9 + r() * .6, r() * 6.28, tint(.4).map((v, i) => v * [.80, .86, .92][i]), .05); COLLIDERS.push({ x, z, r: .42 }); } });
    if (k === 'face' || k === 'bird') each(5.2, (x, z, h, sl, d) => { if (h < 3 || sl > .75 || k === 'face' && d < 22) return; if (r() < (k === 'face' ? .42 : h > 12 ? .012 : .08) && free(x, z, 1.6)) { trees.put(r() * 4 | 0, x, h - .1, z, .8 + r() * .55, r() * 6.28, tint(.35), .05); COLLIDERS.push({ x, z, r: .42 }); } });
    each(3.6, (x, z, h, sl, d) => { if (h < 1.4 || sl > .8 || k === 'face' && d < 12) return; const p = { ring: .10, fire: h < 5 ? .06 : 0, iron: h < 13 ? .16 : 0, face: .30, bird: h > 12 ? .05 : .12 }[k]; if (r() < p && free(x, z, .4)) small.put([0, 1, 2, 3, 4, 5, 6][r() * 7 | 0], x, h - .05, z, .75 + r() * .6, r() * 6.28, tint(.35)); });
    each(19, (x, z, h) => { if (h > .5 && h < 1.6 && r() < .3 && free(x, z, 1.4)) logs.put(r() * 2 | 0, x, h, z, .8 + r() * .6, r() * 6.28, [1, 1, 1]); });
    if (k === 'iron') {
      const c = [T.x + WALLAT[0], T.z + WALLAT[1]], l = [T.x + LAIR[0], T.z + LAIR[1]], g = [c[0] + Math.sin(GATEYAW) * WALLR, c[1] + Math.cos(GATEYAW) * WALLR], out = o => Math.hypot(o.x - c[0], o.z - c[1]) > WALLR + 4.5 && Math.hypot(o.x - g[0], o.z - g[1]) > 9 && Math.hypot(o.x - l[0], o.z - l[1]) > 15 && Math.hypot(o.x - T.x + 30, o.z - T.z + 48) > 13; for (const s of [palms, trees, rocks, small, logs]) for (const v of s.v) v.items = v.items.filter(o => Math.hypot(o.x - T.x, o.z - T.z) > 125 || out(o)); for (let j = COLLIDERS.length; j--;) if (Math.hypot(COLLIDERS[j].x - T.x, COLLIDERS[j].z - T.z) < 125 && !out(COLLIDERS[j])) COLLIDERS.splice(j, 1);
      const n = 108; for (let i = 0; i < n; i++) { const a = i / n * 6.2832; if (Math.abs(wrapA(a - GATEYAW)) < .15) continue; COLLIDERS.push({ x: c[0] + Math.sin(a) * WALLR, z: c[1] + Math.cos(a) * WALLR, r: .75 }); } COLLIDERS.push({ x: c[0], z: c[1], r: .75 }, { x: c[0] + WALLWORK.forge[0], z: c[1] + WALLWORK.forge[1], r: 1.7 }); for (const h of wallHouses(T)) for (const q of h.small ? [-.9, .9] : [-1.9, 0, 1.9]) COLLIDERS.push({ x: h.x + Math.sin(h.yaw) * q, z: h.z + Math.cos(h.yaw) * q, r: 2.15 });
      /* round the lair the ground is burnt, and great black stones stand on the far side */
      for (let i = 0; i < 9; i++) { const a = .55 + i * .36 + (r() - .5) * .16, d = 16.5 + r() * 2.5, s = 1.5 + r() * 1.7; rock(l[0] + Math.sin(a) * d, l[1] + Math.cos(a) * d, s, [.34, .30, .31], .25, 1.5); }
    }
    if (k === 'face') { const c = [T.x + KEEPAT[0], T.z + KEEPAT[1]], far = (o, d) => Math.hypot(o.x - c[0], o.z - c[1]) > d; for (const [s, d] of [[palms, 20], [trees, 21], [rocks, 19], [small, 17.5], [logs, 19]]) for (const v of s.v) v.items = v.items.filter(o => far(o, d) && Math.hypot(o.x - T.x, o.z - T.z) > (s === small ? 4 : 5)); for (let j = COLLIDERS.length; j--;) if (!far(COLLIDERS[j], 21) || Math.hypot(COLLIDERS[j].x - T.x, COLLIDERS[j].z - T.z) < 5) COLLIDERS.splice(j, 1); COLLIDERS.push({ x: T.x, z: T.z, r: 1.8 }, { x: c[0], z: c[1], r: .75 }); for (const k of ['rack', 'wood', 'carve']) COLLIDERS.push({ x: c[0] + KEEPWORK[k][0], z: c[1] + KEEPWORK[k][1], r: KEEPWORK[k][2] }); for (const h of keeperHouses(T)) for (const q of h.small ? [-.9, .9] : [-1.9, 0, 1.9]) COLLIDERS.push({ x: h.x + Math.sin(h.yaw) * q, z: h.z + Math.cos(h.yaw) * q, r: 2.15 }); }
    if (k === 'face') for (let i = 0; i < 7; i++) { const [x, z] = facePlace(T, i); for (let j = COLLIDERS.length; j--;) if (COLLIDERS[j].r < 3 && Math.hypot(COLLIDERS[j].x - x, COLLIDERS[j].z - z) < 3.5) { const c = COLLIDERS[j]; for (const s of [palms, trees, rocks]) for (const v of s.v) v.items = v.items.filter(o => Math.hypot(o.x - c.x, o.z - c.z) > .05); COLLIDERS.splice(j, 1); } COLLIDERS.push({ x, z, r: 1.7 }); }
  }
}
const facePlace = (T, i) => { const a = i / 7 * 6.2832 + .35, R = 13.5 + (i % 3) * .8; return [T.x + Math.cos(a) * R, T.z + Math.sin(a) * R, a, 1.55 + .45 * ((i * 5) % 7) / 6]; };
/* a great head with closed eyes, worn by the rain */
function faceGeo(w = 80, h = 72) {
  const g = new THREE.SphereGeometry(1, w, h), p = g.attributes.position, n = p.count, ao = new Float32Array(n), G = (v, m, w) => Math.exp(-(((v - m) / w) ** 2));
  for (let i = 0; i < n; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ax = Math.abs(x), f = sstep(.05, .45, z); let e = 0, cut = 0;
    e += f * .13 * G(y, .36, .075) * Math.exp(-((ax / .62) ** 4)); e += f * .27 * G(ax, 0, .075 + .06 * sstep(.2, -.12, y)) * sstep(-.20, -.12, y) * lerp(1, .35, sstep(-.1, .36, y)) * sstep(.42, .30, y);
    cut += f * .17 * Math.exp(-(((ax - .30) / .19) ** 2) - (((y - .19) / .115) ** 2)); e += f * .11 * Math.exp(-(((ax - .30) / .15) ** 2) - (((y - .16) / .075) ** 2)); cut += f * .05 * G(y, .115 + .10 * (ax - .3) ** 2, .02) * G(ax, .30, .15);
    e += f * .09 * (G(y, -.40, .05) + G(y, -.53, .055)) * Math.exp(-((ax / .27) ** 4)); cut += f * .09 * G(y, -.465, .022) * Math.exp(-((ax / .26) ** 4)); e += f * .12 * G(y, -.82, .12) * G(ax, 0, .3); e += f * .06 * Math.exp(-(((ax - .52) / .2) ** 2) - (((y + .12) / .2) ** 2));
    e += .13 * G(z, -.02, .13) * sstep(.75, .95, ax) * G(y, .08, .32); e += .045 * G(y, .62, .05); // ears, and a band round the head
    const w = .035 * fbm(x * 4 + 3, y * 4 + z * 3, 3, 17), k = 1 + e - cut + w; let Y = y * k; Y = Y > .9 ? .9 + (Y - .9) * .6 : Y; p.setXYZ(i, x * k * (.80 - .10 * sstep(-.3, -.9, y)), Y * 1.62, z * k * .80); ao[i] = clamp(1 - cut * 5 - .25 * sstep(-.5, -1, y), .3, 1);
  }
  g.computeVertexNormals(); g.setAttribute('aAO', new THREE.BufferAttribute(ao, 1)); g.deleteAttribute('uv'); return g;
}
class Wonders {
  constructor(scene, flora) {
    const F = ISLES.find(q => q.id === 'face'), V = this.V = ISLES.find(q => q.id === 'fire'), B = this.B = ISLES.find(q => q.id === 'bird'), g = faceGeo(); this.faces = new THREE.Group();
    for (let i = 0; i < 7; i++) { const [x, z, a, s] = facePlace(F, i), m = new THREE.Mesh(g, flora.mats.rockM); m.position.set(x, heightAt(x, z) + s * (1.2 - .25 * (i % 3)), z); m.scale.setScalar(s); m.rotation.set(.05 * Math.sin(i * 7), Math.atan2(-Math.cos(a), -Math.sin(a)), .09 * Math.sin(i * 4 + 1), 'YXZ'); m.castShadow = m.receiveShadow = true; this.faces.add(m); } this.F = F; scene.add(this.faces);
    // the lake of fire in the crater, and the smoke above it
    const y0 = heightAt(V.x, V.z) + 5; this.lava = new THREE.Mesh(new THREE.CircleGeometry(12, 40).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { ...U }, vertexShader: 'varying vec3 vW; void main(){ vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }', fragmentShader: `varying vec3 vW; uniform sampler2D uNoise; uniform float uTime; void main(){ vec2 p=vW.xz*.045; float a=texture2D(uNoise,p+uTime*vec2(.006,.004)).r,b=texture2D(uNoise,p*2.3-uTime*vec2(.007,.005)).b; float k=smoothstep(.10,.42,b*.8+(a-.5)*.7); gl_FragColor=vec4(mix(vec3(5.5,1.5,.18),vec3(.10,.03,.02),k)*(.9+.1*sin(uTime*1.7)),1.); }` })); this.lava.position.set(V.x, y0, V.z); scene.add(this.lava);
    const n = 44, r = mulberry(5), q = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1)); q.instanceCount = n; q.setAttribute('aS', new THREE.InstancedBufferAttribute(Float32Array.from({ length: n * 4 }, (_, i) => i % 4 === 3 ? (i >> 2) / n : r()), 4));
    this.smoke = new THREE.Mesh(q, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...U, uC: { value: V3(V.x, y0 + 4, V.z) } }, vertexShader: `attribute vec4 aS; varying vec2 vU; varying float vA,vL; uniform float uTime; uniform vec3 uC; void main(){ vU=uv; float l=fract(aS.w+uTime*.016); vL=l; vec3 c=uC+vec3((aS.x-.5)*7.+l*l*46.,l*82.,(aS.y-.5)*7.+l*l*20.)+vec3(sin(l*9.+aS.x*6.),0.,cos(l*7.+aS.y*6.))*3.*l; vA=smoothstep(0.,.06,l)*pow(1.-l,1.3)*.62; float a=aS.z*6.28+uTime*.05*(aS.x-.5),ca=cos(a),sa=sin(a); vec2 k=mat2(ca,sa,-sa,ca)*(uv-.5)*(8.+36.*l); vec4 m=viewMatrix*vec4(c,1.); m.xy+=k; gl_Position=projectionMatrix*m; }`,
      fragmentShader: 'varying vec2 vU; varying float vA,vL; uniform vec3 uAmb; uniform sampler2D uNoise; uniform float uStar; void main(){ float d=length(vU-.5)*2.; float n=texture2D(uNoise,vU*.35+vL*.2).r; float a=vA*pow(max(0.,1.-d),1.2)*smoothstep(.25,.7,n+.25*(1.-d)); vec3 c=mix(vec3(.27,.25,.25),vec3(.62,.62,.64),vL)*uAmb+vec3(1.1,.28,.05)*exp(-vL*13.)*(.25+uStar); gl_FragColor=vec4(c,a); }' })); this.smoke.frustumCulled = false; this.smoke.renderOrder = 14; scene.add(this.smoke);
    // sea birds, wheeling over the cliffs: one draw for all of them
    const P = [], K = [], tri = (...v) => v.forEach(([x, y, z, k]) => { P.push(x, y, z); K.push(k); }); tri([-.10, 0, .1, 0], [.10, 0, .1, 0], [0, .05, .5, 0]); tri([-.10, 0, .1, 0], [0, 0, -.5, 0], [.10, 0, .1, 0]); for (const s of [-1, 1]) { tri([s * .08, 0, .18, 0], [s * .08, 0, -.14, 0], [s * .62, 0, .10, .5]); tri([s * .62, 0, .10, .5], [s * .08, 0, -.14, 0], [s * .62, 0, -.10, .5]); tri([s * .62, 0, .10, .5], [s * .62, 0, -.10, .5], [s * 1.25, 0, -.12, 1]); }
    const bg = new THREE.InstancedBufferGeometry(), m = 46; bg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); bg.setAttribute('aK', new THREE.Float32BufferAttribute(K, 1)); bg.setAttribute('aS', new THREE.InstancedBufferAttribute(Float32Array.from({ length: m * 4 }, () => r()), 4)); bg.instanceCount = m;
    this.birds = new THREE.Mesh(bg, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...U, uC: { value: V3(B.x, 0, B.z - 28) } }, vertexShader: `attribute float aK; attribute vec4 aS; varying float vK,vL; uniform float uTime; uniform vec3 uC; void main(){ float s=aS.x<.5?-1.:1., R=14.+aS.y*46., a=aS.z*6.283+s*uTime*(3.+3.*aS.w)/R, f=sin(uTime*(6.+2.*aS.x)+aS.w*20.)*smoothstep(-.2,.5,sin(uTime*.5+aS.z*20.)); vec3 q=position; q.y+=aK*aK*.55*f+aK*.10; vec2 d=vec2(-sin(a),cos(a))*s, o=vec2(cos(a),sin(a)); float bk=.35; q.y+=q.x*bk*s; vec3 w=uC+vec3(o.x*R,20.+aS.w*16.+2.*sin(uTime*.35+aS.y*20.),o.y*R)+vec3(d.y,0.,-d.x)*q.x*1.1+vec3(0.,1.1,0.)*q.y+vec3(d.x,0.,d.y)*q.z*1.1; vK=aK; vL=.75+.25*f; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
      fragmentShader: 'varying float vK,vL; uniform vec3 uAmb; void main(){ gl_FragColor=vec4(mix(vec3(.92,.91,.88),vec3(.20,.22,.25),smoothstep(.72,.95,vK))*vL*uAmb,1.); }' })); this.birds.frustumCulled = false; scene.add(this.birds);
  }
  update(dt, t, c) { const d = T => Math.hypot(c.x - T.x, c.z - T.z); this.faces.visible = d(this.F) < 330; this.lava.visible = d(this.V) < 400; this.birds.visible = d(this.B) < 420 && WORLDNOW.dark < .5; }
}
