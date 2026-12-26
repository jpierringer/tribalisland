/* ===== Standing guard: Hero or Kai watches a pen, keeps the stork off, and comes back to his post after eating or a job ===== */
class Guard {
  constructor(o) { Object.assign(this, o); this.on = new Map(); const s = this.tools.guard || {}; for (const id in s) { const u = this.who(id); if (u && this.village.sites[s[id]]) this.set(u, s[id], true); } }
  get(u) { return this.on.get(u); }
  at(pen) { return [...this.on].filter(([, g]) => g.pen === pen).map(([u]) => u); }
  store() { const s = {}; for (const [u, g] of this.on) s[this.idOf(u)] = g.pen; this.tools.guard = s; this.keep(); }
  set(u, pen, quiet) { this.on.set(u, { pen, a: Math.random() * 6.28, wait: 0, end: null, shot: 2, meal: 0 }); const T = this.TT(u); if (T) { T.rise(); T.mode = 'guard'; } if (!quiet) { u.stop(); this.store(); this.say(this.name(u) + ' will guard the piglets'); } }
  own(u, g) { const e = u.path.at(-1); return !e || !!g.end && Math.hypot(e[0] - g.end[0], e[1] - g.end[1]) < .3; } // is he walking where his duty sent him?
  relieve(u, say = true) { const g = this.on.get(u); if (!g) return; this.on.delete(u); if (this.own(u, g)) u.stop(); const T = this.TT(u); if (T?.mode === 'guard') { T.mode = 'camp'; T.tm = 0; } this.store(); if (say) this.say(this.name(u) + ' leaves his post at the pen'); }
  reset() { this.on.clear(); }
  go(u, g, x, z, run) { u.run = run; u.sneak = false; const e = u.goTo(x, z); g.end = e && [e[0], e[1]]; }
  update(dt) {
    if (dt <= 0) return; const S = this.stork;
    for (const [u, g] of this.on) {
      const T = this.TT(u), q = this.village.sites[g.pen]; if (!q || q.p < 1) { this.relieve(u, false); continue; }
      if (this.busy(u) || u.lock || u.carry || this.village.busy(u) || this.gather(u).job) { g.end = null; continue; } if (T && T.mode !== 'guard') { T.rise(); T.mode = 'guard'; }
      if (!T && !this.own(u, g)) { this.relieve(u); continue; } // the player sent him somewhere else
      g.wait -= dt; g.shot -= dt; const bird = S.root.visible && !S.gone && ['circle', 'drop', 'stalk', 'strike', 'eat'].includes(S.state) && S.raid, R = q.c.r + 1.25;
      const post = bird && !this.at(S.raid.id).length && Math.hypot(S.raid.x - q.x, S.raid.z - q.z) < 60 ? S.raid : q, near = Math.hypot(u.pos.x - post.x, u.pos.z - post.z), mine = bird && S.raid === post;
      if (mine && this.armed(u) && S.gap(u.pos) < 20 && g.shot < 0 && near < 12) { g.shot = rnd(3.5, 5.5); u.stop(); g.wait = 1.4; this.sling.shoot(u, S, Math.random() < .45, 1); continue; }
      if (mine && S.ground && S.gap(u.pos) < 26) { if (g.wait < 0) { g.wait = .4; this.go(u, g, S.pos.x, S.pos.z, true); } continue; }
      /* he goes to the fire to eat and drink when he has to, but never with the bird overhead */
      const c = this.camp.near(u.pos); if (!mine && (g.meal > 0 || ((u.fed ?? 100) < 32 && this.village.stored > 0 || (u.wet ?? 100) < 28) && Math.hypot(u.pos.x - c[0], u.pos.z - c[1]) > 11)) { if (!(g.meal > 0)) { g.meal = 40; g.wait = 0; } g.meal -= dt; if ((u.fed ?? 100) > 60 && (u.wet ?? 100) > 60) g.meal = 0; else if (g.wait < 0) { g.wait = 4; if (Math.hypot(u.pos.x - c[0], u.pos.z - c[1]) > 9) this.go(u, g, c[0] + 3, c[1] + 3, true); } continue; }
      if (near > R + 2.2) { if (g.wait < 0 && !u.path.length || mine && g.wait < -1) { g.wait = 1.5; const s = this.village.stand(post, u); this.go(u, g, ...s, near > 12 || mine); } continue; }
      if (!u.path.length) { const f = mine ? S.pos : { x: 2 * u.pos.x - post.x, z: 2 * u.pos.z - post.z }, look = Math.atan2(f.x - u.pos.x, f.z - u.pos.z) + (mine ? 0 : .7 * Math.sin(g.wait * .9)); u.yaw += wrapA(look - u.yaw) * (1 - Math.exp(-dt * 2.5)); if (g.wait < 0 && !mine) { g.wait = rnd(6, 12); const a = Math.atan2(u.pos.x - post.x, u.pos.z - post.z) + (Math.random() < .8 ? 1 : -1) * rnd(.6, 1.2), x = post.x + Math.sin(a) * R, z = post.z + Math.cos(a) * R; if (walkable(x, z) && waterDepth(x, z) < .1) this.go(u, g, x, z, false); } }
    }
  }
}

