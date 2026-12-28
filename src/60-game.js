/* ===== Navigation: walkable grid, A*, collision ===== */
/* one grid over the whole sea. Only the squares with ground in them are ever filled in; the rest stays closed */
const GC = 1.5, GH = 690, NG = 920, COST = new Float32Array(NG * NG), SOLID = new Map(), CLOSED = new Uint8Array(NG * NG); // CLOSED: too steep or too deep, whatever stands there
const cellOf = (x, z) => [clamp((x + GH) / GC | 0, 0, NG - 1), clamp((z + GH) / GC | 0, 0, NG - 1)];
const waterDepth = (x, z) => { const h = heightAt(x, z), w = waterAt(x, z); return w > .5 && w - h < 3 ? w - h : -h; };
function buildNav() {
  SOLID.clear();
  for (const T of TILES) { if (T !== HOME && T.nav) continue; T.nav = true; const [i0, j0] = cellOf(T.x - T.half + .1, T.z - T.half + .1), w = Math.round(2 * T.half / GC); for (let j = j0; j < j0 + w; j++) for (let i = i0; i < i0 + w; i++) {
    const x = (i + .5) * GC - GH, z = (j + .5) * GC - GH, d = waterDepth(x, z), s = slopeAt(x, z); let c = 1 + s * 1.5 + Math.max(0, d) * 3;
    if (d > .95 || s > 1.05 || (z > FALL.lipZ - 5 && z < FALL.lipZ + 6 && Math.abs(x - FALL.x) < 4)) c = 0; COST[j * NG + i] = c; CLOSED[j * NG + i] = c ? 0 : 1;
  } }
  for (const c of COLLIDERS) {
    const [a, b] = cellOf(c.x, c.z), R = Math.ceil((c.r + .4) / GC); if (c.r > .6) for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const u = a + i, v = b + j; if (u < 0 || v < 0 || u >= NG || v >= NG) continue; if (Math.hypot((u + .5) * GC - GH - c.x, (v + .5) * GC - GH - c.z) < c.r + .45) COST[v * NG + u] = 0; }
    const key = (c.x + HALF >> 2) + ',' + (c.z + HALF >> 2); if (!SOLID.has(key)) SOLID.set(key, []); SOLID.get(key).push(c);
  }
}
const walkable = (x, z) => { const [i, j] = cellOf(x, z); return COST[j * NG + i] > 0; };
function clearLine(ax, az, bx, bz) { const L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / .6), base = 2.2; for (let i = 0; i <= n; i++) { const t = i / n, [u, v] = cellOf(lerp(ax, bx, t), lerp(az, bz, t)), c = COST[v * NG + u]; if (!c || c > base) return false; } return true; }
const nG = new Float32Array(NG * NG), nF = new Int32Array(NG * NG), nS = new Uint32Array(NG * NG); let nStamp = 0;
function findPath(sx, sz, tx, tz) {
  if (tileAt(sx, sz) !== tileAt(tx, tz)) return null; // there is sea in between
  let [ti, tj] = cellOf(tx, tz), [si, sj] = cellOf(sx, sz), moved = false;
  if (!COST[sj * NG + si]) { let b = 1e9, bi = -1, bj = -1; for (let R = 1; R < 6 && bi < 0; R++) for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const u = si + i, v = sj + j; if (u < 0 || v < 0 || u >= NG || v >= NG || !COST[v * NG + u]) continue; const d = Math.hypot((u + .5) * GC - GH - sx, (v + .5) * GC - GH - sz) + Math.hypot((u + .5) * GC - GH - tx, (v + .5) * GC - GH - tz) * .4; if (d < b) { b = d; bi = u; bj = v; } } if (bi >= 0) { si = bi; sj = bj; } } // close against a wall: the way begins at the nearest open square
  if (!COST[tj * NG + ti]) { let b = 1e9, bi = -1, bj = -1; for (let R = 1; R < 26 && bi < 0; R++) for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const u = ti + i, v = tj + j; if (u < 0 || v < 0 || u >= NG || v >= NG || !COST[v * NG + u]) continue; const d = i * i + j * j; if (d < b) { b = d; bi = u; bj = v; } } if (bi < 0) return null; ti = bi; tj = bj; moved = true; }
  nStamp += 2; const heap = [], hk = [], push = (k, f) => { let i = heap.length; heap.push(k); hk.push(f); while (i) { const p = i - 1 >> 1; if (hk[p] <= f) break; heap[i] = heap[p]; hk[i] = hk[p]; i = p; } heap[i] = k; hk[i] = f; }, pop = () => { const t = heap[0], k = heap.pop(), f = hk.pop(), n = heap.length; if (n) { let i = 0; for (; ;) { let c = i * 2 + 1; if (c >= n) break; if (c + 1 < n && hk[c + 1] < hk[c]) c++; if (hk[c] >= f) break; heap[i] = heap[c]; hk[i] = hk[c]; i = c; } heap[i] = k; hk[i] = f; } return t; };
  const s = sj * NG + si, g = tj * NG + ti, hh = k => Math.hypot(k % NG - ti, (k / NG | 0) - tj); nG[s] = 0; nF[s] = -1; nS[s] = nStamp; push(s, hh(s)); let best = s, bh = hh(s), found = false;
  while (heap.length) {
    const k = pop(); if (nS[k] === nStamp + 1) continue; nS[k] = nStamp + 1; if (k === g) { found = true; best = k; break; } const h = hh(k); if (h < bh) { bh = h; best = k; } const x = k % NG, y = k / NG | 0;
    for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { if (!a && !b) continue; const u = x + a, v = y + b; if (u < 0 || v < 0 || u >= NG || v >= NG) continue; const q = v * NG + u; if (!COST[q] || nS[q] === nStamp + 1) continue; if (a && b && (!COST[y * NG + u] || !COST[v * NG + x])) continue; const c = nG[k] + (a && b ? 1.414 : 1) * (COST[q] + COST[k]) * .5; if (nS[q] !== nStamp || c < nG[q]) { nG[q] = c; nS[q] = nStamp; nF[q] = k; push(q, c + hh(q)); } }
  }
  const P = []; for (let k = best; k !== -1; k = nF[k]) P.push([(k % NG + .5) * GC - GH, ((k / NG | 0) + .5) * GC - GH]); P.reverse(); if (found && !moved) P.push([tx, tz]);
  const O = []; let cx = sx, cz = sz, i = 0; while (i < P.length) { let j = Math.min(P.length - 1, i + 40); while (j > i && !clearLine(cx, cz, P[j][0], P[j][1])) j--; O.push(P[j]);[cx, cz] = P[j]; i = j + 1; } return O;
}

