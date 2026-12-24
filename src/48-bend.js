/* ===== Bending the stream: a new line through the same valley, with its banks carried along ===== */
function bendCreek(flora, nodes) {
  const old = CREEK.slice(), P = WINDING, n = P.length, r = mulberry(613), all = flora.all, seen = new Set(), items = [];
  // how sharply each stretch turns, smoothed
  const raw = P.map((p, i) => { const a = P[Math.max(0, i - 3)], b = P[Math.min(n - 1, i + 3)]; return Math.abs(wrapA(Math.atan2(b.x - p.x, b.z - p.z) - Math.atan2(p.x - a.x, p.z - a.z))); }), bends = raw.map((_, i) => { let s = 0, c = 0; for (let k = -4; k <= 4; k++) if (raw[i + k] !== undefined) { s += raw[i + k]; c++; } return sstep(.25, .75, s / c) * sstep(0, 8, i) * sstep(0, 10, n - 1 - i); });
  // everything standing near the old bed or the new one, with the height of the ground under it
  for (const s of all) for (const v of s.v) for (const it of v.items) { if (seen.has(it) || Math.abs(it.x) > 60 || it.z < -75 || it.z > 50) continue; const o = nearestOn(old, it.x, it.z), w = nearestOn(P, it.x, it.z); if (o.d < 20 || w.d < 20) { seen.add(it); items.push({ s, v, it, o, w, y: heightAt(it.x, it.z) }); } } for (const q of nodes.list) if (q.bare && nearestOn(old, q.x, q.z).d < 20 | nearestOn(P, q.x, q.z).d < 20) items.push({ s: null, it: q.bare, bare: q, y: heightAt(q.x, q.z) });
  // carve
  const only = new Uint8Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = i * CELL - HALF, z = j * CELL - HALF; if (Math.abs(x) < 60 && z > -76 && z < 52 && (nearestOn(old, x, z).d < 20 || nearestOn(P, x, z).d < 20)) only[j * N + i] = 1; }
  CREEK.splice(0, CREEK.length, ...P); BENDS = bends; buildHeights(only); buildNav();
  // a spot on the new bank that matches one on the old bank
  const across = (o, x, z) => { const i = Math.min(old.length - 2, Math.floor(o.t * (old.length - 1))), a = old[i], b = old[i + 1]; return Math.sign((b.x - a.x) * (z - a.z) - (b.z - a.z) * (x - a.x)) || 1; };
  const bank = (t, side, d) => { const f = clamp(t, 0, 1) * (n - 1), i = Math.min(n - 2, f | 0), a = P[i], b = P[i + 1], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return [lerp(a.x, b.x, f - i) - (b.z - a.z) / l * side * d, lerp(a.z, b.z, f - i) + (b.x - a.x) / l * side * d]; };
  const move = (it, x, z, y0) => { const y = it.y + heightAt(x, z) - y0; it.x = it.m[12] = x; it.z = it.m[14] = z; it.y = y; it.m[13] = y; }, solid = (x, z) => COLLIDERS.findIndex(c => c.x === x && c.z === z), clear = (x, z, d) => COLLIDERS.every(c => Math.hypot(c.x - x, c.z - z) > c.r + d);
  const own = new Map(nodes.list.map(q => [q.it, q])), gone = new Set();
  for (const e of items) {
    if (e.bare) continue; const { s, it, o, w } = e, x0 = it.x, z0 = it.z, q = own.get(it), g = s === flora.palms || s === flora.leafy, k = solid(x0, z0), c = k >= 0 ? COLLIDERS[k] : null, still = o.t < .06 || o.t > .97;
    if (q) { // things to gather keep their number and their order: the saved game counts on it
      const fine = (x, z) => waterDepth(x, z) < -.1 && walkable(x, z) && clear(x, z, .5) && nodes.list.every(v => v === q || Math.hypot(v.x - x, v.z - z) > 1.5); let to = null;
      if (o.d < 10.5 && !still) { const sd = across(o, x0, z0); for (let i = 0; i < 40 && !to; i++) { const p = bank(o.t + (i ? (r() - .5) * .02 * i : 0), i % 3 === 2 ? -sd : sd, Math.max(o.d, 2.6 + BENDS[Math.round(o.t * (n - 1))] * .9) + (i > 8 ? r() * 2.5 : 0)); if (fine(...p) && nearestOn(P, ...p).d < o.d + 3.5) to = p; } }
      if (!to && !fine(x0, z0)) for (let i = 0; i < 300 && !to; i++) { const a = r() * 6.28, d = 1 + i * .06, p = [x0 + Math.cos(a) * d, z0 + Math.sin(a) * d]; if (fine(...p)) to = p; }
      const [x, z] = to || [x0, z0]; move(it, x, z, e.y); q.x = x; q.z = z; q.y = heightAt(x, z); if (q.bare) { q.bare.x = x; q.bare.y = it.y; q.bare.z = z; } continue;
    }
    if (g) { if (w.d < 4.6 + BENDS[Math.round(w.t * (n - 1))]) { gone.add(it); if (c) COLLIDERS.splice(k, 1); } else move(it, x0, z0, e.y); continue; }
    const near = s === flora.stones ? 4.4 : 7.5; if (o.d < near && !still && !(c && c.r > 1.1)) { const p = bank(o.t, across(o, x0, z0), o.d + (r() - .2) * .8), d = nearestOn(P, ...p).d, ok = s === flora.stones ? d > 1.6 : waterDepth(...p) < .1; if (ok && (s !== flora.small || clear(...p, .3))) { move(it, ...p, e.y); if (c) { c.x = p[0]; c.z = p[1]; } } else { gone.add(it); if (c) COLLIDERS.splice(k, 1); } continue; }
    if (w.d < 2.4 + (c?.r || 0) && !still || s === flora.small && waterDepth(x0, z0) > .1) { gone.add(it); if (c) COLLIDERS.splice(k, 1); } else move(it, x0, z0, e.y);
  }
  for (const s of all) for (const v of s.v) v.items = v.items.filter(it => !gone.has(it));
  // the old bed grows over
  for (let i = 6, a = 0, b = 0; i < old.length - 5; i++) { const p = old[i]; if (nearestOn(P, p.x, p.z).d < 7) continue; for (let j = 0; j < 2; j++) { const x = p.x + (r() - .5) * 6, z = p.z + (r() - .5) * 6; if (nearestOn(P, x, z).d > 5 && b < 60 && r() < .5 && clear(x, z, .5) && nodes.list.every(v => Math.hypot(v.x - x, v.z - z) > 1)) { flora.small.put([0, 1, 2, 3, 5][r() * 5 | 0], x, heightAt(x, z) - .05, z, .7 + r() * .7, r() * 6.28, [.9 + r() * .2, 1, .9 + r() * .1]); b++; } } if (i % 9 === 0 && a < 10 && clear(p.x, p.z, 2) && slopeAt(p.x, p.z) < .6) { flora.leafy.put(r() * 4 | 0, p.x, heightAt(p.x, p.z) - .1, p.z, .8 + r() * .4, r() * 6.28, [1, 1, .95], .05); COLLIDERS.push({ x: p.x, z: p.z, r: .42 }); a++; } }
  // stones on the outside of each turn, where the water throws them up
  for (const q of nodes.list) if (q.it.x !== q.x) throw Error('a thing to gather lost its place');
}
/* a building from an older game that the stream now runs through moves to the nearest dry, level place */
function higher(x, z, r, others) {
  const ok = (x, z, all) => { if (!walkable(x, z)) return false; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; if (waterDepth(X, Z) > -.08 || all && Math.abs(heightAt(X, Z) - heightAt(x, z)) > r * .3) return false; } return !all || others.every(o => Math.hypot(o.x - x, o.z - z) > r + 2.9) && COLLIDERS.every(c => Math.hypot(c.x - x, c.z - z) > r + c.r); };
  if (nearestOn(CREEK, x, z).d > r + 5 || ok(x, z)) return [x, z]; for (let d = 1; d < 30; d += .8) for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; if (ok(X, Z, true)) return [X, Z]; } return [x, z];
}