/* ===== The sling: hold to spin it, a green beam sweeps round him on the ground, and letting go sends the stone along it ===== */
const SLING = { turn: 2.1, speed: 27, near: 9, far: 24, full: 1.3 };
class Sling {
  constructor(o) {
    Object.assign(this, o); this.on = false; this.t = 0; this.a = 0; this.stones = []; this.k = 0; this.ph = 0; const s = this.scene;
    const cord = new THREE.BufferGeometry(); cord.setAttribute('position', new THREE.BufferAttribute(new Float32Array(18), 3)); this.cord = new THREE.LineSegments(cord, new THREE.LineBasicMaterial({ color: '#c99763' })); this.cord.frustumCulled = false; const P = new Geo(); P.tube([V3(-.10, .015, 0), V3(-.05, -.02, 0), V3(.05, -.02, 0), V3(.10, .015, .001)], [.012, .045, .045, .012], 7, () => RGB(.34, .19, .09)); this.pouch = new THREE.Mesh(P.build(), this.mat); this.rock = new THREE.Mesh(new THREE.IcosahedronGeometry(.052, 1), new THREE.MeshStandardMaterial({ color: '#9a948a', roughness: .9 })); for (const m of [this.cord, this.pouch, this.rock]) { m.visible = false; m.castShadow = m !== this.cord; s.add(m); }
    /* the beam: bright along the middle, fading to nothing at the edges and at the far end */
    const n = 22, g = new THREE.BufferGeometry(), I = [], A = []; this.n = n; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 9), 3)); for (let i = 0; i < n; i++) { const k = i / (n - 1), a = sstep(0, .08, k) * (1 - .55 * k) * sstep(1, .93, k); A.push(1, 1, 1, 0, 1, 1, 1, a, 1, 1, 1, 0); if (i < n - 1) for (const e of [0, 1]) { const b = i * 3 + e; I.push(b, b + 1, b + 3, b + 1, b + 4, b + 3); } } g.setAttribute('color', new THREE.Float32BufferAttribute(A, 4)); g.setIndex(I); this.arrow = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#3dff6a', vertexColors: true, transparent: true, opacity: .7, depthWrite: false, depthTest: false, side: THREE.DoubleSide, fog: false })); this.arrow.frustumCulled = false; this.arrow.visible = false; this.arrow.renderOrder = 31; s.add(this.arrow); this.ring = new GroundRing(s, '#9dffaa', .82, 1, 40);
  }
  get armed() { return this.hunt.armed === 'sling'; }
  get can() { const h = this.hero; return this.armed && !!this.camp.home && !h.led && !h.carry && !h.lock && h.poseT < 0 && h.throwT < 0 && this.ready(); }
  prey() { const H = this.hunt, S = this.stork; return [...H.beasts, S].filter(b => b.root.visible && !b.dead); }
  hold() { if (this.on || !this.can) return false; const h = this.hero; h.stop(); h.sneak = false; this.hunt.approach = false; if (this.hunt.where === 'hand') this.hunt.spear('back'); this.on = true; this.t = 0; this.a = h.yaw - .6; h.lock = true; h.pose = 'wave'; this.rts.follow = true; { /* see everything the beam can reach, from higher up; the old view comes back after the throw */ const r = this.rts, A = r.cam.aspect; this.view ??= [r.td, r.ttilt]; this.home = -1; r.td = Math.max(r.td, A < .8 ? 40 : A < 1.3 || innerHeight < 520 ? 31 : 23); r.ttilt = Math.max(r.ttilt, A < 1.3 ? .42 : .3); } document.body.classList.add('spin'); this.hunt.dirty = true; return true; }
  cancel() { if (!this.on) return; this.on = false; const h = this.hero; if (h.pose === 'wave') { h.pose = null; h.lock = false; } this.hide(); this.hunt.dirty = true; }
  hide() { document.body.classList.remove('spin'); this.home = 1.6; this.arrow.visible = false; this.ring.m.visible = false; }
  /* on a phone he stands a little up and to the left while he spins, so the thumb is not over what he aims at */
  focus(p) { if (!this.view || !document.body.classList.contains('pocket')) return p; const y = this.rts.yaw, s = Math.sin(y), c = Math.cos(y), tall = this.rts.cam.aspect < 1, d = tall ? 5 : 1.5, r = tall ? 1.8 : 3; return V3(p.x + s * d + c * r, p.y, p.z + c * d - s * r); }
  get reach() { return lerp(SLING.near, SLING.far, clamp(this.t / SLING.full, 0, 1)); }
  /* what the beam is on. The window is a little wider than the animal, and there is a sweet spot in the middle */
  mark() { let b = null; for (const p of this.prey()) { const h = this.hero.pos, d = Math.hypot(p.pos.x - h.x, p.pos.z - h.z), e = Math.abs(wrapA(Math.atan2(p.pos.x - h.x, p.pos.z - h.z) - this.a)); if (d < this.reach + 1 && e < Math.max(.17, .8 / d) && (!b || e < b.e)) b = { p, d, e }; } return b; }
  release() {
    if (!this.on) return; const h = this.hero, m = this.mark(), R = this.reach, a = this.a; if (this.t < .25) { this.cancel(); this.say('Hold it to spin the sling. Let go when the beam is on the animal.'); return; } this.on = false; this.hide(); h.yaw = a; h.pose = 'cast'; h.poseT = 0; h.poseDur = .7; h.shove.set(0, 0, 0); h.lock = true; this.hunt.dirty = true;
    if (m) this.fly(h, m.p, m.e < .06 ? 2 : 1, null, true); else this.fly(h, null, 0, V3(h.pos.x + Math.sin(a) * R, 0, h.pos.z + Math.cos(a) * R), true);
  }
  /* a guard's own throw */
  shoot(u, p, hit, n) { u.yaw = Math.atan2(p.pos.x - u.pos.x, p.pos.z - u.pos.z); u.shove.set(0, 0, 0); u.pose = 'cast'; u.poseT = 0; u.poseDur = .8; u.lock = true; if (hit) this.fly(u, p, n); else { const d = p.pos.clone().sub(u.pos); this.fly(u, null, 0, u.pos.clone().add(d.multiplyScalar(1.3)).add(V3(rnd(-3, 3), 0, rnd(-3, 3)))); } }
  fly(u, p, n, to, mine) {
    const a = u.pos.clone().add(V3(0, 1.75, 0)), end = p ? p.pos.clone() : to, dx = end.x - a.x, dz = end.z - a.z, L = Math.hypot(dx, dz) || 1; let stop = null; const high = p && p.pos.y > heightAt(p.pos.x, p.pos.z) + 2.5;
    if (!high) for (const c of COLLIDERS) { const ex = c.x - a.x, ez = c.z - a.z, al = (ex * dx + ez * dz) / L; if (al < .6 || al > L - .6) continue; if (Math.abs(ex * dz - ez * dx) / L < c.r * .8 && (!stop || al < stop)) stop = al; } // a trunk or a rock in between
    if (stop) { p = null; end.set(a.x + dx / L * stop, 0, a.z + dz / L * stop); } const g = new THREE.Mesh(this.rock.geometry, this.rock.material); g.castShadow = true; g.scale.setScalar(1.5); this.scene.add(g); this.stones.push({ g, a, b: end, p, n, t: 0, T: Math.max(.12, Math.hypot(end.x - a.x, end.z - a.z) / SLING.speed), stop: !!stop, mine }); sound.play('arrow', { g: .5, rate: 1.1, at: a });
  }
  land(s) {
    const x = s.b.x, z = s.b.z; if (s.p) { const p = s.p; if (p.dead || !p.root.visible) return; sound.play('heavy', { g: .8, rate: 1.1, at: s.b }); sound.play('pebble', { g: .4, at: s.b }); if (p === this.stork) p.stoned(s.n, s.mine); else { if (s.n > 1) this.say('Right on the head!'); this.hunt.wound(p, s.n, 'stone'); } return; }
    if (s.stop) { sound.play('stone', { g: .5, at: s.b }); if (s.mine) this.say('The stone hit something on the way'); } else { sound.play(waterDepth(x, z) > .05 ? 'splash' : 'soft', { g: .4, at: s.b }); if (s.mine) this.say('Missed. Let go just as the beam reaches it.'); }
    if (s.mine) for (const b of [this.hunt.boar, this.hunt.sow]) if (b.root.visible && !b.dead && !b.angry && Math.hypot(b.pos.x - x, b.pos.z - z) < 9) { b.aware = Math.min(.99, b.aware + .35); if (b.kind === 'lone' && b.aware > .85 && b.state !== 'flee') b.flee(this.hero.pos); }
  }
  update(dt, t) {
    if (this.view && !this.on && (this.home -= dt) < 0) { [this.rts.td, this.rts.ttilt] = this.view; this.view = null; } const h = this.hero; for (const s of this.stones) { s.t += dt; const u = Math.min(1, s.t / s.T); if (s.p) s.b.copy(s.p.pos).add(V3(0, s.p === this.stork ? .9 : .5, 0)); else s.b.y = heightAt(s.b.x, s.b.z) + (s.stop ? 1 : .05); s.g.position.lerpVectors(s.a, s.b, u); s.g.position.y += Math.sin(u * Math.PI) * s.T * .9; s.g.rotation.x += dt * 20; if (u >= 1) { s.done = true; s.g.removeFromParent(); this.land(s); } } if (this.stones.some(s => s.done)) this.stones = this.stones.filter(s => !s.done);
    if (!this.on) return; if (h.pose !== 'wave' || h.hp <= 0) { this.on = false; this.hide(); return; } this.t += dt; this.a = wrapA(this.a + SLING.turn * dt); /* the same way round as the sling over his head */ h.lock = true;
    const m = this.mark(), R = this.reach, P = this.arrow.geometry.attributes.position, s = Math.sin(this.a), c = Math.cos(this.a), at = (i, r, w) => { const x = h.pos.x + s * r + c * w, z = h.pos.z + c * r - s * w; P.setXYZ(i, x, Math.max(heightAt(x, z), waterAt(x, z) || 0, 0) + .12, z); }, n = this.n; for (let i = 0; i < n; i++) { const k = i / (n - 1), q = lerp(.7, R, k), w = lerp(.30, .85, k) * (m ? 1.15 : 1); at(i * 3, q, -w); at(i * 3 + 1, q, 0); at(i * 3 + 2, q, w); } P.needsUpdate = true; const M = this.arrow.material, hot = m && m.e < .06; this.arrow.visible = true; M.color.set(hot ? '#b4ff3c' : m ? '#7dff6a' : '#35e85f'); M.opacity = hot ? 1 : m ? .9 : .62; if (m) this.ring.set(m.p.pos.x, m.p.pos.z, 1.2, 1); else this.ring.m.visible = false;
  }
  /* the cords and pouch, once his hand has moved: whirling overhead, or hanging from it */
  late(dt) {
    const h = this.hero, show = this.armed && !h.carry && !h.work && h.throwT < 0 && !(h.poseT >= 0 && h.pose !== 'cast') && h.deck == null && !this.hidden?.(); for (const m of [this.cord, this.pouch]) m.visible = show; this.rock.visible = show && this.on; if (!show) return;
    this.k += ((this.on ? 1 : 0) - this.k) * (1 - Math.exp(-dt * 9)); this.ph += dt * lerp(4, 15, clamp(this.t / SLING.full, 0, 1)); const H = V3().setFromMatrixPosition(h.h.bones.handR.matrixWorld), k = this.k, r = .62, hang = V3(H.x, H.y - .52, H.z), spin = V3(H.x + Math.sin(this.ph) * r, H.y + .22, H.z + Math.cos(this.ph) * r), q = hang.lerp(spin, k), P = this.cord.geometry.attributes.position, sx = Math.cos(this.ph) * .06 * k + .04 * (1 - k), sz = -Math.sin(this.ph) * .06 * k;
    [[H.x, H.y, H.z], [q.x + sx, q.y, q.z + sz], [H.x, H.y, H.z], [q.x - sx, q.y, q.z - sz], [q.x, q.y, q.z], [q.x, q.y, q.z]].forEach((v, i) => P.setXYZ(i, ...v)); P.needsUpdate = true; this.pouch.position.copy(q); this.pouch.rotation.y = this.ph * k; this.rock.position.copy(q).add(V3(0, .02, 0));
  }
}
