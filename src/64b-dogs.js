/* ===== Skills grow with use. Taming: food, patience, and standing a little closer each time. Trapping: reading tracks, and snares ===== */
const SKILL = { trap: ['Trapper', ['Beginner', 'Trapper', 'Good trapper', 'Master trapper'], [3, 8, 18]], tame: ['Tamer', ['Beginner', 'Tamer', 'Good tamer', 'Master tamer'], [6, 14, 26]] };
class Skills {
  constructor(o) { Object.assign(this, o); }
  get s() { return this.tools.skill ??= { trap: 0, tame: 0 }; }
  level(k) { return SKILL[k][2].filter(n => this.s[k] >= n).length; }
  add(k, n = 1) { const a = this.level(k); this.s[k] += n; const b = this.level(k); if (b > a) this.banner(SKILL[k][1][b], k === 'trap' ? ['', 'Hero ties a better knot now. Fewer snares spring empty.', 'He sees where they passed from farther away, and his snares last.', 'Hardly a bird gets away from him now.'][b] : ['', 'He moves the way animals like it. They let him come a little closer.', 'Wild animals trust him sooner.', 'He hardly needs words any more.'][b]); this.keep(); this.dirty(); }
  text(k) { const l = this.level(k), N = SKILL[k][2]; return `${SKILL[k][1][l]}` + (l < 3 ? ` (${this.s[k]}/${N[l]})` : ''); }
}