/* ===== Finding a way on foot: for the dogs, the boars, the hens and whatever else runs about ===== */
/* The squares of the grid are coarse, and those round a fire or a hut are closed although there is room to pass. So animals go by the real outlines: everything solid is round */
const solidsAt = (x, z, f) => { const a = x + HALF >> 2, b = z + HALF >> 2; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) for (const c of SOLID.get((a + i) + ',' + (b + j)) || []) f(c); };
const closed = (x, z) => { const [i, j] = cellOf(x, z); return CLOSED[j * NG + i] > 0; };
const roomFor = (x, z, w = .3) => { if (closed(x, z)) return false; let ok = true; solidsAt(x, z, c => { if (Math.hypot(c.x - x, c.z - z) < c.r + w) ok = false; }); return ok; };
/* can it be walked in one straight line? */
function openLine(ax, az, bx, bz, w = .3) {
  const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / .7)); for (let i = 1; i <= n; i++) { const x = lerp(ax, bx, i / n), z = lerp(az, bz, i / n); if (closed(x, z) || waterDepth(x, z) > .3) return false; } let ok = true; const m = Math.ceil(L / 3) || 1;
  for (let i = 0; i <= m && ok; i++) solidsAt(lerp(ax, bx, i / m), lerp(az, bz, i / m), c => { const k = clamp(((c.x - ax) * (bx - ax) + (c.z - az) * (bz - az)) / (L * L || 1), 0, 1), x = lerp(ax, bx, k), z = lerp(az, bz, k); if (Math.hypot(c.x - x, c.z - z) < c.r + w && Math.hypot(c.x - ax, c.z - az) > c.r + w - .1) ok = false; }); return ok;
}
/* the way there, with the last steps up to the very spot when there is room for it */
function wayTo(p, x, z, w = .3) { if (Math.hypot(x - p.x, z - p.z) < 14 && openLine(p.x, p.z, x, z, w)) return [[x, z]]; const P = findPath(p.x, p.z, x, z); if (!P) return []; const e = P.at(-1) || [p.x, p.z], l = Math.hypot(e[0] - x, e[1] - z); if (l > .05 && l < 4 && roomFor(x, z, w) && openLine(e[0], e[1], x, z, w)) P.push([x, z]); return P; }
/* asked again and again for nearly the same place, it stays on the way it has chosen; two ways of the same length would have it turn back and forth */
function wayOn(o, x, z, w) { const P = o.path, e = P.at(-1), l = e ? Math.hypot(e[0] - x, e[1] - z) : 9; if (P.length > 1 && l < 1.5 && !(o.nav?.t > 1) && !(Math.hypot(x - o.pos.x, z - o.pos.z) < 14 && openLine(o.pos.x, o.pos.z, x, z, w))) { const b = P.at(-2); if (l < .05) return P; if (openLine(b[0], b[1], x, z, w)) { P[P.length - 1] = [x, z]; return P; } } return wayTo(o.pos, x, z, w); }
/* the direction to take now: straight on, or past whatever is in the way, always round the same side of it */
function steer(o, tx, tz, w) {
  const p = o.pos, dx = tx - p.x, dz = tz - p.z, L = Math.hypot(dx, dz) || 1, dir = Math.atan2(dx, dz); let hit = null, near = 1.7; solidsAt(p.x, p.z, c => { const ex = c.x - p.x, ez = c.z - p.z, q = Math.hypot(ex, ez), R = c.r + w + .05, pr = (ex * dx + ez * dz) / L, lat = Math.abs(ex * dz - ez * dx) / L; if (q < .01 || pr <= 0 || lat >= R || q - R > near || Math.hypot(tx - c.x, tz - c.z) < R || L < pr - Math.sqrt(R * R - lat * lat)) return; near = q - R; hit = [c, ex, ez, q, R]; });
  if (!hit) { if (o.round && Math.hypot(o.round.c.x - p.x, o.round.c.z - p.z) > o.round.c.r + 2.5) o.round = null; return dir; } const [c, ex, ez, q, R] = hit, a = Math.atan2(ex, ez), off = q > R ? Math.asin(R / q) : Math.PI / 2 + .25; let s = o.round?.c === c ? o.round.s : Math.sign(wrapA(dir - a)) || 1; const test = k => { const y = a + k * (off + .1), l = 1.1; return roomFor(p.x + Math.sin(y) * l, p.z + Math.cos(y) * l, w * .8); }; if (o.round?.c !== c && !test(s) && test(-s)) s = -s; o.round = { c, s }; return a + s * off;
}
/* one step: along whatever is touched, never through it */
function step(o, nx, nz, w) {
  const p = o.pos, tiny = o.free > 0; solidsAt(nx, nz, c => { if (tiny && c.r < 1) return; const ex = nx - c.x, ez = nz - c.z, q = Math.hypot(ex, ez), m = c.r + w; if (q < m && q > 1e-3) { nx = c.x + ex / q * m; nz = c.z + ez / q * m; } }); if (closed(nx, nz) && !closed(p.x, p.z)) { if (!closed(nx, p.z)) nz = p.z; else if (!closed(p.x, nz)) nx = p.x; else { nx = p.x; nz = p.z; } } const l = Math.hypot(nx - p.x, nz - p.z); p.x = nx; p.z = nz; return l;
}
/* no nearer for a while: look for the way once more, and if that is no help either, squeeze past the small things */
function unjam(o, dt, w) {
  o.free = Math.max(0, (o.free || 0) - dt); const e = o.path.at(-1); if (!e) { o.nav = null; return; } const l = Math.hypot(o.path[0][0] - o.pos.x, o.path[0][1] - o.pos.z), N = o.nav, n = o.path.length; if (!N || Math.hypot(N.e[0] - e[0], N.e[1] - e[1]) > 2 || n < N.n) { o.nav = { e: [...e], b: l, n, t: 0, k: N && Math.hypot(N.e[0] - e[0], N.e[1] - e[1]) <= 2 ? N.k : 0 }; return; } N.n = n; if (l < N.b - .1) { N.b = l; N.t = 0; return; } if ((N.t += dt) < 1.6) return; N.t = 0; N.b = 1e9; o.round = null; if (++N.k % 3 === 0) { o.path = []; o.nav = null; return; } if (N.k % 3 === 2) o.free = .8; const P = findPath(o.pos.x, o.pos.z, ...e); if (P?.length) o.path = P;
}

