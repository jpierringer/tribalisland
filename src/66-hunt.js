/* ===== The hunt: find -> stalk -> throw -> carry -> cook ===== */
const THROW = { range: 12, sure: 7, dur: 1.55, release: .51, speed: 19 };
const canReach = (a, b) => { const p = findPath(a.x, a.z, b.x, b.z), e = p?.[p.length - 1]; return !!e && Math.hypot(e[0] - b.x, e[1] - b.z) < 1; };
class Hunt {
  constructor({ scene, hero, rts, flora, camp, say, banner }) {
    Object.assign(this, { scene, hero, rts, flora, camp, say, banner }); this.boar = new Boar(scene); this.sp = hero.h.spear; scene.add(this.sp.mesh); this.state = 'off'; this.tt = 0; this.dirty = true; this.ring = new GroundRing(scene, '#ffc861', .95, 1.12, 48); this.cover = false; this.cv = 0; this.tg = this.prey = this.boar; this.t = 0;
    this.sow = new Boar(scene, 'sow'); this.kids = [0, 1, 2, 3].map(() => new Boar(scene, 'piglet')); this.sow.kids = this.kids; this.fans = [new SightFan(scene), new SightFan(scene)]; this.earshot = new GroundRing(scene, '#dff3ff', .982, 1, 96); this.met = false;
    for (const a of [this.boar, this.sow]) { a.onWarn = b => { if (b.vs) { if (this.far(b) < 60) this.say('The sow is charging the stork!'); return; } if (b.vic && b.vic !== this.hero) return; this.approach = false; this.dirty = true; this.say(b.kind === 'sow' ? 'She is defending her young. Dodge with V, or get away!' : 'It is going to charge. Dodge with V!'); }; a.onBolt = b => { if (this.where !== 'air' && this.where !== 'ground') this.say((b.why === 'sees you' ? 'It saw you' : 'It heard you') + ' and ran. Let it settle, then come in from behind.'); }; a.onStun = b => b?.vs || this.say('It hit something hard. Now is your chance.'); a.onHit = (b, s, c) => b.vs ? (this.bird.struck(s, c), true) : this.struck(b, s, c); }
    // roasting spit: two forked posts and a green-wood bar
    const G = new Geo(), wood = i => (a, k) => RGB(.29, .19, .11).multiplyScalar(.7 + .45 * ((k * 3 + a + i) % 4) / 4); for (const s of [-1, 1]) { const x = s * .98; G.tube([V3(x, -.1, .02), V3(x + s * .01, .5, 0), V3(x, 1.02, -.01)], [.042, .037, .034], 7, wood(s + 1), () => 0, () => .8); for (const q of [-1, 1]) G.tube([V3(x, 1.0, 0), V3(x, 1.12, q * .055), V3(x, 1.27, q * .10)], [.030, .025, .017], 6, wood(q + 3), () => 0, () => .85); }
    const Bk = new Geo(); Bk.tube([-1.25, -.6, 0, .6, 1.25].map((x, i) => V3(x, .008 * Math.sin(i * 2), 0)), [.018, .026, .027, .026, .022], 7, wood(1), () => 0, () => .9); Bk.tube([V3(1.2, 0, 0), V3(1.23, .1, .02), V3(1.23, .2, .02)], [.02, .018, .014], 6, wood(2), () => 0, () => .9);
    this.spit = new THREE.Group(); this.spit.visible = false; const P = new THREE.Mesh(G.build(), camp.fire.mat); this.bar = new THREE.Mesh(Bk.build(), camp.fire.mat); this.bar.position.y = 1.15; for (const m of [P, this.bar]) { m.castShadow = m.receiveShadow = true; this.spit.add(m); } scene.add(this.spit);
  }
  /* after the first hunt, following an animal is just something he does; it no longer takes over the goals */
  get active() { return !['off', 'done'].includes(this.state) && !(this.free && this.state === 'track'); }
  /* the weapon he has ready: the spear, or a blade he has made */
  weapons() { const t = this.tools || {}; return ['spear', ...['knife', 'axe', 'sword', 'sling'].filter(k => t[k])]; }
  get melee() { return ['knife', 'axe', 'sword'].includes(this.armed); }
  /* how deep a blow goes */
  get edge() { const b = this.blade; return b === 'sword' || b === 'axe' && this.tools.ironaxe ? 3 : b === 'axe' ? 2 : 1; }
  get armed() { const k = this.tools?.armed; return this.weapons().includes(k) ? k : 'spear'; }
  arm(k) { this.tools.armed = k; this.approach = false; if (this.where === 'hand') this.spear('back'); if (k === 'spear' && this.hero.sneak && this.where === 'back') this.spear('hand'); this.dirty = true; }
  /* everything out there that can fight back */
  get beasts() { return [this.boar, this.sow, ...(this.stalker ? [this.stalker] : []), ...(this.claws?.L || [])]; }
  called(b) { return b.called ? b.called : b === this.stalker ? 'Night Stalker' : b === this.sow ? 'sow' : 'boar'; }
  /* for the start of a label, and in the middle of a sentence */
  title(b) { const n = this.called(b); return n[0].toUpperCase() + n.slice(1); }
  some(b) { return (b === this.stalker ? 'the ' : 'a ') + this.called(b); }
  game(r) { let b = null; for (const a of this.beasts) if (a.root.visible && !a.dead && !a.afar) { const d = this.far(a); if (d < r && (!b || d < b[0])) b = [d, a]; } return b?.[1]; }
  get foe() { return this.threat || (this.melee && this.game(2.6)) || null; }
  get full() { return this.hero.carry && this.state !== 'carry'; }
  /* whichever animal is coming for him */
  get threat() { return this.beasts.find(b => b.root.visible && !b.dead && b.angry && !b.vs && (!b.vic || b.vic === this.hero) && Math.hypot(b.pos.x - this.hero.pos.x, b.pos.z - this.hero.pos.z) < 30); }
  far(b) { return Math.hypot(b.pos.x - this.hero.pos.x, b.pos.z - this.hero.pos.z); }
  struck(b, s, c) {
    if (b.vic && b.vic === this.mate?.()) return true; /* the friend's own phone sees to that */
    if (b.vic && b.vic !== this.hero) { const u = b.vic; if (!u.hurt(30, s, c)) return false; b.calm = 30; if (u.hp <= 0) this.onDown?.(u); return true; } const h = this.hero; if ((h.pose === 'stab' || h.pose === 'chop') && h.poseT > .1 && h.poseT < .7) { if (!this.cut) { this.cut = true; this.wound(b, this.edge); } return true; } if (!h.hurt(b.kind === 'stalker' ? 42 : b.kind === 'ripclaw' ? 18 : b.kind === 'sow' ? 38 : 34, s, c)) return false; this.approach = false; this.want = null; this.gone = true;
    if (h.carry || this.state === 'lift') { h.carry = false; const B = this.prey; B.limp = false; B.pos.set(h.pos.x + .6, h.pos.y, h.pos.z); B.fall = 1; this.state = 'down'; } if (this.where === 'hand') this.spear('back'); this.dirty = true; if (h.hp <= 0) { this.faint = 1.7; this.by = b; } return true;
  }
  /* ---- anyone in the tribe can be the one it goes for ---- */
  peace = 90; alarm = null;
  /* it keeps to whoever made it angry. Otherwise the nearest: people the player is not looking after are left alone for a while after each attack */
  victim(b) { const L = this.people?.() || [this.hero]; if (b.angry && b.vic && L.includes(b.vic)) return b.vic; const s = this.sel?.() || this.hero; let v = null; for (const u of L) { if (u !== this.hero && u !== s && this.peace > 0) continue; const d = Math.hypot(u.pos.x - b.pos.x, u.pos.z - b.pos.z) * (u === this.hero || u === s ? 1 : 1.6); if (!v || d < v[0]) v = [d, u]; } { const u = this.mate?.(); if (u) { if (b.angry && b.vic === u) return u; const d = Math.hypot(u.pos.x - b.pos.x, u.pos.z - b.pos.z); if (!v || d < v[0]) v = [d, u]; } } return b.vic = v?.[1] || this.hero; }
  sense(u, who) { if (u === this.hero) return who; const c = this.camp.near(u.pos), mv = u.speed > .15; return { noise: u.speed > 2.6 ? 24 : mv ? 13 : 5, sneak: !!u.sneak, moving: mv, running: u.speed > 2.6, cover: false, safe: Math.hypot(u.pos.x - c[0], u.pos.z - c[1]) < 13 }; }
  /* somebody else is in danger: the animal holds them at bay until the player steps in, or they have to manage alone */
  peril(dt) {
    this.peace -= dt; const s = this.sel?.() || this.hero, A = this.alarm; if (A) { const { b, u } = A; A.t -= dt; if (b.dead || !b.root.visible || !b.angry) { this.free1(u); this.alarm = null; this.dirty = true; return; } b.state = 'warn'; b.tm = .6; u.stop(); u.lock = true; u.pose = 'poise'; u.yaw += wrapA(Math.atan2(b.pos.x - u.pos.x, b.pos.z - u.pos.z) - u.yaw) * (1 - Math.exp(-dt * 8)); if (s === u && this.duel.wait <= 0) this.help(); else if (A.t < 0) this.alone(); return; }
    for (const b of this.beasts) { const u = b.vic; if (!u || u === this.hero || b.afar || u === this.mate?.() || !b.root.visible || b.dead || !b.angry || b.vs || u.hp <= 0) continue; const d = Math.hypot(u.pos.x - b.pos.x, u.pos.z - b.pos.z); if (!(b.state === 'charge' && d < 6.5 || b.state === 'warn' && d < 4.5) || !this.duel.can(u)) continue; if (u === s) { this.duel.start(b, 0, u); return; } this.alarm = { b, u, t: 9 }; this.onPeril?.(u); this.dirty = true; this.say(`${b === this.stalker ? 'The Night Stalker' : b.called ? 'A ripclaw' : b === this.sow ? 'A sow' : 'A boar'} has cornered ${this.name(u)}!`); return; }
  }
  free1(u) { u.lock = false; u.pose = null; this.onSafe?.(u); }
  help() { const A = this.alarm; if (!A || this.duel.on) return; this.alarm = null; A.u.pose = null; A.u.lock = false; this.duel.wait = 0; this.duel.start(A.b, 0, A.u); }
  /* nobody came. Some can look after themselves better than others, and a dog helps */
  alone() {
    const { b, u } = this.alarm, n = this.name(u), what = this.called(b); this.alarm = null; this.peace = 240; u.pose = null; u.lock = false; this.dirty = true; if (Math.random() < (this.nerve?.(u) ?? .5) - (b === this.stalker ? .3 : 0)) { u.pose = 'jab'; u.poseT = 0; u.poseDur = .7; u.lock = true; u.shove.set(0, 0, 0); b.calm = 40; if (b.kind !== 'sow') b.flee(u.pos); else { b.go('alert', 2); b.aware = .2; b.path = findPath(b.pos.x, b.pos.z, ...(b.den || b.home)) || []; } b.vic = null; this.say(`${n} drove the ${what} off alone`); this.onSafe?.(u); }
    else { const dx = u.pos.x - b.pos.x, dz = u.pos.z - b.pos.z; u.safe = 0; u.hurt(45, dx, dz); b.calm = 40; if (b === this.stalker) b.flee(u.pos); else b.go('alert', 2); b.aware = .1; b.vic = null; if (u.hp <= 0) this.onDown?.(u); else { this.say(`The ${what} knocked ${n} down`); this.onSafe?.(u); } }
  }
  /* bad food can knock him out as surely as a boar */
  collapse() { const h = this.hero; h.safe = 0; if (!this.struck({ kind: 'illness' }, -Math.sin(h.yaw), -Math.cos(h.yaw))) return; h.shove.set(0, 0, 0); h.hp = 0; this.faint = 1.7; this.by = null; }
  /* knife or axe: the answer to a boar that is already on top of him */
  get blade() { const t = this.tools || {}; if (this.melee) return this.armed; return t.sword ? 'sword' : t.axe ? 'axe' : t.knife ? 'knife' : null; }
  get close() { const b = this.foe; return b && this.blade && !this.blocksFire && !this.hero.carry && (this.melee || this.where === 'ground' || this.where === 'air' || this.far(b) < 2.6); }
  strike() { if (this.out) return; const h = this.hero, b = this.foe; this.st = b; if (!b || h.lock || h.poseT >= 0) return; /* it knows he is there: that is a fight, not a stab in the back */ if ((b.angry || b.aware >= .75) && this.far(b) < 5 && this.duel.can()) { this.duel.start(b, b === this.stalker && b.state === 'stun' ? this.duel.arm.cut : 0); return; } const dx = b.pos.x - h.pos.x, dz = b.pos.z - h.pos.z, l = Math.hypot(dx, dz) || 1; h.stop(); h.sneak = false; if (this.where === 'hand') this.spear('back'); h.yaw = Math.atan2(dx, dz); h.pose = this.blade === 'axe' ? 'chop' : 'stab'; h.poseT = 0; h.poseDur = this.blade === 'axe' ? .85 : .72; const v = l > 1.5 ? 1 : .2; h.shove.set(dx / l * 2.6 * v, 0, dz / l * 2.6 * v); h.lock = true; this.cut = false; this.onDraw?.(this.blade); }
  wound(b, n, how) { if (b.afar) { this.onFlank?.(b, n); return; } if (b.take) { b.take(n, how); return; } b.hp -= n; if (b.hp > 0) { b.den ??= [b.pos.x, b.pos.z]; b.aware = 1; b.go('stun', 1.5); b.speed = 0; this.say(b.hp > 1 ? 'A solid hit! It is not enough yet.' : 'A solid hit! One more.'); return; } this.killed(b); }
  killed(b) {
    if (this.away) { b.go('dead'); b.path = []; b.speed = 0; return; }
    if (b.beaten) { b.beaten(); return; }
    if (b === this.stalker) { this.onKill?.(this.duel.on && this.duel.hero || this.hero); b.die(); if (this.prey === b) { this.prey = this.tg = this.boar; if (this.state === 'track') this.state = 'done'; } this.approach = false; this.dirty = true; return; }
    if (!this.blocksFire && this.state === 'done') this.clearSpit(); /* the last meal goes first, while this one still counts as alive */ b.go('dead'); b.path = []; b.speed = 0; b.limp = b.spit = false; if (this.blocksFire) return; this.prey = b; this.state = 'down'; this.approach = false; this.hero.sneak = false; this.dirty = true;
    if (b === this.sow) { this.kids.forEach(k => { if (k.root.visible) { k.b0 = b.den ? [...b.den] : [b.pos.x, b.pos.z]; k.path = []; } }); this.banner('The sow is down', 'Her piglets are alone now. Carry them home to a pen, or she was all you gained.'); } else if (this.free) this.say('The boar is down. Click it to lift it.'); else this.banner('The boar is down', 'Lift it onto your shoulders and carry it home.');
  }
  /* set the load down where he stands; it can be lifted again */
  putDown() { if (this.state !== 'carry') return false; const h = this.hero, B = this.prey, x = h.pos.x + Math.sin(h.yaw) * .9, z = h.pos.z + Math.cos(h.yaw) * .9, ok = walkable(x, z) && waterDepth(x, z) < .1; h.stop(); h.carry = false; this.want = null; B.limp = false; B.fall = 1; B.pos.set(ok ? x : h.pos.x, h.pos.y, ok ? z : h.pos.z); this.state = 'down'; this.dirty = true; this.say('Hero puts the ' + this.what + ' down'); return true; }
  clearSpit() { this.spit.visible = false; for (const f of this.camp.hearths) f.fire.level = 1; this.at = null; for (const b of [this.boar, this.sow]) if (b.dead) { b.root.visible = false; b.spit = b.limp = false; } }
  /* go after the sow instead: she is tougher, and she will come for him */
  quarry(b) { if (this.prey === b && this.state === 'track') return; if (this.state === 'done') { this.clearSpit(); this.state = 'track'; this.seen = true; } if (this.state !== 'track') return; this.prey = b; this.approach = false; this.dirty = true; }
  dodge(wx, wz) {
    const h = this.hero, b = this.threat; let x = wx, z = wz; if (Math.hypot(x, z) < .1) { if (b) { const s = Math.sin(b.yaw), c = Math.cos(b.yaw), side = ((h.pos.x - b.pos.x) * c - (h.pos.z - b.pos.z) * s) >= 0 ? 1 : -1; x = c * side; z = -s * side; if (!walkable(h.pos.x + x * 2, h.pos.z + z * 2)) { x = -x; z = -z; } } else { x = Math.sin(h.yaw); z = Math.cos(h.yaw); } } if (h.dodge(x, z)) { this.approach = false; this.gone = true; if (this.where === 'hand') this.spear('back'); h.sneak = false; this.dirty = true; }
  }
  /* a sow with four piglets lives somewhere on the island, away from camp and from the boar he is after */
  family() {
    const c = this.camp.home, r = Math.random; let best = null; for (let i = 0; i < 400; i++) { const a = r() * 6.28, d = 50 + r() * 55, x = c[0] + Math.cos(a) * d, z = c[1] + Math.sin(a) * d; if (!boarGround(x, z) || this.camp.within({ x, z }, 34) || slopeAt(x, z) > .3) continue; const f = Math.hypot(x - this.boar.pos.x, z - this.boar.pos.z), s = -Math.abs(f - 48) - (Math.hypot(x - this.hero.pos.x, z - this.hero.pos.z) < 40 ? 60 : 0); if (!best || s > best[0]) { const p = findPath(c[0] + 2, c[1] + 2, x, z); if (p?.length && Math.hypot(p[p.length - 1][0] - x, p[p.length - 1][1] - z) < 2) best = [s, x, z]; } } if (!best) return;
    this.sow.spawn(best[1], best[2]); this.met = false; this.kids.forEach((k, i) => { k.spawn(best[1] + Math.cos(i * 1.6) * 1.3, best[2] + Math.sin(i * 1.6) * 1.3); });
  }
  /* knocked out. Nothing he does counts until he wakes: a last stab from the ground once killed the boar, and nobody knew why he was home */
  get out() { return this.hero.hp <= 0; }
  get blocksFire() { return ['lift', 'carry', 'toFire', 'cook'].includes(this.state); }
  get dist() { return this.far(this.prey); }
  get inRange() { return this.dist <= THROW.range; }
  /* the island keeps its game: another boar wanders in some time after the last, and in time another sow */
  wild(dt) {
    if (!this.free || !['done', 'track'].includes(this.state) || this.hero.carry) return; const W = this.boar, S = this.sow, gone = b => !b.root.visible || (b.dead && this.state === 'done');
    if (gone(W) && (this.wt = (this.wt ?? 12) - dt) < 0) { this.wt = 80; const q = this.prey, st = this.state, seen = this.seen, w = this.where, ap = this.approach; this.start(true); this.approach = ap; if (st === 'done') { this.state = 'done'; } else { this.prey = this.tg = q; this.seen = seen; } this.where = w; this.dirty = true; this.say('A boar has come to feed on the island'); }
    if (gone(S) && !this.kids.some(k => k.root.visible) && (this.ft = (this.ft ?? 30) - dt) < 0) { this.ft = 220; if (S.dead) this.clearSpit(); S.limp = S.spit = false; this.family(); this.dirty = true; }
    // he has lost interest in it, or it in him, or it is gone
    const B0 = this.prey;
    if (this.state === 'track' && !this.approach && this.where !== 'air' && this.hero.throwT < 0) { this.lost = this.dist > 48 || !B0.root.visible ? (this.lost || 0) + dt * (B0.root.visible ? 1 : 9) : 0; if (this.lost > 10) { this.lost = 0; this.state = 'done'; this.dirty = true; } }
  }
  start(quiet) {
    const c = this.camp.home, r = Math.random; let best = null; for (let i = 0; i < 500; i++) { const a = r() * 6.28, d = 46 + r() * 34, x = c[0] + Math.cos(a) * d, z = c[1] + Math.sin(a) * d; if (!boarGround(x, z) || this.camp.within({ x, z }, 34) || slopeAt(x, z) > .28 || nearestOn(CREEK, x, z).d < 9) continue; let near = 0; for (const q of COLLIDERS) { const e = Math.hypot(q.x - x, q.z - z); if (e < 2.6) near += 3; else if (e < 11) near++; } const f = fbm(x * .017, z * .017, 3, 70), s = -Math.abs(near - 4) - Math.abs(f) * 12 - (Math.hypot(x - this.hero.pos.x, z - this.hero.pos.z) < 32 ? 9 : 0); if (!best || s > best[0]) { const p = findPath(c[0] + 2, c[1] + 2, x, z); if (p && p.length && Math.hypot(p[p.length - 1][0] - x, p[p.length - 1][1] - z) < 2) best = [s, x, z]; } }
    if (!best) best = [0, CLEARING.x, CLEARING.z]; this.clearSpit(); this.boar.limp = this.boar.spit = false; this.boar.spawn(best[1], best[2]); this.tg = this.prey = this.boar; if (!this.free && !this.sow.root.visible && !this.kids.some(k => k.root.visible)) this.family(); this.spit.visible = false; this.camp.fire.level = 1; this.state = 'track'; this.seen = false; this.approach = false; this.spear('back'); this.dirty = true; if (!quiet) this.banner('Your first hunt', 'A wild boar is feeding nearby. Bring it back to the fire.');
  }
  reset() { this.duel.reset(); this.alarm = null; this.peace = 90; this.boar.vic = this.sow.vic = null; this.free = false; this.wt = this.ft = undefined; this.state = 'off'; this.prey = this.boar; this.boar.limp = this.boar.spit = this.sow.limp = this.sow.spit = false; this.boar.root.visible = this.sow.root.visible = false; this.kids.forEach(k => k.root.visible = false); this.hero.hp = 100; this.hero.sick = null; this.faint = 0; this.spit.visible = false; this.hero.carry = false; this.hero.throwT = -1; this.hero.lock = false; this.hero.sneak = false; this.hero.work = 0; this.camp.fire.level = 1; this.spear('back'); this.dirty = true; }
  /* ---- spear: on his back, in his hand, in flight, in the ground, in the boar ---- */
  spear(w) { if (this.where === w) return; this.where = w; const s = this.sp; s.from = s.mesh.matrix.clone(); s.k = 0; this.dirty = true; }
  spearLate(dt) {
    const s = this.sp, m = s.mesh; if (this.where === 'back' || this.where === 'hand') {
      s.k = Math.min(1, s.k + dt / .32); const t = new THREE.Matrix4().multiplyMatrices(s[this.where].bone.matrixWorld, s[this.where].m); if (s.k >= 1) m.matrix.copy(t); else { const a = [V3(), new THREE.Quaternion(), V3()], b = [V3(), new THREE.Quaternion(), V3()], e = sstep(0, 1, s.k); s.from.decompose(...a); t.decompose(...b); m.matrix.compose(a[0].lerp(b[0], e), a[1].slerp(b[1], e), V3(1, 1, 1)); }
    } else if (this.where === 'boar') m.matrix.multiplyMatrices(this.prey.root.matrix, this.stuck);
    else if (this.where === 'air') {
      const f = this.fl; f.t += dt; const u = Math.min(1, f.t / f.T), at = q => f.a.clone().lerp(f.b, q).add(V3(0, 4 * f.arc * q * (1 - q), 0)), p = at(u), d = at(Math.min(1, u + .02)).sub(at(u - .02)).normalize(); m.matrix.compose(p.clone().addScaledVector(d, -.75), new THREE.Quaternion().setFromUnitVectors(UP, d).multiply(new THREE.Quaternion().setFromAxisAngle(UP, f.t * 5)), V3(1, 1, 1));
      if (u >= 1) this.land(p, d);
    }
    m.matrixWorldNeedsUpdate = true;
  }
  land(p, d) {
    const B = this.tg, hit = Math.hypot(B.pos.x - p.x, B.pos.z - p.z) < .85;
    const bite = this.tools?.ironspear ? 6 : this.tools?.glass ? 4 : 2; if (hit && (B.hp > bite || B === this.stalker || B.afar)) { const q = B.pos; this.sp.mesh.matrix.compose(V3(q.x, heightAt(q.x, q.z), q.z).addScaledVector(V3(d.x, -.7, d.z).normalize(), -.72), new THREE.Quaternion().setFromUnitVectors(UP, V3(d.x, -.7, d.z).normalize()), V3(1, 1, 1)); this.where = 'ground'; this.lie = V3(q.x, heightAt(q.x, q.z), q.z); B.den ??= [B.pos.x, B.pos.z]; B.aware = 1; this.wound(B, bite); }
    else if (hit) { B.side = 1; const m = new THREE.Matrix4().compose(B.center().addScaledVector(d, -.72).add(V3(0, .05, 0)), new THREE.Quaternion().setFromUnitVectors(UP, d), V3(1, 1, 1)); this.stuck = B.root.matrix.clone().invert().multiply(m); this.where = 'boar'; this.killed(B); }
    else { // never let it land where he cannot walk
      for (let i = 0; i < 40 && !(walkable(p.x, p.z) && waterDepth(p.x, p.z) < .6 && canReach(this.hero.pos, p)); i++) { p.x += (this.hero.pos.x - p.x) * .12; p.z += (this.hero.pos.z - p.z) * .12; }
      const g = heightAt(p.x, p.z); this.sp.mesh.matrix.compose(V3(p.x, g, p.z).addScaledVector(d.y > -.45 ? d.setY(-.6).normalize() : d, -.72), new THREE.Quaternion().setFromUnitVectors(UP, d), V3(1, 1, 1)); this.where = 'ground'; this.lie = V3(p.x, g, p.z); if (B.state !== 'flee' && !B.angry) { if (B.kind === 'lone') B.flee(this.hero.pos); else B.aware = 1; } this.hero.sneak = false; this.say('Missed. Get your spear and try again.'); }
    this.dirty = true;
  }
  throwNow() {
    if (this.out) return;
    if (this.hero.led) { this.say('Not with a child by the hand'); return; }
    if (this.hero.throwT >= 0) return; if (this.where === 'ground' || this.where === 'air') { this.say('You need your spear first'); return; } const th = this.threat; this.tg = th || this.prey; if (!th && this.state !== 'track') return; if (this.far(this.tg) > THROW.range) { this.say('Too far. Get within ' + THROW.range + ' m.'); return; }
    this.hero.stop(); this.approach = false; this.hero.lock = true; this.hero.throwT = 0; this.gone = false; this.spear('hand'); this.rts.follow = true; this.dirty = true;
  }
  release() {
    const h = this.hero, B = this.tg, m = this.sp.mesh.matrix, a = V3(0, .75, 0).applyMatrix4(m), d = this.far(B), T = d / THROW.speed + .04, k = Math.max(0, d - THROW.sure) * .15, w = Math.random() * 6.28, r = Math.sqrt(Math.random()) * k; const b = V3(B.pos.x + B.vel.x * T + Math.cos(w) * r, 0, B.pos.z + B.vel.z * T + Math.sin(w) * r); b.y = heightAt(b.x, b.z) + (r > .7 ? 0 : .45);
    this.fl = { a, b, T, t: 0, arc: .012 * d * d * .35 + .1 }; this.where = 'air'; if (!B.angry) { B.aware = Math.min(.99, B.aware + .25); if (B.kind === 'lone' && B.aware > .85 && B.state !== 'flee') B.flee(h.pos); } this.dirty = true;
  }
  /* the one context action, on T, the button, or a click on the thing itself */
  get what() { return this.called(this.prey); }
  label() { const s = this.state, sp = this.armed === 'spear'; if (this.full || s === 'off') return ''; if (this.close) return 'Strike'; if (this.where === 'ground') return 'Fetch spear'; const hit = sp ? 'Throw spear' : this.melee ? 'Attack' : ''; if (this.threat && !this.blocksFire) return hit; if (s === 'done') return this.game(sp ? THROW.range + 3 : 14) ? hit : ''; if (s === 'track') return this.free && this.dist > 45 ? '' : hit; if (s === 'down') return this.free && this.dist > 14 ? '' : 'Lift ' + this.what; return s === 'carry' && !this.free ? 'Cook ' + this.what : ''; /* after the first hunt he knows: click the fire */ }
  ready() { if (this.close) return this.far(this.foe) < 3; if (this.where === 'ground') return true; const b = this.threat; if (this.armed !== 'spear' && !this.blocksFire && this.state !== 'down') return false; return b && !this.blocksFire ? this.far(b) <= THROW.range : this.state === 'track' ? this.inRange : this.state === 'done' ? !!this.game(THROW.range) : true; }
  act() {
    if (this.camp.state !== 'done' || this.out) return; const h = this.hero; if (h.lock) { if (h.throwT >= 0) this.defer = this.state !== 'track' || this.where === 'air' || this.where === 'ground'; return; }
    if (this.full) { this.say('His hands are full. Press P to put the piglet down.'); return; } if (this.close) { this.strike(); return; }
    if (this.where !== 'ground' && !this.blocksFire && this.state !== 'down') { const b = this.threat || this.game(16); if (b && this.state === 'done') this.quarry(b); if (this.armed === 'sling') { if (b) this.say('Hold the sling to spin it, and let go when the beam is on the ' + this.called(b)); return; } if (this.armed !== 'spear' && this.state === 'track') { if (b) this.quarry(b); this.approach = true; this.re = 0; if (!this.threat) this.setSneak(true); return; } }
    if (this.where === 'ground') { const e = h.goTo(this.lie.x, this.lie.z); if (e && Math.hypot(e[0] - this.lie.x, e[1] - this.lie.z) > 1.3) { this.lie.set(e[0], heightAt(...e), e[1]); this.sp.mesh.matrix.setPosition(this.lie.x, this.lie.y + .5, this.lie.z); } this.fetch = true; this.rts.follow = true; } else if (this.state === 'track' || (this.threat && !this.blocksFire)) this.throwNow();
    else if (this.state === 'down') { this.at = null; const p = this.prey.pos; let b = null; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, x = p.x + Math.cos(a) * 1.05, z = p.z + Math.sin(a) * 1.05; if (!walkable(x, z)) continue; const c = Math.hypot(x - h.pos.x, z - h.pos.z); if (!b || c < b[0]) b = [c, x, z]; } if (!b) b = [0, p.x, p.z]; h.goTo(b[1], b[2]); this.want = 'lift'; this.rts.follow = true; }
    else if (this.state === 'carry') { const c = this.at = this.aimed || this.camp.near(h.pos); this.aimed = null; let b = null; for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, x = c[0] + Math.cos(a) * 1.3, z = c[1] + Math.sin(a) * 1.3; if (!walkable(x, z) || waterDepth(x, z) > .05) continue; const q = Math.hypot(x - h.pos.x, z - h.pos.z); if (!b || q < b[0]) b = [q, x, z]; } if (b) { h.goTo(b[1], b[2]); this.want = 'cook'; this.rts.follow = true; } }
  }
  /* clicked on the boar, the spear or the fire? */
  click(g, ray) {
    if (this.state === 'off' || this.camp.state !== 'done' || this.out) return false; const near = (p, r) => { const v = p.clone().sub(ray.o); return v.sub(ray.d.clone().multiplyScalar(v.dot(ray.d))).length() < r; }, R = 1 + this.rts.d * .012;
    if (this.full) return false; const aim = [...this.beasts].reverse().find(b => b.root.visible && !b.dead && near(b.center(), R)); if (aim && !this.blocksFire && this.state !== 'down') this.quarry(aim);
    if (aim && this.state === 'track' && this.where !== 'air') { const sp = this.armed === 'spear'; if (this.close || (sp && this.where === 'ground')) { this.act(); return true; } if (sp && this.inRange) this.throwNow(); else if (this.armed === 'sling' && this.dist < 14) this.say('Hold the sling to spin it, and let go when the beam is on it.'); else { this.approach = true; this.re = 0; this.setSneak(true); } return true; }
    if (this.state === 'down' && near(this.prey.center(), R)) { this.act(); return true; } if (this.where === 'ground' && near(this.lie.clone().setY(this.lie.y + .5), R)) { this.act(); return true; }
    if (this.state === 'carry') { const c = this.camp.near(g); if (Math.hypot(g.x - c[0], g.z - c[1]) < 2.4 || near(V3(c[0], heightAt(...c) + .4, c[1]), 1.3)) { this.aimed = c; this.act(); return true; } } this.approach = false; this.want = null; this.fetch = false; return false;
  }
  setSneak(v) { if (v && this.blocksFire) { this.say('Not while carrying the ' + this.what); return; } this.hero.sneak = v; if (this.where === 'back' || this.where === 'hand') this.spear(v && this.armed === 'spear' ? 'hand' : 'back'); this.dirty = true; }
  update(dt, t) {
    const h = this.hero, B = this.prey, W = this.boar, bl = this.label() + this.ready() + h.sneak + this.where; if (bl !== this.bl) { this.bl = bl; this.dirty = true; }
    let ring = false; if (this.state === 'off') return; this.t = t; if (dt > 0) this.wild(dt);
    if (this.faint > 0 && (this.faint -= dt) <= 0) this.onFaint?.();
    if (dt > 0 && !this.duel.on) this.peril(dt); this.duel.update(dt); if (this.duel.on) { this.kids.forEach((k, i) => { if (k.root.visible && !k.held && this.sow.root.visible && !this.sow.dead) k.tag(dt, this.sow, i); }); for (const f of this.fans) f.update(dt, W, false); this.earshot.m.visible = this.ring.m.visible = false; return; } if (this.duel.wait <= 0) { const b = this.threat; if (b && (b.state === 'charge' && this.far(b) < 5.2 || b.state === 'warn' && this.far(b) < 3.6) && this.duel.can()) { this.duel.start(b); return; } }
    if ((this.cv -= dt) < 0) { this.cv = .25; this.cover = this.flora.hides(h.pos.x, h.pos.z); }
    const mv = h.speed > .15, c = this.camp.near(h.pos), who = { noise: this.noise = h.sneak ? (mv ? 9.2 : 4) : h.speed > 2.6 ? 30 : mv ? 17 : 7, sneak: h.sneak, moving: mv, running: h.speed > 2.6, cover: this.cover && (h.sneak || !mv), safe: Math.hypot(h.pos.x - c[0], h.pos.z - c[1]) < 13 };
    if (dt > 0) { if (W.root.visible && !W.dead && !W.afar) { const v = this.victim(W); W.think(dt, v.pos, this.sense(v, who)); } if (!this.sow.root.visible || this.sow.dead) this.kids.forEach((k, i) => { if (k.root.visible && !k.held) k.tag(dt, { angry: true, den: k.b0 ?? k.home, home: k.home, pos: k.pos, yaw: 0, state: 'graze' }, i); }); else if (this.sow.afar) this.kids.forEach((k, i) => { if (k.root.visible && !k.held) k.tag(dt, this.sow, i); }); else { const S = this.sow, vs = !!this.bird?.sowNear(S); if (vs !== !!S.vs) { S.vs = vs; if (!vs && S.angry) { S.go('alert', 2); S.aware = .3; S.path = []; } else if (vs) S.aware = Math.max(S.aware, .75); } { const v = vs ? null : this.victim(S); S.think(dt, vs ? this.bird.pos : v.pos, vs ? { noise: 12, moving: true } : this.sense(v, who)); } this.kids.forEach((k, i) => { if (k.root.visible && !k.held) k.tag(dt, S, i); }); if (!this.met && this.far(this.sow) < 40) { this.met = true; this.dirty = true; this.say('A sow with piglets. She will attack to protect them.'); } } }
    if (h.hp < 100 && h.hp > 0 && !h.sick) h.hp = Math.min(100, h.hp + dt * (who.safe ? 1.5 : .25) * ((h.fed ?? 100) > HUNGRY && (h.wet ?? 100) > 0 ? 1 : 0));
    const nb = W.root.visible && !W.dead && this.far(W) < 42, ns = this.sow.root.visible && !this.sow.dead && this.far(this.sow) < 42; this.fans[0].update(dt, W, nb && W.state !== 'flee'); this.fans[1].update(dt, this.sow, ns && this.sow.state !== 'flee'); this.earN = lerp(this.earN || who.noise, who.noise, 1 - Math.exp(-dt * 5)); if ((nb || ns) && this.earN < 24 && !this.angling?.()) this.earshot.set(h.pos.x, h.pos.z, this.earN, .5); else this.earshot.m.visible = false;
    if ((h.pose === 'stab' || h.pose === 'chop') && !this.cut && h.poseT > .38 && h.poseT < .7) { const b = this.st && !this.st.dead ? this.st : this.threat; if (b && this.far(b) < 1.9) { this.cut = true; this.wound(b, this.edge); } }
    // if something bars the way for good, let him have it rather than leave him stuck
    this.fetchStall = this.fetch && !h.lock && !this.threat && h.speed < .1 ? (this.fetchStall || 0) + dt : 0; if (this.where === 'ground' && this.fetchStall > 1.5) { this.lie.x = h.pos.x; this.lie.z = h.pos.z; }
    if (this.where === 'ground' && Math.hypot(h.pos.x - this.lie.x, h.pos.z - this.lie.z) < (this.fetch && !h.path.length ? 5 : 1.5)) { this.fetch = false; this.spear('back'); this.say('You have your spear again'); }
    if (this.state === 'track') {
      if (!this.seen && this.dist < 32) { this.seen = true; this.dirty = true; }
      const melee = this.melee, sl = this.armed === 'sling'; if (this.approach) { if (this.dist < (melee ? 1.9 : sl ? 11 : 8.5)) { this.approach = false; h.stop(); if (melee) this.strike(); else this.say(sl ? 'In range. Hold the sling to spin it.' : 'In range. Throw now.'); } else if (this.stall = h.speed < .1 && B.state !== 'alert' ? (this.stall || 0) + dt : 0, this.stall > 1.4 && (this.direct = 6), this.direct = Math.max(0, (this.direct || 0) - dt), (this.re -= dt) < 0) { this.re = .7; /* come in from behind, and freeze while it is looking */ if (melee) this.re = .3; if (B.state === 'alert' && !(melee && this.dist < 5)) h.stop(); else if (this.direct || (melee && this.dist < 5)) h.goTo(B.pos.x, B.pos.z); else { const a = B.yaw + Math.PI, x = B.pos.x + Math.sin(a) * 7.5, z = B.pos.z + Math.cos(a) * 7.5, w = Math.abs(wrapA(B.to - B.yaw)) < 1.7 && this.dist > 11; const s = Math.sign(wrapA(B.to - B.yaw)) || 1, q = B.yaw + s * 2.0, gx = w ? B.pos.x + Math.sin(q) * 15 : x, gz = w ? B.pos.z + Math.cos(q) * 15 : z; walkable(gx, gz) ? h.goTo(gx, gz) : h.goTo(B.pos.x, B.pos.z); } } }
      this.ring.set(B.pos.x, B.pos.z, 1, .85); this.ring.m.material.uniforms.c.value.set(B.state === 'flee' || B.aware > .7 ? '#ff6a4d' : this.inRange && this.where !== 'ground' ? '#9dffaa' : '#ffc861'); ring = true;
    }
    if (h.throwT >= 0) {
      const g = this.tg, e = Math.atan2(g.pos.x - h.pos.x, g.pos.z - h.pos.z) - h.yaw; if (h.throwT < THROW.release) h.yaw += Math.atan2(Math.sin(e), Math.cos(e)) * (1 - Math.exp(-dt * 9)); h.throwT += dt / THROW.dur; if (!this.gone && h.throwT >= THROW.release) { this.gone = true; this.release(); } if (h.throwT >= 1) { h.throwT = -1; h.lock = false; this.dirty = true; if (this.defer) { this.defer = false; if (this.state === 'down' || this.where === 'ground') this.act(); } }
    }
    if (this.state === 'down') {
      B.fall = Math.min(1, B.fall + dt * 1.7); this.ring.set(B.pos.x, B.pos.z, 1, .7 + .2 * Math.sin(t * 4)); this.ring.m.material.uniforms.c.value.set('#9dffaa'); ring = true;
      if (this.want === 'lift' && !h.path.length && B.fall >= 1 && this.dist < 1.9) { this.want = null; this.state = 'lift'; this.tt = 0; h.lock = true; h.work = 1; this.dirty = true; }
    }
    if (this.state === 'lift') {
      this.tt += dt; const e = Math.atan2(B.pos.x - h.pos.x, B.pos.z - h.pos.z) - h.yaw; if (this.tt < 1.3) h.yaw += Math.atan2(Math.sin(e), Math.cos(e)) * (1 - Math.exp(-dt * 7)); if (this.tt > 1.0 && this.where === 'boar') this.spear('hand');
      if (this.tt > 1.5 && !h.carry) { h.carry = true; h.work = 0; B.limp = true; this.bf = B.root.matrix.clone(); this.bk = 0; } if (this.tt > 2.0 && this.where === 'hand') this.spear('back'); if (this.tt > 2.5) { this.state = 'carry'; h.lock = false; this.dirty = true; }
    }
    if (this.state === 'carry' && this.want === 'cook' && !h.path.length) { const c = this.at || this.camp.home; if (Math.hypot(h.pos.x - c[0], h.pos.z - c[1]) < 2.2) { this.want = null; this.state = 'cook'; this.tt = 0; h.lock = true; this.dirty = true; if (this.rts.follow) this.rts.td = Math.min(this.rts.td, 15); const y = heightAt(c[0], c[1]); this.spit.position.set(c[0], y, c[1]); this.spit.rotation.y = Math.atan2(h.pos.x - c[0], h.pos.z - c[1]); this.tray = null; } else this.want = null; }
    if (this.state === 'cook') {
      this.tt += dt; const c = this.at || this.camp.home, e = Math.atan2(c[0] - h.pos.x, c[1] - h.pos.z) - h.yaw; h.yaw += Math.atan2(Math.sin(e), Math.cos(e)) * (1 - Math.exp(-dt * 6)); (this.camp.close({ x: c[0], z: c[1] })?.fire || this.camp.fire).level = .62; this.spit.visible = true; this.spit.scale.setScalar(sstep(0, .5, this.tt) * .999 + .001);
      if (this.tt > .7 && !B.spit) { B.spit = true; B.limp = false; h.carry = false; this.bf = B.root.matrix.clone(); this.bk = 0; B.meshes.fur.visible = false; B.uCook.value = .08; } if (this.tt > 1.5) h.work = 1;
      this.p = clamp((this.tt - 1.6) / 13, 0, 1); if (B.spit) B.uCook.value = .08 + .92 * this.p; if (this.p >= 1) { this.state = 'done'; h.work = 0; h.lock = false; this.dirty = true; this.onDone?.(); }
    }
    if (this.spit.visible) { if (this.state === 'cook') this.spin = (this.spin || 0) + dt * 1.05; this.bar.rotation.x = this.spin || 0; }
    if (!ring) this.ring.m.visible = false;
  }
  /* after the hero is posed: things he carries follow his bones */
  late(dt, t) {
    this.spearLate(dt); const B = this.prey; for (const a of [this.boar, this.sow, ...this.kids]) if (a.root.visible && a !== B && !a.held) { a.pose(dt, t); a.ground(dt); } if (!B.root.visible || B !== this.boar && B !== this.sow) return; /* the others move by themselves */ B.pose(dt, t); const m = B.root.matrix; let to = null;
    if (B.limp) { const b = (this.bearer || this.hero).h.bones.sp3; to = new THREE.Matrix4().multiplyMatrices(b.matrixWorld, this.cm ??= new THREE.Matrix4().makeBasis(V3(0, -1, 0), V3(0, 0, -1), V3(1, 0, 0)).setPosition(.02, .375, .265)); }
    else if (B.spit) to = new THREE.Matrix4().makeTranslation(this.spit.position.x, this.spit.position.y + 1.15, this.spit.position.z).multiply(new THREE.Matrix4().makeRotationY(this.spit.rotation.y + Math.PI / 2)).multiply(new THREE.Matrix4().makeRotationZ(-(this.spin || 0))).multiply(new THREE.Matrix4().makeTranslation(0, -.47, .06));
    if (to) { this.bk = Math.min(1, this.bk + dt / .7); if (this.bk < 1) { const a = [V3(), new THREE.Quaternion(), V3()], b = [V3(), new THREE.Quaternion(), V3()], e = sstep(0, 1, this.bk); this.bf.decompose(...a); to.decompose(...b); m.compose(a[0].lerp(b[0], e).add(V3(0, Math.sin(e * 3.14) * .25, 0)), a[1].slerp(b[1], e), V3(1, 1, 1)); } else m.copy(to); B.root.matrixWorldNeedsUpdate = true; B.pos.setFromMatrixPosition(m); } else B.ground(dt);
  }
}