/* how near they let you come before each meal: after the last they eat from the hand */
const COMFORT = [13, 9.5, 6.5, 4], HAND = COMFORT.length, DOGFOOD = ['bone', 'fish', 'meat', 'midfish', 'hen', 'smokefish', 'smoked', 'bigfish', 'grouper', 'tuna'], DOGNAMES = ['Kuri', 'Moko', 'Pua', 'Ilo'];
class Dog extends DogBody {
  constructor(o, i, x, z) { super(o.scene, i, x, z); this.o = o; this.i = i; this.girl = i % 2 === 1; this.trust = 0; this.name = ''; this.mode = 'wild'; this.fed = 70; this.full = 0; this.act = 'idle'; this.wait = Math.random() * 6; this.cool = 0; this.spook = 0; this.s = .42; this.u = this; this.h = { bones: { head: this.b.head } }; }
  get pet() { return this.mode !== 'wild'; }
  get comfort() { return (COMFORT[this.trust] ?? 1.7) * (1 - .1 * this.o.skills.level('tame')); }
  woof() { if (this.d(this.o.hero.pos) < 45) this.o.sound(this.i, this.pos); }
}
class Dogs {
  constructor(o) { Object.assign(this, o); this.list = []; this.ring = new GroundRing(o.scene, '#ffe3a0', .965, 1, 64); this.ring2 = new GroundRing(o.scene, '#ff7a4d', .965, 1, 64); this.lure = null; this.offer = null; this.open = null; this.den = this.place(); this.barked = 0; }
  /* their den lies off the beaten track, a good walk from the falls */
  place() { let b = null; for (let i = 0; i < 400; i++) { const a = i * 2.39996, d = 20 + (i % 47) * 2.4, x = Math.cos(a) * d, z = Math.sin(a) * d; if (!dryLand(x, z) || !dryLand(x + 5, z) || !dryLand(x, z + 5) || !dryLand(x - 5, z)) continue; const f = Math.hypot(x - CAMP.x, z - CAMP.z); if (f < 58 || Math.hypot(x - POND.x, z - POND.z) < 34) continue; const s = Math.abs(f - 74) + slopeAt(x, z) * 30; if (!b || s < b[0]) b = [s, x, z]; } return b ? [b[1], b[2]] : [60, 60]; }
  get about() { return !!this.camp.home && this.ready(); }
  spawn() { const L = this.tools.dogs || []; for (let i = 0; i < COATS.length; i++) { const q = L[i], d = new Dog(this, i, ...(q?.[1] && q[1] !== 'wild' ? this.near(this.camp.home, 3, 8) : this.near(this.den, 1, 9))); if (q) { d.trust = q[0]; d.mode = q[1]; d.name = q[2]; d.fed = q[3]; } this.list.push(d); } }
  near(c, r, R) { return Walker.prototype.spot(c, r, R) || c; }
  save() { if (this.list.length) this.tools.dogs = this.list.map(d => [d.trust, d.mode, d.name, Math.round(d.fed)]); this.keep(); }
  reset() { for (const d of this.list) this.scene.remove(d.root); this.list = []; this.drop(); this.offer = null; this.open = this.fav = this.edge = null; delete this.tools.dogs; delete this.tools.dogmet; delete this.tools.skill; this.barked = 0; }
  get pets() { return this.list.filter(d => d.pet); }
  food() { const G = this.G(this.hero); for (const k of DOGFOOD) if (G.pack[k] > 0) return [k, G.pack]; for (const k of DOGFOOD) if (this.stock[k] > (k === 'bigfish' || k === 'fish' ? 1 : 0)) return [k, this.stock]; return null; }
  pay([k, S]) { if (!--S[k]) delete S[k]; this.keep(); }
  drop() { if (this.lure) { this.scene.remove(this.lure.m); this.lure = null; } }
  bit(k) { const G = new Geo(), c = new THREE.Color(KIND[k].col); for (let i = 0; i < 3; i++) G.add(new THREE.IcosahedronGeometry(1, 2), new THREE.Matrix4().compose(V3((i - 1) * .055, .035 + (i % 2) * .012, (i % 2) * .03), new THREE.Quaternion().setFromEuler(new THREE.Euler(i, i * 2, 0)), V3(.068, .042, .052)), c.clone().multiplyScalar(.8 + i * .15)); const m = new THREE.Mesh(G.build(), this.mat); m.castShadow = true; this.scene.add(m); return m; }
  /* ---- what Hero can do ---- */
  /* the one that is being won over: whichever was tapped, or else the boldest. The others hold back */
  get focus() { const H = this.hero; if (H.deck != null || H.carry || tileAt(H.pos.x, H.pos.z) !== HOME) return null; if (this.fav && !this.fav.pet && this.fav.d(H.pos) < 34) return this.fav; let b = null; for (const d of this.list) if (!d.pet) { const l = d.d(H.pos), v = l - d.trust * 9; if (l < 30 && (!b || v < b[0])) b = [v, d]; } return b?.[1] || null; }
  get target() { const d = !this.lure && !this.offer && !(this.hero.lock && this.hero.pose !== 'sit') && this.focus; return d && d.full <= 0 && d.spook <= 0 ? d : null; }
  label() { const d = this.target; if (!d) return ''; const f = this.food(); if (!f) return ''; return d.trust >= HAND ? d.d(this.hero.pos) < 14 ? 'Hold out food' : '' : `Toss ${{ bone: 'a bone', meat: 'some meat', smoked: 'some meat', hen: 'a hen' }[f[0]] || 'a fish'}`; }
  toss() {
    const d = this.target, f = d && this.food(); if (!f) return; const H = this.hero; H.stop(); this.pay(f); H.yaw = Math.atan2(d.pos.x - H.pos.x, d.pos.z - H.pos.z);
    if (d.trust >= HAND) { this.offer = { d, k: f[0], S: f[1], m: this.bit(f[0]), t: 0 }; H.lock = true; H.sneak = true; d.go(H.pos.x + Math.sin(H.yaw) * 1.22, H.pos.z + Math.cos(H.yaw) * 1.22); this.say(`${d.girl ? 'She' : 'He'} is coming. Hold still.`); this.dirty(); return; }
    const L = Math.min(7, d.d(H.pos) * .55); let x, z; for (let r = L; r >= 1; r -= .5) { x = H.pos.x + Math.sin(H.yaw) * r; z = H.pos.z + Math.cos(H.yaw) * r; if (walkable(x, z) && waterDepth(x, z) < 0) break; } this.lure = { d, k: f[0], m: this.bit(f[0]), x, z, x0: H.pos.x, z0: H.pos.z, y0: H.pos.y + 1.2, a: 0, t: 0 }; if (this.lure.x == null) this.drop(); if (Math.hypot(H.pos.x - x, H.pos.z - z) < d.comfort) this.say('Now step back, out of the circle, and wait'); else this.say('Now hold still'); this.dirty(); // it was thrown: watch who dares
  }
  /* ---- the meal is over ---- */
  ate(d, hand) {
    d.full = hand ? 60 : 12; d.fed = 90; d.act = 'idle'; d.wait = 3; this.skills.add('tame', hand ? 3 : 1);
    if (!hand) { d.trust = Math.min(HAND, d.trust + (this.skills.level('tame') > 1 && Math.random() < .5 ? 2 : 1)); this.tools.dogmet = 2; this.say(d.trust >= HAND ? `${d.girl ? 'She' : 'He'} is not afraid of you any more. Next time, hold out the food in your hand.` : ['', 'It ate! Next time you can stand a little closer.', `${d.girl ? 'She' : 'He'} looked at you before running off. Closer again next time.`, `${d.girl ? 'She' : 'He'} is hardly afraid now. Only a few steps more.`][d.trust] || 'It trusts you more now'); this.save(); this.dirty(); return; }
    d.mode = 'follow'; d.name = DOGNAMES[d.i]; d.trust = HAND + 1; const first = this.pets.length === 1; this.banner(first ? 'A friend with four feet' : 'Another friend', `${d.girl ? 'She' : 'He'} ate from your hand, and now ${d.girl ? 'she' : 'he'} won’t leave your side. Click ${d.girl ? 'her' : 'him'} to say what to do.`); this.save(); this.dirty(); setTimeout(() => this.naming?.(d), 1400);
  }
  rename(d, n) { n = n.trim().slice(0, 16); if (n) d.name = n; this.save(); this.dirty(); }
  people() { return this.village.members().filter(u => u.deck == null).concat(this.settlers.home.filter(m => m.u && !m.in).map(m => m.u)); }
  update(dt, t) {
    if (dt <= 0) return; if (!this.about) { for (const d of this.list) d.root.visible = false; return; } if (!this.list.length) this.spawn(); const H = this.hero, night = this.day.hour > 20.4 || this.day.hour < 5.6, P = this.people(), hours = dt / HOUR, L = this.lure, base = this.camp.home, B = this.hunt.beasts.filter(b => b.root.visible && !b.dead);
    if (L) { L.t += dt; if (L.a < 1) { L.a = Math.min(1, L.a + dt / .7); const y = heightAt(L.x, L.z); L.m.position.set(lerp(L.x0, L.x, L.a), lerp(L.y0, y, L.a) + Math.sin(L.a * Math.PI) * 1.2, lerp(L.z0, L.z, L.a)); L.m.rotation.set(L.a * 7, 0, 0); if (L.a >= 1) { L.m.rotation.set(0, 1, 0); L.m.position.y = y; } } if (L.t > 90) { this.drop(); this.say('Nobody took the food'); this.dirty(); } }
    /* nobody has met them yet: one evening they come to look at the fire */
    const calling = this.pets.length < 1 && (this.day.hour > 16.2 && this.day.hour < 20.4 || this.day.hour > 6.5 && this.day.hour < 8.5 && !this.tools.dogmet || this.hunt.state === 'cook'); if (calling && !this.barked) { this.barked = 1; { const e = this.edge = this.near(base, 20, 28), a = Math.atan2(e[0] - base[0], -(e[1] - base[1])); if (!this.tools.dogmet) this.say(`Dogs are barking just ${['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'][Math.round(a / .7854 + 8) % 8]} of camp. The paw on the map shows where.`); } for (let i = 0; i < 4; i++) setTimeout(() => this.sound(i % 3), i * 420); } if (!calling && this.barked) { this.barked = 0; this.edge = null; } const home = calling ? this.edge ??= this.near(base, 20, 28) : this.den;
    for (const d of this.list) {
      d.root.visible = Math.hypot(d.pos.x - this.rts.f.x, d.pos.z - this.rts.f.z) < 130; const W = d.want = {}; d.full -= dt; d.cool -= dt; d.spook -= dt; d.wait -= dt; d.look = null; d.up = 0; d.tilt = 0; let who = null, wd = 1e9; for (const u of P) { const l = d.d(u.pos); if (l < wd) { wd = l; who = u; } }
      if (!d.pet) { if (!this.tools.dogmet && d.d(H.pos) < 24) { this.tools.dogmet = 1; this.banner('Wild dogs', 'They are hungry, and afraid of you. Toss them some meat or fish, then step back. They let you stand closer each time they eat.'); this.keep(); this.dirty(); } this.wild(d, W, dt, t, night, who, wd, home); } else this.tame(d, W, dt, t, night, B, base, hours);
      d.pose(dt, t);
    }
    if ((this.lt = (this.lt || 0) - dt) < 0) { this.lt = .3; const l = this.label(); if (l !== this.was) { this.was = l; this.dirty(); } }
    if (this.offer) { const O = this.offer; O.t += dt; if (O.t > 16 && O.d.act !== 'hand' || H.hp <= 0 || H.pose === 'knock') this.end(false); }
    const T = this.lure?.d || this.target; if (T && !T.pet && (this.lure || T.trust < HAND) && T.root.visible && T.d(H.pos) < 34) { const c = L ? { x: L.x, z: L.z } : T.pos, bad = Math.hypot(H.pos.x - c.x, H.pos.z - c.z) < T.comfort; this.ring.r0 = this.ring2.r0 = 1 - .13 / T.comfort; this.ring.set(c.x, c.z, T.comfort, bad ? 0 : .5); this.ring2.set(c.x, c.z, T.comfort, bad ? .75 : 0); } else { this.ring.m.visible = this.ring2.m.visible = false; }
  }
  end(ok) { const O = this.offer, H = this.hero; this.offer = null; this.scene.remove(O.m); H.lock = false; H.sneak = false; if (!ok) { O.S[O.k] = (O.S[O.k] || 0) + 1; this.keep(); } this.dirty(); }
  wild(d, W, dt, t, night, who, wd, home) {
    const L = this.lure, O = this.offer, C = d.comfort * (who?.sneak ? .8 : 1) * (who && who.speed > 2.6 ? 1.35 : 1);
    if (O?.d === d) { const H = this.hero, q = d.d(H.pos); d.look = Math.atan2(H.pos.x - d.pos.x, H.pos.z - d.pos.z); if (q > 1.45) { if (!d.path.length) d.go(H.pos.x + Math.sin(H.yaw) * 1.22, H.pos.z + Math.cos(H.yaw) * 1.22); W.low = q < 5 ? .8 : .2; d.move(dt, q < 5 ? .75 : 1.8, .15); d.act = 'come'; if (O.t > 13 && q < 6) O.t = 13; } else { if (d.act !== 'hand') { d.act = 'hand'; d.at = 0; } d.path = []; d.move(dt, 0); d.turnTo(H.pos, dt); d.at += dt; W.low = .3; W.happy = d.at > 1.6 ? 1 : .25; W.eat = d.at > .5 && d.at < 3 ? .32 : 0; if (d.at > 3.4) { this.end(true); this.ate(d, true); } } return; }
    if (d.spook > 0 || who && wd < C * (d.act === 'eat' ? .6 : .8) && !(L?.d === d && L.a >= 1 && d.act === 'eat' && wd > C * .55)) { // too close: away, and look back
      if (!d.path.length || d.act !== 'run') { d.act = 'run'; const a = Math.atan2(d.pos.x - who.pos.x, d.pos.z - who.pos.z), far = C + 6 - wd + 2; for (let i = 0; i < 9; i++) { const b = a + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .35, x = d.pos.x + Math.sin(b) * far, z = d.pos.z + Math.cos(b) * far; if (dryLand(x, z) && d.go(x, z)) break; } if (who.speed > 2.6 && wd < C * .5 && d.spook <= 0) { d.spook = 6; if (who === this.hero) this.say('You scared it off. Walk, don’t run.'); } } W.low = .5; d.move(dt, wd < C * .5 ? 5 : 3); return;
    }
    if (d.act === 'run') { if (d.path.length && wd < C + 3) { d.move(dt, 3); return; } d.act = 'idle'; d.path = []; d.wait = 2; }
    if (L?.d === d && L.a >= 1) { const q = d.d(L), clear = !who || Math.hypot(who.pos.x - L.x, who.pos.z - L.z) >= d.comfort * (who.sneak ? .85 : .97);
      if (d.act === 'eat') { d.move(dt, 0); d.turnTo(L, dt); W.eat = 1; W.happy = .3; d.at += dt; if (d.at > 1.4) L.m.scale.setScalar(Math.max(.05, 1 - (d.at - 1.4) / 2.2)); if (d.at > 3.6) { this.drop(); this.ate(d); } return; }
      if (clear) { if (q < .62) { d.act = 'eat'; d.at = 0; d.path = []; } else { if (!d.path.length || (d.re -= dt) < 0) { d.re = 1; d.go(L.x, L.z); } W.low = q < 6 ? .55 : .15; d.move(dt, q > 9 ? 2.8 : 1.15, .5); d.look = q < 5 && who ? Math.atan2(who.pos.x - d.pos.x, who.pos.z - d.pos.z) : null; } return; }
      /* it wants the food, and you are in the way */ if (q > d.comfort + 3 && !d.path.length) { const a = Math.atan2(d.pos.x - L.x, d.pos.z - L.z); d.go(L.x + Math.sin(a) * (d.comfort + 1), L.z + Math.cos(a) * (d.comfort + 1)); } if (d.path.length) d.move(dt, 1.6); else { d.move(dt, 0); d.turnTo(L, dt, 2); W.sit = Math.sin(t * .4 + d.i) > 0 ? 1 : 0; W.alert = 1; d.tilt = .22 * Math.sin(t * .9 + d.i); } return; }
    if (who && wd < 24 && !night) { d.path = []; d.move(dt, 0); d.look = Math.atan2(who.pos.x - d.pos.x, who.pos.z - d.pos.z); if (Math.abs(wrapA(d.look - d.yaw)) > 1) d.turnTo(who.pos, dt, 2); W.alert = 1; W.sit = d.trust > 1 || Math.sin(t * .17 + d.i * 2) > .3 ? 1 : 0; W.happy = d.trust > 2 ? .4 : 0; if (d.full <= 0 && Math.random() < dt * .05) d.bark(1); return; }
    this.idle(d, W, dt, home, 10, night);
  }
  idle(d, W, dt, c, R, night) { if (d.path.length) { d.move(dt, Math.hypot(d.pos.x - c[0], d.pos.z - c[1]) > R * 2.2 ? 3 : 1.05); return; } d.move(dt, 0); if (d.wait > 0 && Math.hypot(d.pos.x - c[0], d.pos.z - c[1]) < R + 3) { if (d.rest === 'lie') W.lie = 1; else if (d.rest === 'sit') W.sit = 1; else if (d.rest === 'sniff') W.eat = .85; if (night) { W.lie = 1; W.sleep = 1; W.sit = W.eat = 0; } return; } if (night && Math.hypot(d.pos.x - c[0], d.pos.z - c[1]) < R + 1) { d.wait = 30; return; } const r = Math.random(); d.rest = r < .3 ? 'lie' : r < .55 ? 'sit' : r < .8 ? 'sniff' : ''; d.wait = 5 + Math.random() * 12; const s = d.spot(c, 2, R); if (s) d.go(...s); }
  /* ---- at your side ---- */
  tame(d, W, dt, t, night, B, base, hours) {
    const H = this.hero, here = H.deck == null && tileAt(H.pos.x, H.pos.z) === HOME, camp = Math.hypot(d.pos.x - base[0], d.pos.z - base[1]) < 20; d.fed = Math.max(0, d.fed - hours * 1.9 * (night ? .4 : 1)); if (d.fed < 45 && camp) { const k = DOGFOOD.find(k => this.stock[k] > (k === 'fish' || k === 'bigfish' ? 2 : 0)); if (k) { if (!--this.stock[k]) delete this.stock[k]; d.fed += 50; d.told = false; d.act = 'bowl'; d.at = 0; this.save(); } } if (d.fed < 20 && !d.told) { d.told = true; this.say(`${d.name} is hungry. Dogs eat meat, fish and bones.`); }
    if (d.act === 'bowl') { d.path = []; d.move(dt, 0); W.eat = 1; W.happy = .6; if ((d.at += dt) > 3.5) d.act = 'idle'; return; }
    if (d.act === 'pat') { d.move(dt, 0); d.turnTo(H.pos, dt); W.sit = 1; W.happy = 1; d.up = 1; if ((d.at -= dt) < 0) { d.act = 'idle'; d.wait = 1; } return; }
    if (this.trail?.(d, W, dt)) return;
    /* a boar: warn first, then throw itself between */
    let foe = null; for (const b of B) { const l = d.d(b.pos); if (l < 24 && b.angry && !b.vs) foe = b; else if (l < 21 && d.mode === 'follow' && !(d.growl > 0)) { d.growl = 75; d.bark(1); if (!this.hunt.busy) this.say(`${d.name} growls. ${b === this.hunt.stalker ? 'Something big is close by' : `There is a ${this.hunt.called(b)} close by`}.`); } } d.growl = (d.growl || 0) - dt;
    if (foe && d.fed > 5 && (!night || d.mode === 'follow')) { const l = d.d(foe.pos); if (l > 1.7) { if ((d.re = (d.re || 0) - dt) < 0) { d.re = .3; d.go(foe.pos.x + Math.sin(foe.yaw + .9) * .9, foe.pos.z + Math.cos(foe.yaw + .9) * .9); } d.move(dt, 6.4); } else { d.path = []; d.move(dt, 0); d.turnTo(foe.pos, dt, 9); } W.low = .6; W.alert = 1; if (l < 6 && d.barks <= 0) d.bark(2); if (foe.state === 'duel') { if (l < 3 && d.cool <= 0 && this.hunt.duel.t > .3 && this.hunt.duel.hits < 9 && this.hunt.duel.help(d)) d.cool = 14; } else if (l < 2.6 && d.cool <= 0 && ['warn', 'charge'].includes(foe.state)) { d.cool = 14; foe.go('stun', 2.1); foe.speed *= .15; this.say(`${d.name} holds the ${this.hunt.called(foe)}! Now is your chance!`); } return; }
    if (d.mode === 'follow' && here && this.day.asleep == null) {
      const l = d.d(H.pos), i = this.pets.filter(q => q.mode === 'follow').indexOf(d), a = H.yaw + Math.PI + (i % 2 ? -1 : 1) * (.75 + .4 * (i >> 1)), g = [H.pos.x + Math.sin(a) * 1.7, H.pos.z + Math.cos(a) * 1.7]; if (l > 70) { d.pos.x = g[0]; d.pos.z = g[1]; }
      if (l > (d.moving ? 2.3 : 3.6) || H.speed > .5 && l > 1.9) { d.moving = true; if ((d.re = (d.re || 0) - dt) < 0 || !d.path.length) { d.re = .4; walkable(...g) ? d.go(...g) : d.go(H.pos.x, H.pos.z); } d.move(dt, l > 7 ? 5.8 : l > 3.6 ? 4.4 : Math.max(1, H.speed * 1.08), .3); W.happy = .35; d.still = 0; if (H.sneak) W.low = .8; return; } d.moving = false; d.path = []; d.move(dt, 0); d.still = (d.still || 0) + dt; d.look = Math.atan2(H.pos.x - d.pos.x, H.pos.z - d.pos.z); if (H.sneak) { W.low = 1; return; } if (d.still > 2) d.still > 24 || night ? W.lie = 1 : W.sit = 1; W.happy = d.still < 3 ? .7 : .15; d.up = l < 2 ? .5 : 0; return;
    }
    const pen = d.mode === 'pen' && this.village.all('pen')[0]; this.idle(d, W, dt, pen ? [pen.x + Math.sin(pen.yaw) * 5, pen.z + Math.cos(pen.yaw) * 5] : base, pen ? 3.5 : 7, night && !pen); if (W.sleep && this.day.asleep != null) W.lie = 1;
  }
  /* ---- the card ---- */
  hit(o, d) { for (const q of this.list) if (q.root.visible) { const v = q.pos.clone().add(V3(0, .35, 0)).sub(o); if (v.sub(d.clone().multiplyScalar(v.dot(d))).length() < .45 + this.rts.d * .009) return q; } return null; }
  state(d) { return d.act === 'bowl' ? 'Eating' : d.want.sleep ? 'Asleep' : { follow: `With ${NAMES.Hero || 'Hero'}`, camp: 'At camp', pen: 'Guards the pigs' }[d.mode]; }
  set(d, m) { d.mode = m; d.path = []; d.wait = 0; this.open = null; this.save(); this.dirty(); this.say({ follow: `${d.name} comes along`, camp: `${d.name} stays at camp`, pen: `${d.name} keeps the stork away from the pigs` }[m]); }
  info() {
    const d = this.open; if (!d) return null; const he = d.girl ? 'She' : 'He'; if (!d.pet) { const n = Math.min(d.trust, HAND); return { h: 'Wild dog', p: (d.full > 0 ? `${he} has just eaten. Give it a moment. ` : '') + (n >= HAND ? `${he} trusts you enough to eat from your hand.` : n ? `${he} has eaten your food ${n} time${n > 1 ? 's' : ''}, and lets you stand ${Math.ceil(d.comfort)} steps away.` : `${he} is afraid of you. Toss some meat or fish, and keep ${Math.ceil(d.comfort)} steps away while ${he.toLowerCase()} eats.`) + (this.food() ? '' : ' You have no meat or fish to give.'), a: [] }; }
    const A = []; if (d.mode !== 'follow') A.push(['Come along', true, () => this.set(d, 'follow')]); if (d.mode !== 'camp') A.push(['Stay at camp', true, () => this.set(d, 'camp')]); if (d.mode !== 'pen' && this.village.done('pen')) A.push(['Guard the pigs', true, () => this.set(d, 'pen')]); if (d.d(this.hero.pos) < 30 && this.hero.deck == null) A.push(['Pat ' + d.name, true, () => this.pat(d)]); A.push(['Change the name', true, () => { this.open = null; this.naming(d); }]);
    return { h: d.name, p: `${this.state(d)}. ` + (d.fed > 60 ? 'Well fed.' : d.fed > 25 ? 'Could eat.' : 'Hungry.') + ' Dogs warn you of a boar and hold it when it charges.', a: A };
  }
  /* is a dog close enough to help this one? */
  by(u) { return this.pets.some(d => !d.want.sleep && d.d(u.pos) < 25); }
  pat(d) { this.open = null; this.dirty(); const H = this.hero; d.act = 'pat'; d.at = 9; d.path = []; this.patting = { d, t: 0 }; H.goTo(d.pos.x + Math.sin(d.yaw) * .8, d.pos.z + Math.cos(d.yaw) * .8); }
  /* the hand: after Hero has been posed, his arm is laid where it should be */
  late(dt) {
    const H = this.hero, O = this.offer, Q = this.patting; if (Q) { const l = Q.d.d(H.pos); if (Q.t > 0 || l < 1.25 || !H.path.length && l < 2.6) { if (!Q.t) { H.stop(); H.lock = true; H.sneak = true; } Q.t += dt; H.yaw += wrapA(Math.atan2(Q.d.pos.x - H.pos.x, Q.d.pos.z - H.pos.z) - H.yaw) * (1 - Math.exp(-dt * 8)); Q.d.at = Math.max(Q.d.at, .4); if (Q.t > 3.6) { H.lock = H.sneak = false; Q.d.fed = Math.min(100, Q.d.fed + 1); this.patting = null; } } else if (!H.path.length) { this.patting = null; Q.d.at = 0; } }
    const on = O && O.t > .3 || this.patting?.t > 0; this.arm = (this.arm || 0) + ((on ? 1 : 0) - (this.arm || 0)) * (1 - Math.exp(-dt * 6)); if (this.arm < .01) return; const b = H.h.bones, s = Math.sin(H.yaw), c = Math.cos(H.yaw), pat = this.patting, y = pat ? .02 + .05 * Math.sin(performance.now() * .006) : 0, aim = (bone, kid, dir) => { const A = V3(), B = V3(), q = new THREE.Quaternion(), pq = new THREE.Quaternion(); b[bone].getWorldPosition(A); b[kid].getWorldPosition(B); q.setFromUnitVectors(B.sub(A).normalize(), dir.normalize()); b[bone].getWorldQuaternion(pq); const w = q.multiply(pq), r = b[bone].parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(w); b[bone].quaternion.slerp(r, this.arm); b[bone].updateMatrixWorld(true); }; aim('armR', 'foreR', V3(s * .75, (pat ? -.55 : -.75) + y, c * .75)); aim('foreR', 'handR', V3(s, (pat ? -.12 : -.3) + y, c)); if (O) { b.handR.getWorldPosition(O.m.position); O.m.position.x += s * .07; O.m.position.z += c * .07; O.m.position.y -= .02; O.m.rotation.y = H.yaw; if (O.d.act === 'hand') O.m.scale.setScalar(clamp(1.2 - (O.d.at - .8) / 2, .05, 1)); }
  }
}