/* ===== Hero controller ===== */
class HeroController {
  constructor(hero, x, z) { this.h = hero; this.pos = V3(x, heightAt(x, z), z); this.yaw = .25; this.speed = 0; this.path = []; this.run = true; this.work = 0; this.sneak = false; this.carry = false; this.lock = false; this.throwT = -1; this.pose = null; this.poseT = -1; this.hp = 100; this.main = true; this.noRun = false; this.safe = 0; this.dodgeWait = 0; this.shove = V3(); this.depth = 0; this.tilt = V3(0, 1, 0); this.stuck = 0; hero.root.position.copy(this.pos); }
  goTo(x, z) { const p = findPath(this.pos.x, this.pos.z, x, z); this.path = p || []; this.stuck = 0; return this.path.length ? this.path[this.path.length - 1] : null; }
  stop() { this.path = []; }
  /* walking, but no nearer: something stands on the spot itself, or right in the way. Close by is good enough; else squeeze past, and in the end give up */
  closer(dt) {
    const q = this.path[0], N = this.goal1; if (!q) { this.goal1 = null; return; } const l = Math.hypot(q[0] - this.pos.x, q[1] - this.pos.z); if (!N || Math.hypot(N.x - q[0], N.z - q[1]) > .4) { this.goal1 = { x: q[0], z: q[1], l, t: 0, k: 0 }; return; } if (l < N.l - .06) { N.l = l; N.t = 0; return; } N.t += dt;
    if (this.path.length === 1 && l < 1 && N.t > .7) { this.path = []; this.arrived = true; this.goal1 = null; } else if (N.t > 2.4) { N.t = 0; N.l = 1e9; if (++N.k > 2) { this.path = []; this.arrived = true; this.goal1 = null; } else this.free = .8; }
  }
  /* leap to one side; nothing can hit him mid-air */
  dodge(dx, dz) { if (this.poseT >= 0 || this.dodgeWait > 0 || this.carry || this.lock && this.throwT < 0) return false; const l = Math.hypot(dx, dz) || 1; this.throwT = -1; this.stop(); this.pose = 'dodge'; this.poseT = 0; this.poseDur = .62; this.shove.set(dx / l * 5.6, 0, dz / l * 5.6); this.yaw = Math.atan2(dx, dz); this.lock = true; this.safe = .62; this.dodgeWait = 1.15; return true; }
  hurt(n, dx, dz) { if (this.safe > 0) return false; this.hp = Math.max(0, this.hp - n); const l = Math.hypot(dx, dz) || 1; this.stop(); this.throwT = -1; this.work = 0; this.sneak = false; this.pose = 'knock'; this.poseT = 0; this.poseDur = 2.0; this.shove.set(dx / l * 4.2, 0, dz / l * 4.2); this.yaw = Math.atan2(-dx, -dz); this.lock = true; this.safe = 3.4; return true; }
  update(dt, wish, runKey) {
    if (this.fallen) { /* lies where he fell */ this.path = []; this.speed = 0; this.pose = 'knock'; this.poseT = Math.min(.40, Math.max(0, this.poseT) + dt / 1.6); const r = this.h.root; this.pos.y = this.deck ?? heightAt(this.pos.x, this.pos.z); r.position.copy(this.pos); r.rotation.set(0, this.yaw, 0); this.h.animate(dt, 0, this); r.updateMatrixWorld(true); return; }
    this.safe = Math.max(0, this.safe - dt); this.dodgeWait = Math.max(0, this.dodgeWait - dt);
    if (this.poseT >= 0) { // scripted leap or fall: slide along with it
      this.poseT += dt / this.poseDur; /* knocked out: he stays down until somebody has brought him home */ if (this.hp <= 0 && this.pose === 'knock') this.poseT = Math.min(this.poseT, .42); const k = this.pose === 'dodge' ? sstep(1, .55, this.poseT) : sstep(.32, .05, this.poseT), sx = this.pos.x + this.shove.x * k * dt, sz = this.pos.z + this.shove.z * k * dt; if (walkable(sx, sz)) { this.pos.x = sx; this.pos.z = sz; }
      if (this.poseT >= 1) { this.poseT = -1; this.pose = null; this.lock = false; }
    }
    if (this.lock) { this.path = []; wish.set(0, 0); }
    let dx = 0, dz = 0, want = 0; const fast = (runKey ? !this.run : this.run) && !this.noRun && !this.led;
    if (wish.lengthSq() > .01) { this.path = []; dx = wish.x; dz = wish.y; want = 1; }
    else if (this.path.length) { let [tx, tz] = this.path[0]; dx = tx - this.pos.x; dz = tz - this.pos.z; let l = Math.hypot(dx, dz); if (l < (this.path.length > 1 ? .7 : .14)) { this.path.shift(); if (!this.path.length) this.arrived = true; } want = this.path.length > 1 ? 1 : clamp(l / .8, .35, 1); this.closer(dt); }
    let top = this.sneak ? (runKey ? 1.5 : 1.12) : this.mount ? (fast ? 9.4 : 3.6) : fast ? 4.7 : this.led ? 1.5 : 1.75; if (this.carry) top = Math.min(top, 2.1); const wd = Math.max(0, this.depth); top *= 1 - .62 * sstep(.12, .8, wd); const L = Math.hypot(dx, dz);
    if (want && L > 1e-4) {
      dx /= L; dz /= L; const ty = Math.atan2(dx, dz); let d = ((ty - this.yaw + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; const tr = (fast ? 7.5 : 6) * dt; this.lean = clamp(d, -1, 1); this.yaw += clamp(d * Math.min(1, dt * 11), -tr, tr); want *= Math.max(.25, Math.cos(clamp(d, -1.5, 1.5)));
    } else { want = 0; this.lean = 0; }
    this.speed += (top * want - this.speed) * (1 - Math.exp(-dt * (want ? 6 : 10))); if (this.speed < .02) this.speed = 0;
    let moved = 0;
    if (this.speed) {
      const fx = L > 1e-4 && want ? lerp(Math.sin(this.yaw), dx, .65) : Math.sin(this.yaw), fz = L > 1e-4 && want ? lerp(Math.cos(this.yaw), dz, .65) : Math.cos(this.yaw), fl = Math.hypot(fx, fz) || 1; let nx = this.pos.x + fx / fl * this.speed * dt, nz = this.pos.z + fz / fl * this.speed * dt;
      this.free = Math.max(0, (this.free || 0) - dt); const a = nx + HALF >> 2, b = nz + HALF >> 2; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) for (const c of SOLID.get((a + i) + ',' + (b + j)) || []) { const ex = nx - c.x, ez = nz - c.z, q = Math.hypot(ex, ez), m = c.r + .28; if (!this.free && q < m && q > 1e-3) { nx = c.x + ex / q * m; nz = c.z + ez / q * m; const s = Math.sign(ex * dz - ez * dx) || 1; nx += ez / q * s * -.012; nz += -ex / q * s * -.012; } }
      const ok = (x, z) => this.free > 0 || walkable(x, z) || !walkable(this.pos.x, this.pos.z); if (!ok(nx, nz)) { if (ok(nx, this.pos.z)) nz = this.pos.z; else if (ok(this.pos.x, nz)) nx = this.pos.x; else { nx = this.pos.x; nz = this.pos.z; } }
      moved = Math.hypot(nx - this.pos.x, nz - this.pos.z); this.pos.x = nx; this.pos.z = nz;
      // wedged between a trunk and a blocked cell: let him squeeze through
      this.jam = this.path.length && moved < this.speed * dt * .3 ? (this.jam || 0) + dt : 0; if (this.jam > .45) { this.jam = 0; this.free = .7; }
      if (this.path.length && moved < this.speed * dt * .25) { this.stuck += dt; if (this.stuck > .7) { const e = this.path[this.path.length - 1]; if (this.retry) { this.path = []; this.retry = false; this.arrived = true; } else { this.goTo(e[0], e[1]); this.retry = true; } } } else { this.stuck = 0; if (moved > .02) this.retry = false; }
    }
    const gy = heightAt(this.pos.x, this.pos.z); if (this.deck != null) this.pos.y = this.deck; else this.pos.y += (gy - this.pos.y) * (1 - Math.exp(-dt * 16)); this.depth = this.deck != null ? 0 : waterDepth(this.pos.x, this.pos.z);
    const r = this.h.root; r.position.copy(this.pos); if (this.thrust) { r.position.x += this.thrust.x; r.position.z += this.thrust.z; } if (this.lift) r.position.y += this.lift + .05 * Math.sin((this.jog = (this.jog || 0) + dt * this.speed * 1.6)) * Math.min(1, this.speed / 5); r.rotation.set(0, this.yaw, 0); this.h.animate(dt, this.mount ? 0 : dt > 0 ? Math.min(this.speed, moved / dt * 1.02 + .01) : 0, this);
    this.roll = lerp(this.roll || 0, -(this.lean || 0) * this.speed * .035, 1 - Math.exp(-dt * 6)); r.rotateZ(this.roll);
    r.updateMatrixWorld(true); if (this.main) U.uHero.value.set(this.pos.x, this.pos.y, this.pos.z, Math.max(0, this.depth));
  }
}

/* ===== RTS camera ===== */
const HIGH = .32; // the usual view looks down from high up, about fifty degrees, so trees and rocks hide little
class RTSCamera {
  constructor(cam) { this.cam = cam; this.f = V3(); this.tf = V3(); this.yaw = 0; this.tyaw = 0; this.d = 120; this.td = 17; this.home = HIGH; this.tilt = this.ttilt = HIGH; this.follow = true; this.min = 3; this.max = 120; }
  pitch(d) { return lerp(.30, 1.0, Math.pow(sstep(2, 85, d), .55)); }
  pan(dx, dz) { const c = Math.cos(this.yaw), s = Math.sin(this.yaw); this.tf.x += c * dx + s * dz; this.tf.z += -s * dx + c * dz; const B = this.base || { x: 0, z: 0, m: 215 }, X = this.tf.x - B.x, Z = this.tf.z - B.z, l = Math.hypot(X, Z), m = B.m; if (l > m) { this.tf.x = B.x + X * m / l; this.tf.z = B.z + Z * m / l; } this.follow = false; }
  zoom(k) { this.td = clamp(this.td * Math.exp(k), this.min, this.max); }
  /* puts a camera where it would stand with these settings, never inside a hill */
  aim(c, f, yaw, tilt, d) { const p = clamp(this.pitch(d) + tilt, .1, 1.45); c.position.set(f.x + Math.sin(yaw) * Math.cos(p) * d, f.y + Math.sin(p) * d, f.z + Math.cos(yaw) * Math.cos(p) * d); const g = Math.max(heightAt(c.position.x, c.position.z), 0) + .7; if (c.position.y < g) c.position.y = g; c.lookAt(f); }
  update(dt, target) {
    if (this.follow) this.tf.set(target.x, target.y, target.z); const k = 1 - Math.exp(-dt * (this.follow ? 9 : 11)), kz = 1 - Math.exp(-dt * (this.intro ? 1.5 : 7)); if (this.intro && Math.abs(this.d - this.td) < .8) this.intro = false;
    this.f.x += (this.tf.x - this.f.x) * k; this.f.z += (this.tf.z - this.f.z) * k; this.d += (this.td - this.d) * kz; this.yaw += (this.tyaw - this.yaw) * (1 - Math.exp(-dt * 10)); this.tilt += (this.ttilt - this.tilt) * (1 - Math.exp(-dt * 10));
    const near = sstep(14, 4, this.d), gy = this.gy != null ? this.gy : this.follow ? target.y : Math.max(heightAt(this.f.x, this.f.z), 0); this.f.y += (gy + lerp(.9, 1.15, near) - this.f.y) * (1 - Math.exp(-dt * 7));
    const c = this.cam; this.aim(c, this.f, this.yaw, this.tilt, this.d); c.near = clamp(this.d * .04, .12, 2); c.far = 2600; c.updateProjectionMatrix(); c.updateMatrixWorld(true);
  }
}
/* where a screen ray meets the island */
function pickGround(cam, nx, ny) {
  const o = cam.position, d = V3(nx, ny, .5).unproject(cam).sub(o).normalize(); let t = 0, s = .5; const g = (x, z) => Math.max(heightAt(x, z), 0, waterAt(x, z) || 0);
  for (let i = 0; i < 900 && t < 700; i++) { const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t, e = y - g(x, z); if (e < 0) { let a = t - s, b = t; for (let k = 0; k < 14; k++) { const m = (a + b) / 2; if (o.y + d.y * m < g(o.x + d.x * m, o.z + d.z * m)) b = m; else a = m; } return V3(o.x + d.x * b, 0, o.z + d.z * b); } s = clamp(e * .4, .15, 6); t += s; } return null;
}

/* rings that hug the terrain: selection halo and move marker */
class GroundRing {
  constructor(scene, color, r0, r1, seg = 48) { this.r0 = r0; this.r1 = r1; this.seg = seg; const g = new THREE.BufferGeometry(), I = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((seg + 1) * 9), 3)); const e = []; for (let i = 0; i <= seg; i++) e.push(0, 1, 0); g.setAttribute('aE', new THREE.Float32BufferAttribute(e, 1)); for (let i = 0; i < seg; i++) for (let k = 0; k < 2; k++) { const a = i * 3 + k; I.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); } g.setIndex(I); this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { c: { value: new THREE.Color(color) }, a: { value: 1 } }, vertexShader: 'attribute float aE; varying float e; void main(){ e=aE; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying float e; uniform vec3 c; uniform float a; void main(){ gl_FragColor=vec4(c*1.3,a*smoothstep(0.,.6,e)); }' })); this.m.frustumCulled = false; this.m.renderOrder = 20; scene.add(this.m); }
  set(x, z, s, a) { const p = this.m.geometry.attributes.position, w = (this.r0 + this.r1) / 2; for (let i = 0; i <= this.seg; i++) { const t = i / this.seg * 6.28318, c = Math.cos(t), q = Math.sin(t); [this.r0, w, this.r1].forEach((r, k) => { const X = x + c * r * s, Z = z + q * r * s; p.setXYZ(i * 3 + k, X, Math.max(heightAt(X, Z), waterAt(X, Z) || 0, .02) + .05, Z); }); } p.needsUpdate = true; this.m.material.uniforms.a.value = a; this.m.visible = a > .01; }
}
function makeGulls(scene) {
  const mat = new THREE.MeshStandardMaterial({ color: '#f4f1ea', roughness: .8, side: THREE.DoubleSide }), dark = new THREE.MeshStandardMaterial({ color: '#5b646c', side: THREE.DoubleSide }), body = new THREE.SphereGeometry(.13, 10, 8).scale(1, .9, 2.6), wing = (s, tip) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(tip ? [0, 0, -.13, 0, 0, .12, s * .55, 0, -.2] : [0, 0, -.17, 0, 0, .17, s * .55, .03, -.13, s * .55, .03, .12], 3)); g.setIndex(tip ? [0, 1, 2] : [0, 1, 2, 1, 3, 2]); g.computeVertexNormals(); return g; };
  const r = mulberry(4), B = []; for (let i = 0; i < 11; i++) { const g = new THREE.Group(); g.add(new THREE.Mesh(body, mat)); const W = [-1, 1].map(s => { const a = new THREE.Mesh(wing(s), mat), t = new THREE.Mesh(wing(s, 1), dark); t.position.set(s * .55, .03, 0); a.add(t); a.position.set(s * .08, .05, .05); g.add(a); return [a, t, s]; }); g.scale.setScalar(1.25); g.traverse(o => o.castShadow = true); scene.add(g); const a = r() * 6.28; B.push({ g, W, cx: Math.cos(a) * 130, cz: Math.sin(a) * 130, R: 22 + r() * 40, h: 13 + r() * 14, w: (.12 + r() * .08) * (r() < .5 ? -1 : 1), p: r() * 6.28 }); }
  return t => B.forEach(b => { if (!(b.g.visible = WORLDNOW.dark < .4)) return; const a = b.p + t * b.w, s = Math.sign(b.w), fl = Math.sin(t * 7 + b.p * 5) * sstep(-.1, .5, Math.sin(t * .6 + b.p * 3)); b.g.position.set(b.cx + Math.cos(a) * b.R, b.h + 2 * Math.sin(t * .4 + b.p), b.cz + Math.sin(a) * b.R); b.g.rotation.set(0, -a + (s > 0 ? 0 : Math.PI), -.3 * s, 'YXZ'); b.W.forEach(([m, k, q]) => { m.rotation.z = q * (.12 + .55 * fl); k.rotation.z = q * (-.18 + .4 * Math.sin(t * 7 + b.p * 5 - .8) * Math.abs(fl)); }); });
}
