/* ===== The tribe grows: an islander sees the smoke, is welcomed, shares the meal and stays ===== */
const ARA = { name: 'Peng' };
class Tribe {
  constructor({ scene, hero, camp, hunt, rts, model, say, banner, others = null, from = null, name = 'Peng', news = ['Someone saw your smoke', 'An islander is watching your fire from the trees.'], hello = '“I saw your smoke. I am Peng.”', thanks = '“Good food. Good fire. I will stay.”' }) {
    Object.assign(this, { name, news, hello, thanks, others, from });
    Object.assign(this, { hero, camp, hunt, rts, say, banner }); this.u = new HeroController(model, 0, 0); this.u.main = false; this.u.run = false; model.root.visible = false; this.state = 'none'; this.mode = 'camp'; this.tm = 0; this.re = 0; this.dirty = true; this.ring = new GroundRing(scene, '#ffc861', .62, .74, 40);
  }
  get here() { return this.state !== 'none' && this.state !== 'dead'; }
  /* in survival nobody comes back */
  perish() { this.state = 'dead'; this.mode = 'camp'; this.u.stop(); this.u.h.root.visible = false; this.ring.m.visible = false; this.dirty = true; }
  get joined() { return this.state === 'joined'; }
  get visiting() { return ['coming', 'waiting', 'meet', 'walk', 'eat'].includes(this.state); }
  get dist() { return Math.hypot(this.u.pos.x - this.hero.pos.x, this.u.pos.z - this.hero.pos.z); }
  put(x, z) { const u = this.u; u.pos.set(x, heightAt(x, z), z); u.h.root.position.copy(u.pos); u.stop(); u.h.root.visible = true; }
  /* the fire this one lives by */
  get hearth() { return this.joined && this.lives?.() || this.camp.home; }
  spotNear(r0, r1, from, c = this.hearth) { let best = null; for (let i = 0; i < 60; i++) { const a = Math.random() * 6.28, d = r0 + Math.random() * (r1 - r0), x = c[0] + Math.cos(a) * d, z = c[1] + Math.sin(a) * d; if (!walkable(x, z) || waterDepth(x, z) > -.05 || slopeAt(x, z) > .4) continue; const s = from ? Math.hypot(x - from.x, z - from.z) : Math.random(); if (!best || s < best[0]) best = [s, x, z]; } return best ? [best[1], best[2]] : [c[0] + 3, c[1] + 2]; }
  /* someone comes out of the trees */
  arrive() {
    const c = this.camp.home; let best = this.from ? this.comes() : null; for (let i = 0; i < 200 && !this.from; i++) { const a = Math.random() * 6.28, d = 34 + Math.random() * 14, x = c[0] + Math.cos(a) * d, z = c[1] + Math.sin(a) * d; if (!walkable(x, z) || waterDepth(x, z) > -.1 || heightAt(x, z) > 13) continue; const p = findPath(x, z, c[0] + 3, c[1] + 3); if (!p?.length || p.length > 14) continue; const e = p[p.length - 1]; if (Math.hypot(e[0] - c[0], e[1] - c[1]) > 6) continue; const s = fbm(x * .017, z * .017, 3, 70) + Math.random() * .1; if (!best || s > best[0]) best = [s, x, z]; }
    if (!best) best = [0, ...this.spotNear(14, 22)]; this.put(best[1], best[2]); this.wait = this.spotNear(8, 9.5, this.u.pos); this.u.goTo(...this.wait); this.state = 'coming'; this.tm = 0; this.dirty = true; this.banner(...this.news);
  }
  /* along the way up from the shore, close enough to be seen from the camp */
  comes() { const c = this.camp.home, s = this.from(), P = findPath(...s, c[0] + 3, c[1] + 3); if (!P) return null; let b = s; for (const a of [s, ...P]) { b = a; if (Math.hypot(a[0] - c[0], a[1] - c[1]) < 52) break; } if (Math.hypot(b[0] - c[0], b[1] - c[1]) < 20) return null; return [0, ...b]; }
  restore() { this.put(...this.spotNear(2.4, 4)); this.state = 'joined'; this.mode = 'camp'; this.tm = 1; this.dirty = true; }
  reset() { this.state = 'none'; this.u.h.root.visible = false; this.u.lock = false; this.u.pose = null; this.u.sneak = false; if (['meet', 'walk', 'eat'].includes(this.stateWas)) { this.hero.pose = null; this.hero.lock = false; } this.ring.m.visible = false; this.dirty = true; }
  get label() { return this.state === 'coming' || this.state === 'waiting' ? 'Greet visitor' : ''; }
  greet() { if (!this.label || this.hero.lock) return; const p = this.u.pos; this.hero.sneak = false; this.hero.goTo(p.x + (this.hero.pos.x - p.x) / (this.dist || 1) * 1.9, p.z + (this.hero.pos.z - p.z) / (this.dist || 1) * 1.9); this.greeting = true; this.rts.follow = true; if (this.state === 'coming') { this.u.stop(); this.state = 'waiting'; } this.dirty = true; }
  rise() { const u = this.u; if (u.pose === 'sit') { u.pose = null; u.lock = false; } }
  order(x, z) { this.rise(); this.mode = 'stay'; this.dirty = true; return this.u.goTo(x, z); }
  setFollow(v) { if (!this.joined) return; this.rise(); this.mode = v ? 'follow' : 'camp'; this.tm = 0; this.u.stop(); this.dirty = true; this.say(v ? this.name + ' is coming with you' : this.name + ' heads back to camp'); }
  face(a, b, dt) { a.yaw += wrapA(Math.atan2(b.x - a.pos.x, b.z - a.pos.z) - a.yaw) * (1 - Math.exp(-dt * 6)); }
  update(dt, t) {
    this.stateWas = this.state; if (!this.here) return; const u = this.u, h = this.hero, c = this.hearth, fire = c && { x: c[0], z: c[1] }; let ring = false; this.tm += dt;
    if (this.state === 'coming') { if (!u.path.length) { this.state = 'waiting'; this.dirty = true; } u.sneak = Math.hypot(u.pos.x - this.wait[0], u.pos.z - this.wait[1]) < 5; }
    if (this.state === 'waiting') { u.sneak = false; this.face(u, this.dist < 14 ? h.pos : fire, dt); if (this.greeting && !h.path.length) { if (this.dist < 3.2) { this.greeting = false; this.state = 'meet'; this.tm = 0; h.lock = u.lock = true; this.dirty = true; } else this.greeting = false; } }
    if (this.label) { this.ring.set(u.pos.x, u.pos.z, 1, .7 + .25 * Math.sin(t * 4)); ring = true; }
    if (this.state === 'meet') {
      this.face(u, h.pos, dt); this.face(h, u.pos, dt); h.pose = this.tm > .4 && this.tm < 2.6 ? 'wave' : null; u.pose = this.tm > 2.2 && this.tm < 4.4 ? 'wave' : null;
      this.line = this.tm < 2.6 ? '' : this.tm < 5.6 ? this.hello : ''; if (this.tm > 5.7) {
        // two seats on the hero's side of the fire, clear of the spit
        const base = this.hunt.spit.visible ? this.hunt.spit.rotation.y : Math.atan2(h.pos.x - fire.x, h.pos.z - fire.z), ok = a => { const x = fire.x + Math.sin(a) * 1.75, z = fire.z + Math.cos(a) * 1.75; return walkable(x, z) && waterDepth(x, z) < -.05 ? [x, z] : null; }; let s = null; for (let i = 0; i < 12 && !s; i++) { const b = base + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .5, p = ok(b - .5), q = ok(b + .5); if (p && q) s = [p, q]; } s ??= [this.spotNear(1.8, 2.6), this.spotNear(1.8, 2.6)];
        const near = (o, q) => Math.hypot(o.pos.x - q[0], o.pos.z - q[1]); if (near(h, s[0]) + near(u, s[1]) > near(h, s[1]) + near(u, s[0])) s.reverse(); this.seats = s; h.pose = u.pose = null; h.lock = u.lock = false; h.run = false; h.goTo(...s[0]); u.goTo(...s[1]); this.state = 'walk'; this.table(fire, s); this.tm = 0; this.line = ''; this.dirty = true; this.rts.follow = false; this.rts.tf.set(fire.x, 0, fire.z); this.rts.td = 9;
      }
    }
    if (this.state === 'walk') {
      let n = 0; [h, u].forEach((o, i) => { const q = this.seats[i], d = Math.hypot(o.pos.x - q[0], o.pos.z - q[1]); if (o.pose === 'sit') { n++; this.face(o, fire, dt); } else if (!o.path.length || this.tm > 22) { if (d < .8 || this.tm > 22) { if (d >= .8) o.pos.set(q[0], heightAt(...q), q[1]); o.stop(); o.lock = true; o.pose = 'sit'; } else o.goTo(...q); } }); if (n === 2) { this.state = 'eat'; this.tm = 0; this.dirty = true; }
    }
    if (this.state === 'eat') { this.face(h, fire, dt); this.face(u, fire, dt); this.p = Math.min(1, this.tm / 10); this.line = this.tm > 5 && this.tm < 9 ? this.thanks : ''; if (this.tm > 10.5) { h.pose = null; h.lock = false; h.hp = 100; this.line = ''; this.state = 'joined'; this.mode = 'camp'; this.tm = 0; this.dirty = true; for (const c of this.guests || []) if (c.mode === 'meal') { c.mode = 'camp'; c.tm = -3 - Math.random() * 6; } this.guests = null; this.onJoin?.(); } }
    if (this.state === 'joined') this.live(dt, fire); if (!ring) this.ring.m.visible = false;
  }
  /* the rest of the tribe comes to eat with them */
  table(fire, taken) { this.guests = this.others?.() || []; const S = [...taken]; for (const c of this.guests) { let q = null; for (let i = 0; i < 40 && !q; i++) { const a = i * .33, x = fire.x + Math.sin(a) * (1.8 + (i > 18 ? .7 : 0)), z = fire.z + Math.cos(a) * (1.8 + (i > 18 ? .7 : 0)); if (walkable(x, z) && waterDepth(x, z) < -.05 && S.every(o => Math.hypot(o[0] - x, o[1] - z) > 1.05)) q = [x, z]; } if (!q) continue; S.push(q); c.rise(); c.mode = 'meal'; c.seat = q; c.u.sneak = false; c.u.run = Math.hypot(c.u.pos.x - q[0], c.u.pos.z - q[1]) > 9; c.u.goTo(...q); } }
  /* what she does on her own */
  live(dt, fire) {
    const u = this.u, h = this.hero; this.re -= dt; if (this.mode === 'board') return; if (this.mode === 'meal') { if (u.pose === 'sit') this.face(u, fire, dt); else if (!u.path.length) { if (Math.hypot(u.pos.x - this.seat[0], u.pos.z - this.seat[1]) < 1) { u.pose = 'sit'; u.lock = true; } else if (this.re < 0) { this.re = 1; u.goTo(...this.seat); } } return; }
    if (this.mode === 'fish') { this.rise(); u.run = true; return; } if (this.mode === 'guard' || this.mode === 'fight') return; if (this.mode === 'work') { u.sneak = false; u.run = true; return; } if (this.mode === 'forage') { u.sneak = false; u.run = true; this.rise(); return; } if (this.mode === 'follow') { const d = this.dist, far = d > 7; u.sneak = h.sneak; u.run = far || h.speed > 2.6; if (d > 3 && this.re < 0) { this.re = .5; const b = h.yaw + Math.PI + (this.side || .5); const x = h.pos.x + Math.sin(b) * 2, z = h.pos.z + Math.cos(b) * 2; walkable(x, z) ? u.goTo(x, z) : u.goTo(h.pos.x, h.pos.z); } else if (d < 2.2 && u.path.length) u.stop(); return; }
    u.sneak = false; if (this.mode === 'stay' || tileAt(u.pos.x, u.pos.z) !== HOME) return; const d = Math.hypot(u.pos.x - fire.x, u.pos.z - fire.z); u.run = d > 25; if (u.pose === 'sit') { this.face(u, fire, dt); if (this.tm > 0) { this.rise(); this.tm = -4 - Math.random() * 5; } return; }
    if (u.path.length) return; if (this.arr) { this.arr = false; if (Math.hypot(u.pos.x - fire.x, u.pos.z - fire.z) < 3) { u.pose = 'sit'; u.lock = true; this.tm = -14 - Math.random() * 14; return; } this.tm = -4 - Math.random() * 6; }
    if (this.tm > 0 || d > 14) { this.arr = true; this.tm = -30; u.goTo(...(Math.random() < .45 || d > 14 ? this.spotNear(1.7, 2.4, u.pos) : this.spotNear(3, 8))); }
  }
}
