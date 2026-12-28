/* ===== Things two friends do together on one island. Whoever does something runs it on their own phone, so a slow line never spoils a dodge or a bite; the other phone is told what came of it. The host's phone keeps the island: what is still lying about, what is in the store, and which animal goes for whom ===== */
const MATE = { reach: 3.5, cool: 3.4, near: 15, join: 9, wait: 45 };
const VKNIFE = { q: .86, p: Array.from({ length: 27 }, (_, i) => [-150 + i * 12, -20, 20]) };
const r2 = v => Math.round(v * 100) / 100;
class Together {
  constructor(o) {
    Object.assign(this, o); const V = this.V, W = this; V.mate = this; this.away = V.away; this.epoch(); this.from = { q: '', n: 0 }; this.fight = null; this.cool = 0; this.on = null; this.friendOn = null; this.friendBusy = false; this.gear = new FarGear(this); this.gifts = {}; this.fnd = null; const N = this.nodes, H = this.hunt, D = H.duel;
    /* what one picks is gone for both */
    const take = N.take.bind(N), back = N.back.bind(N); N.take = n => { take(n); if (this.away) n.t = 0; this.tell('take', { i: N.list.indexOf(n) }); }; N.back = n => { back(n); if (!this.away) this.tell('back', { i: N.list.indexOf(n), f: n.foul ? 1 : 0 }); }; this.take0 = n => { take(n); if (this.away) n.t = 0; }; this.back0 = back;
    const end = D.onEnd; D.onEnd = (won, u) => { end(won, u); this.ended(won); }; D.onTurn = () => this.turn(); D.extra = b => this.id(b) && this.F && Math.hypot(this.F.u.pos.x - b.pos.x, this.F.u.pos.z - b.pos.z) < 30 ? 3 : 0; this.fishing.onShare = (what) => this.tell('caught', { t: what });
    if (this.away) this.asGuest(); else { H.mate = () => this.prey; this.voyage.hold4 = C => this.holdOn(C); }
  }
  get F() { const f = this.V.friend; return f && !f.going ? f : null; }
  id(b) { return b === this.hunt.boar ? 'boar' : b === this.hunt.sow ? 'sow' : null; }
  beast(k) { return k === 'boar' ? this.hunt.boar : k === 'sow' ? this.hunt.sow : null; }
  /* ---- news that has to arrive: numbered, and said again until the other side nods ---- */
  epoch() { this.q = Math.random().toString(36).slice(2, 10); this.n = 0; this.out = []; }
  tell(k, m = {}) { if (!this.F) return; const e = { q: this.q, n: ++this.n, m: { k, ...m }, t: 0 }; this.out.push(e); this.post(e); }
  post(e) { this.V.line?.send('x', { id: this.V.id || 'host', q: e.q, n: e.n, b: this.out[0]?.n ?? e.n, m: e.m }); }
  hear(e, d) {
    if (typeof d.q !== 'string') return; if (e === 'xa') { if (d.q === this.q) this.out = this.out.filter(o => o.n > d.n); return; }
    const S = this.from; if (d.q !== S.q) { S.q = d.q; S.n = num(d.b, 1, 1e9, 1) - 1; if (!this.away) this.share?.fresh(); } if (d.n === S.n + 1) { S.n++; const m = cleanTree(d.m); try { const to = this['on_' + m?.k] ? this : this.share; if (to?.['on_' + m?.k]) to['on_' + m.k](m); } catch (x) { console.error(x); } } this.V.line?.send('xa', { id: this.V.id || 'host', q: d.q, n: S.n });
  }
  /* a friend has come: which plants are bare already */
  met() { this.epoch(); this.friendOn = null; this.fight = null; this.tell('bare', { l: this.nodes.list.flatMap((n, i) => n.ready ? [] : [i]), f: this.nodes.list.flatMap((n, i) => n.foul ? [i] : []) }); }
  parted() { this.release(); this.out = []; this.friendOn = null; this.gear.off(); }
  /* ---- gathering ---- */
  node(i) { return this.nodes.list[i | 0]; }
  on_bare(m) { const L = this.nodes.list, bare = new Set(m.l), foul = new Set(m.f); L.forEach((n, i) => { n.foul = foul.has(i); if (bare.has(i) && n.ready) this.take0(n); else if (!bare.has(i) && !n.ready) this.back0(n); }); }
  on_take(m) { const n = this.node(m.i); if (!n) return; if (!n.ready) { if (!this.away) this.tell('late', { i: m.i }); return; } this.take0(n); if (this.G.job?.n === n) { this.G.cancel(); this.hero.stop(); this.say(`${this.F?.name || 'Your friend'} was faster`); } }
  on_back(m) { const n = this.node(m.i); if (n && !n.ready) { this.back0(n); n.foul = !!m.f; } }
  /* both reached for the same thing, and the other hand was there first */
  on_late(m) { const n = this.node(m.i), G = this.G; if (!n || !(G.bag[n.k] > 0)) return; const g = Math.min(KIND[n.k].give, G.bag[n.k]); if (!(G.bag[n.k] -= g)) delete G.bag[n.k]; this.say(`${this.V.host} had already picked that one`); this.bagHud(); }
  /* the visitor's bag goes into the store of the camp */
  deliver() { const G = this.G, b = { ...G.bag }, f = { ...G.foul }; G.bag = {}; G.foul = {}; G.auto = null; G.dirty = true; if (Object.keys(b).length) { this.tell('give', { b, f }); this.say(`${this.list(b)} for ${this.V.host}’s camp`); } this.bagHud(); }
  list(b) { return Object.entries(b).filter(([k, v]) => KIND[k] && v > 0).map(([k, v]) => `${v} ${KIND[k].name.toLowerCase()}`).join(', '); }
  on_give(m) {
    if (this.away || !m.b) return; const S = this.stock, got = {}, bad = {}; for (const k of Object.keys(m.b)) { if (!Object.hasOwn(KIND, k)) continue; let v = Math.floor(num(m.b[k], 0, 60)); const f = Math.min(v, Math.floor(num(m.f?.[k], 0, 60))); if (f && this.sort(k, f)) { v -= f; bad[k] = f; } const n = KIND[k].food ? Math.min(v, Math.max(0, Math.floor(this.room()))) : v; if (n > 0) { S[k] = (S[k] || 0) + n; got[k] = n; } }
    const a = this.list(got), b = this.list(bad); this.say((a ? `${this.F?.name || 'Your friend'} brought in ${a}` : `${this.F?.name || 'Your friend'} came back, but the store is full`) + (b ? `. Peng threw out ${b}` : '')); this.stored();
  }
  feast() { this.tell('feast'); }
  on_feast() { this.gifts.meat = (this.gifts.meat || 0) + 3; this.banner('A feast for everyone', `${this.V.host} gives you three pieces of the boar to take home.`); this.bagHud(); }
  /* whatever is in the bag when the visitor sails goes to the own camp */
  pack() { const b = { ...this.gifts }; for (const q of [this.G.bag, this.G.pack]) for (const k in q) b[k] = (b[k] || 0) + q[k]; if (Object.keys(b).length) try { localStorage.setItem('tribe.gift', JSON.stringify(b)); } catch { /* private mode */ } }
  static unpack(stock) { let b = null; try { b = JSON.parse(localStorage.getItem('tribe.gift')); localStorage.removeItem('tribe.gift'); } catch { /* nothing */ } if (!b || typeof b !== 'object') return ''; const L = []; for (const k of Object.keys(b)) { if (!Object.hasOwn(KIND, k)) continue; const n = Math.floor(num(b[k], 0, 40)); if (n > 0) { stock[k] = (stock[k] || 0) + n; L.push(`${n} ${KIND[k].name.toLowerCase()}`); } } return L.length ? `You brought home ${L.join(', ')}.` : ''; }
  bagHud() { const E = $('matebag'), L = Object.entries(this.G.bag).filter(q => q[1] > 0 && ICON[q[0]]), g = Object.entries(this.gifts); E.hidden = !this.away || !L.length && !g.length; E.replaceChildren(...[...L, ...g].map(([k, v], i) => { const s = document.createElement('span'), p = document.createElement('i'), n = document.createElement('b'); p.innerHTML = ICON[k]; n.textContent = v; s.append(p, n); s.title = KIND[k].name; if (i >= L.length) s.dataset.gift = true; return s; })); E.setAttribute('aria-label', 'In your bag: ' + this.list({ ...this.gifts, ...this.G.bag })); }
  /* ---- the hunt. The animal is moved by the phone of whoever it goes for ---- */
  /* somebody a boar can go for */
  get prey() { /* nobody goes for somebody who sits at the bench */ if (this.friendBusy && !this.fight) return null; const F = this.F, u = F?.u; return u && F.to && F.h.root.visible && !this.friendOn && u.deck == null && u.hp > 0 && tileAt(u.pos.x, u.pos.z) === HOME ? u : null; }
  get fighting() { return this.fight?.mine; }
  /* the fight goes to the friend */
  pass(b, st) { const F = this.F, u = F?.u; if (!u) return false; b.afar = true; b.state = 'duel'; b.dz = 'alert'; b.path = []; b.vic = u; this.fight = { b, id: this.id(b), mine: false, t: 0, st }; F.beast = null; this.tell('fight', { b: this.id(b), hp: b.hp, st: st || 0, x: r2(b.pos.x), z: r2(b.pos.z), y: r2(b.yaw) }); this.hunt.dirty = true; return true; }
  place(b, m) { b.pos.x = num(m.x, -300, 300, b.pos.x); b.pos.z = num(m.z, -300, 300, b.pos.z); b.yaw = num(m.y, -9, 9, b.yaw); }
  on_fight(m) {
    const b = this.beast(m.b), D = this.hunt.duel, H = this.hero; if (!b) return; if (!D.kit4) { D.kit4 = D.kitOf; D.kitOf = u => ({ ...D.kit4(u), name: this.V.me.name }); } if (this.fishing.on) this.fishing.stop(); this.G.cancel(); H.poseT = -1; H.pose = null; H.lock = false; D.wait = 0; this.place(b, m); b.hp = num(m.hp, .1, 9, 2); b.root.visible = true;
    if (H.deck != null || H.hp <= 0 || D.on) { this.tell('over', { b: m.b, won: 0, hp: b.hp, x: b.pos.x, z: b.pos.z, y: b.yaw, calm: 1 }); return; } this.fight = { b, id: m.b, mine: true, t: 0 }; this.dash = null; D.start(b, 0, H, m.st && this.stats(m.st)); if (m.st) D.caption('It turns on you!', 'warn');
  }
  stats(s) { const max = num(s.max, 1, 20, 6); return { hp: num(s.hp, .1, max, max), max }; }
  /* a fight on this phone is over, or it has gone to the other one */
  ended(won) {
    const D = this.hunt.duel, b = D.b, id = this.id(b); if (this.passing || !id) return; if (this.away) { this.tell('over', { b: id, won: won ? 1 : 0, hp: r2(Math.max(0, b.hp)), run: D.fled ? 1 : 0, ko: this.hero.hp <= 0 ? 1 : 0, x: r2(b.pos.x), z: r2(b.pos.z), y: r2(b.yaw) }); if (won) this.banner(`The ${this.hunt.called(b)} is down`, `${this.V.host} can lift it and carry it to the fire.`); } this.fight = null;
  }
  on_over(m) {
    const f = this.fight; if (this.away || !f || f.mine || f.id !== m.b) return; const b = f.b, u = this.F?.u; this.fight = null; b.afar = false; this.place(b, m); b.hop = b.rear = 0; if (m.won) { this.hunt.killed(b); this.say(`${this.F?.name} brought it down!`); return; } b.hp = num(m.hp, .1, 9, 1); b.vic = null; if (m.ko || m.calm) { b.calm = 30; b.go('alert', 2); b.aware = .2; if (m.ko) this.say(`The ${this.hunt.called(b)} knocked ${this.F?.name} down`); } else if (m.run && u) b.flee(u.pos); else b.go('skid', 2.4);
  }
  /* after a blow from the side it may go for the other one */
  turn() {
    const D = this.hunt.duel, b = D.b, F = this.F, id = this.id(b); if (!F || !id || this.friendOn || this.friendBusy || F.u.hp <= 0 || Math.hypot(F.u.pos.x - b.pos.x, F.u.pos.z - b.pos.z) > MATE.near) return false; const st = { hp: r2(D.hp), max: D.max }; this.passing = true; D.end(false); this.passing = false; D.wait = 0; this.cool = 1.4; this.say(`It turns on ${F.name}!`);
    if (this.away) { this.fight = { b, id, mine: false, t: 0 }; b.state = 'duel'; this.tell('turn', { b: id, hp: b.hp, st, x: r2(b.pos.x), z: r2(b.pos.z), y: r2(b.yaw) }); } else this.pass(b, st); return true;
  }
  on_turn(m) {
    const f = this.fight; if (this.away || !f || f.mine || f.id !== m.b) return; const b = f.b, D = this.hunt.duel, H = this.hero; b.afar = false; this.place(b, m); b.hp = num(m.hp, .1, 9, 1); this.fight = null; D.wait = 0; this.dash = null; if (H.deck == null && this.lead() && H.poseT >= 0) { H.poseT = -1; H.pose = null; H.lock = false; } if (this.lead() && D.can(H) && !this.hunt.blocksFire && Math.hypot(H.pos.x - b.pos.x, H.pos.z - b.pos.z) < MATE.near + 4) { D.start(b, 0, H, this.stats(m.st || {})); D.caption('It turns on you!', 'warn'); } else { b.vic = null; b.go('skid', 2.4); }
  }
  release() { const f = this.fight; this.fight = null; if (f && !f.mine && !this.away && f.b.afar) { f.b.afar = false; f.b.vic = null; if (!f.b.dead) { f.b.go('alert', 2); f.b.aware = .3; f.b.calm = 6; } } }
  /* ---- a blow from the side, while it is busy with the friend ---- */
  get side() { const f = this.fight, H = this.hero; return !!f && !f.mine && !f.b.dead && f.b.root.visible && this.lead() && H.hp > 0 && H.deck == null && !H.carry && Math.hypot(f.b.pos.x - H.pos.x, f.b.pos.z - H.pos.z) < MATE.reach; }
  jab(b, k) {
    const H = this.hero; if (this.cool > 0 || H.lock || H.poseT >= 0) return false; const dx = b.pos.x - H.pos.x, dz = b.pos.z - H.pos.z, l = Math.hypot(dx, dz) || 1, axe = this.hunt.blade === 'axe', v = clamp((l - 1.15) / .12, 0, 15); H.stop(); H.sneak = false; H.yaw = Math.atan2(dx, dz); H.pose = axe ? 'chop' : 'stab'; H.poseT = 0; H.poseDur = axe ? .74 : .62; H.shove.set(dx / l * v, 0, dz / l * v); H.lock = true; this.cool = MATE.cool; this.blow = { t: .26, b, k }; this.swish(); return true;
  }
  /* told by a click, a button or a thrown spear */
  strike(b, n = 1) { this.tell('flank', { b: this.id(b), n }); this.thud(b); }
  on_flank(m) { const D = this.hunt.duel, b = this.beast(m.b); if (!b || !D.on || D.b !== b) return; const F = this.F; D.flanked(F?.name || 'Your friend', num(m.n, .5, 6, 1)); }
  /* the visitor's knife in an animal that has not seen him */
  on_stab(m) { const b = this.beast(m.b), u = this.prey, D = this.hunt.duel; if (this.away || !b || !u || b.dead || !b.root.visible || b.afar || this.fight) return; if (Math.hypot(u.pos.x - b.pos.x, u.pos.z - b.pos.z) > 6) { this.tell('miss'); return; } b.vic = u; if ((b.angry || b.aware >= .75) && !D.on) { this.pass(b); return; } if (D.on) return; this.hunt.wound(b, m.n === 2 ? 2 : 1, 'knife'); b.vic = u; this.tell('cut'); }
  on_cut() { this.say('A solid hit! Now it knows you are there.'); } on_miss() { this.say('It moved away. Come closer from behind.'); }
  on_say(m) { this.say(String(m.t || '').slice(0, 90)); }
  on_caught(m) { const F = this.F; if (F) this.say(`${F.name} caught ${String(m.t || 'a fish').slice(0, 60)}`); }
  /* a click on an animal */
  tap(o, d) {
    const R = 1 + this.rts.d * .012, near = p => { const v = p.clone().sub(o); return v.sub(d.clone().multiplyScalar(v.dot(d))).length() < R; }; for (const b of [this.hunt.boar, this.hunt.sow]) { if (!b.root.visible || b.dead || !near(b.center())) continue; if (this.fight && !this.fight.mine && this.fight.b === b || this.away && !this.fight) { this.chase(b); return true; } } return false;
  }
  chase(b) { this.G.cancel(); this.dash = { b, t: 0, re: 0 }; this.rts.follow = true; }
  /* he goes round to where it is not looking, and freezes when it lifts its head */
  running(dt) {
    const q = this.dash, H = this.hero; if (!q) return; const b = q.b, p = b.pos, d = Math.hypot(p.x - H.pos.x, p.z - H.pos.z), side = this.fight && this.fight.b === b && !this.fight.mine; if (b.dead || !b.root.visible || H.lock && !side || H.deck != null || (q.t += dt) > 45 || !side && !this.away) { this.dash = null; return; }
    if (side) { H.sneak = false; if (d < MATE.reach - .6 && this.cool <= 0) { if (this.jab(b, 'flank')) this.dash = null; return; } } else { if (b.state === 'flee') { this.dash = null; H.sneak = false; H.stop(); this.say('It heard you and ran. Let it settle, then come in from behind.'); return; } H.sneak = d < 26; if (d < 2.3) { if (this.jab(b, 'stab')) { this.cool = 1.2; this.dash = null; } return; } if (b.state === 'alert' && d > 4.5) { H.stop(); return; } }
    if ((q.re -= dt) > 0) return; q.re = .35; const a = side ? Math.atan2(H.pos.x - p.x, H.pos.z - p.z) : b.yaw + Math.PI, r = side ? 1.9 : d > 9 ? 6 : 1.4, x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r; walkable(x, z) ? H.goTo(x, z) : H.goTo(p.x, p.z);
  }
  /* ---- on the water ---- */
  get raftSite() { for (const q of Object.values(this.village.sites)) if (q.k === 'raft' && q.p >= 1) return q; return null; }
  near(x, z, r) { return Math.hypot(this.hero.pos.x - x, this.hero.pos.z - z) < r; }
  /* the host's side: where the friend sits */
  seat(on) { if (on === 'boat') { const w = V3(...SEATS.visitor).applyMatrix4(this.voyage.m.matrixWorld); return { x: w.x, z: w.z, deck: w.y + BOATY, yaw: this.voyage.yaw }; } const R = this.raft, q = this.away ? this.rq : R.q || this.raftSite; if (!q) return null; const e = q.m.rotation.y, s = 1.15; return { x: q.m.position.x - Math.sin(e) * s, z: q.m.position.z - Math.cos(e) * s, deck: q.m.position.y + DECK - (R.on || this.R ? 0 : .02) }; }
  /* before a trip: is everybody here? */
  holdOn(C) { const F = this.F, u = F?.u; if (!u || this.friendOn === 'boat') return true; const there = tileAt(u.pos.x, u.pos.z) === this.voyage.at; if (!there || this.friendOn === 'raft') return true; if (!C.said4) { C.said4 = 1; this.say(`Waiting for ${F.name} at the boat`); } if (C.t < MATE.wait) return false; if (this.voyage.at !== HOME) { if (!C.told4) { C.told4 = 1; this.tell('aboard'); } return C.t > MATE.wait + 6; } if (!C.told4) { C.told4 = 1; this.say(`${F.name} stays on the island`); } return true; }
  on_aboard() { if (this.boatHere) this.climb('boat'); }
  on_stow(m) { const R = this.raft, q = R.q || this.raftSite; if (this.away || !q || !KIND[m.i]?.food) return; const h = R.hold(q); h.n[m.i] = (h.n[m.i] || 0) + Math.floor(num(m.n, 1, 12, 1)); if (Object.hasOwn(FISH, m.f) && FISH[m.f].F > 1.2) { h.l.push([m.f, num(m.l, .2, 3, 1), 1]); if (h.l.length > 6) h.l.shift(); } R.dress(q); R.keep(); }
  on_halt() { const R = this.raft; if (!this.away && R.on && !R.leaving && !R.homing) R.halt(); }

  /* ===== the visitor's phone ===== */
  asGuest() {
    const T = this.tools, S = this.stock, R = this.raft, H = this.hunt; let own = {}; try { own = JSON.parse(localStorage.getItem('tribe.stuff'))?.tools || {}; } catch { /* no camp yet */ } H.away = true; T.knife = VKNIFE; T.armed = 'knife'; T.axe = null; T.bait = 'grub'; T.duels = own.duels || 0; T.duelwon = own.duelwon; T.caught = {}; T.best = 0; T.lunged = own.lunged || 0; this.nodes.onTake = null; this.G.auto = null; this.G.bag = {}; this.G.foul = {}; this.G.sharp = null; this.G.deliver = () => this.deliver(); this.G.grubs = () => true; this.G.name = 'You';
    R.rider = this.hero; R.tow = () => [0, 0]; R.stow = f => this.tell('stow', { i: f.K.seaItem || f.K.item, n: f.left ?? f.K.give ?? 1, f: f.kind, l: r2(f.len) }); H.duel.wait = 0; H.state = 'done'; H.free = true;
  }
  get abroad() { return this.on || tileAt(this.hero.pos.x, this.hero.pos.z) !== HOME; }
  get boatHere() { const v = this.voyage; return v.state === 'anchored' && v.port && tileAt(this.hero.pos.x, this.hero.pos.z) === v.at; }
  climb(on) { const H = this.hero; this.dash = null; this.G.cancel(); if (this.fishing.on) this.fishing.stop(); H.stop(); H.sneak = false; H.lock = true; this.on = on; this.goal = null; this.rts.follow = true; this.dirty(); }
  off(x, z, inland) { const H = this.hero; if (this.fishing.on) this.fishing.stop(); this.on = null; this.raft.on = false; H.deck = null; H.lock = false; H.pose = null; H.poseT = -1; H.pos.set(x, heightAt(x, z), z); H.stop(); if (inland) H.goTo(...inland); this.dirty(); }
  /* lend a hand at a building */
  get yard() { let b = null; for (const q of Object.values(this.village.sites)) if (q.p < 1 && !q.out) { const d = Math.hypot(q.x - this.hero.pos.x, q.z - this.hero.pos.z) - q.c.r; if (d < 14 && (!b || d < b[0])) b = [d, q]; } return b?.[1]; }
  help(q) { const s = this.village.stand(q, this.hero); this.dash = null; this.G.cancel(); if (this.fishing.on) this.fishing.stop(); this.goal = { on: 'site', q, at: s, t: 0 }; this.hero.goTo(...s); this.rts.follow = true; }
  idle() { if (!this.job) return; this.job = null; this.hero.work = 0; this.hero.lock = false; this.dirty(); }
  /* what the button says */
  label() {
    if (this.side) return 'Strike'; if (!this.away || this.V.ph !== 'stay' || this.hunt.duel.on || this.fishing.on) return ''; const H = this.hero, v = this.voyage; if (this.on === 'boat') return v.on ? '' : 'Climb out'; if (this.on === 'raft') return this.R ? '' : 'Climb off'; if (H.lock) return ''; if (!this.goal && this.yard) return 'Help build';
    for (const b of [this.hunt.boar, this.hunt.sow]) if (b.root.visible && !b.dead && !this.dash && !this.fight && Math.hypot(b.pos.x - H.pos.x, b.pos.z - H.pos.z) < 20) return b === this.hunt.sow ? 'Hunt the sow' : 'Hunt the boar';
    if (this.boatHere && (v.calling4 || this.near(v.p.x, v.p.z, 12))) return 'Climb aboard'; const q = this.raftSite; if (q && !this.R && this.near(q.x, q.z, MATE.join)) return 'Climb on the raft'; return '';
  }
  act() {
    const l = this.label(), H = this.hero, v = this.voyage; if (l === 'Strike') { this.jab(this.fight.b, 'flank'); return; } if (l.startsWith('Hunt')) { this.chase(l.endsWith('sow') ? this.hunt.sow : this.hunt.boar); return; } if (l === 'Help build') { this.help(this.yard); return; } if (l === 'Climb aboard') { this.goal = { on: 'boat', at: v.port.stand, t: 0 }; H.goTo(...v.port.stand); } if (l === 'Climb on the raft') { const q = this.raftSite, s = this.village.stand(q, H); this.goal = { on: 'raft', at: s, t: 0 }; H.goTo(...s); } if (l === 'Climb out') this.off(...v.port.stand, v.port.inland); if (l === 'Climb off') { const q = this.raftSite; this.off(...this.village.stand(q, { pos: { x: q.x - Math.sin(q.yaw) * 4, z: q.z - Math.cos(q.yaw) * 4 } })); } this.rts.follow = true; this.dirty();
  }
  /* a click of the visitor on the island. true: it meant something */
  click(p, g, o, d) {
    this.goal = null; if (this.hunt.duel.on) return true; this.idle(); if (this.on) { if (this.on === 'boat' && this.voyage.on || this.R) this.say(`${this.V.host} steers`); else this.act(); return true; } this.dash = null; this.hero.sneak = false; if (this.tap(o, d)) return true; for (const q of Object.values(this.village.sites)) if (q.p < 1 && Math.hypot(q.x - g.x, q.z - g.z) < q.c.r + 1) { this.help(q); return true; } const nd = this.pick(p, g); if (nd) { this.hero.lock = false; this.G.pick(nd); this.rts.follow = true; return true; } this.G.cancel(); return false;
  }
  /* before anybody is moved: the boat and the raft, and who sits in them */
  before(dt, t) {
    const V = this.voyage, R = this.raft, H = this.hero, B = this.B, r = this.R; this.folk(dt, t); const glide = (q, s, x, z, yaw, v) => { s.age += dt; const l = Math.min(s.age, .5), gx = s.x + Math.sin(s.yaw) * s.v * l, gz = s.z + Math.cos(s.yaw) * s.v * l, far = Math.hypot(gx - x, gz - z) > 25, k = far ? 1 : 1 - Math.exp(-dt * 4); return [x + (gx - x) * k, z + (gz - z) * k, yaw + wrapA(s.yaw - yaw) * k, v + (s.v - v) * k]; };
    if (B) { const was = V.state; [V.p.x, V.p.z, V.yaw, V.v] = glide(V, B, V.p.x, V.p.z, V.yaw, V.v || 0); if (B.on) V.state = 'sea'; else { V.state = 'anchored'; if (!V.port || V.port.T.id !== B.at || Math.abs(V.port.a - B.a) > .004) { const T = TILES.find(q => q.id === B.at) || HOME; V.port = landing(T, B.a) || landingNear(T, V.p) || V.port; } } V.m.visible = true; V.leaving = !!B.leaving; V.float(dt, t); V.m.updateMatrixWorld(true);
      if (was === 'sea' && V.state === 'anchored' && this.on === 'boat') { const P = V.port; V.found.add(P.T.id); if (P.T.late) this.tools.late = 2; this.off(...P.stand, P.inland); this.rts.ttilt = this.rts.home; this.banner(P.T === HOME ? 'Home again' : P.T.name, P.T === HOME ? `Back on ${this.V.host}’s island.` : P.T.seen); } else if (was === 'anchored' && V.state === 'sea') { if (this.on === 'boat') { this.rts.follow = true; this.rts.td = clamp(this.rts.td, 24, 34); this.rts.ttilt = Math.min(this.rts.home, -.24); this.banner('The open sea', `${this.V.host} holds the course.`); } this.dirty(); }
      if (!!B.call !== !!V.calling4) { V.calling4 = B.call; if (B.call && !this.on) { this.sound(); this.banner(`${this.V.host} is setting sail`, 'Climb aboard if you want to come along.'); } this.dirty(); } V.m.updateMatrixWorld(true); for (const id of B.who) this.sit(id, w => { const S = SEATS[id] || RIDERS[(B.who.filter(q => !SEATS[q]).indexOf(id)) % RIDERS.length]; return w.set(S[0], 0, S[1]).applyMatrix4(V.m.matrixWorld); }, BOATY, V.yaw); }
    if (r) { const q = this.rq = this.village.sites[r.id]; if (q?.m) { this.rp ??= { x: r.x, z: r.z, yaw: r.yaw, v: 0 }; const P = this.rp; [P.x, P.z, P.yaw, P.v] = glide(q, r, P.x, P.z, P.yaw, P.v); R.q = q; R.p.x = P.x; R.p.z = P.z; R.yaw = P.yaw; R.leaving = r.leaving; R.homing = r.homing; R.school.x = r.sx; R.school.z = r.sz; q.hold = { n: r.n ? { fish: r.n } : {}, l: q.hold?.l || [] }; const y = .035 * Math.sin(t * 1.15) + .02 * Math.sin(t * 1.9 + 1); q.m.position.set(P.x, y, P.z); q.m.rotation.set(.018 * Math.sin(t * 1.3), P.yaw, .024 * Math.sin(t * .95 + 2), 'YXZ'); this.sit(r.u, w => w.set(P.x, y, P.z), DECK, null); R.school.update(dt, true, Math.hypot(P.x - R.school.x, P.z - R.school.z) < 190, (x, z, s) => this.fishing.splash(x, z, s, true)); } }
    else if (this.rp) { const q = this.rq; this.rp = null; if (q?.m) { q.m.position.x = q.x; q.m.position.z = q.z; R.lie(q); if (this.on === 'raft') { this.off(...this.village.stand(q, { pos: { x: q.x - Math.sin(q.yaw) * 4, z: q.z - Math.cos(q.yaw) * 4 } })); this.say('Back on the beach'); } } }
    R.on = this.on === 'raft' && !!r; if (this.on) { const s = this.seat(this.on); if (this.on === 'raft') { this.rq ??= this.raftSite; } if (s) { H.path = []; H.pos.x = s.x; H.pos.z = s.z; H.pos.y = H.deck = s.deck; if (!this.fishing.on || this.fishing.ph === 'go') { H.lock = true; H.yaw += wrapA((s.yaw ?? this.rq?.m.rotation.y ?? H.yaw) - H.yaw) * (1 - Math.exp(-dt * 4)); if (H.poseT < 0) H.pose = 'sit'; } } }
  }
  /* somebody on the boat or the raft keeps his place there, however late the news of him is */
  sit(id, at, h, yaw) { const F = this.F, S = id === 'hero' ? F?.to : this.V.puppets?.get(id)?.to; if (!S) return; const w = at(this.w ??= V3()); S.x = w.x; S.z = w.z; S.deck = w.y + h; S.v = 0; S.snap = true; if (yaw != null) S.yaw = yaw; }
  /* the people of the other islands are only made when somebody gets there */
  folk(dt, t) {
    const T = tileAt(this.hero.pos.x, this.hero.pos.z), K = this.keepers, I = this.irons, h = this.hermits; if (T === K.T && !K.making) K.prepare(); if (T === I.T) { if (!I.g) I.build(); if (!I.making) I.prepare(); } if (T && T !== HOME && !h.at(T)) h.prepare(T); const f = this.rts.f; if (T === K.T) { K.g.visible = K.fire.g.visible = true; K.fire.update(dt, t, true); } if (I.fire && T === I.T) I.fire.update(dt, t, true); for (const w of h.list) if (w.hut) { const on = Math.hypot(f.x - w.c.x, f.z - w.c.z) < 260; w.hut.visible = w.fire.g.visible = on; if (on) w.fire.update(dt, t, true); }
  }
  /* after everybody has moved */
  after(dt, t) {
    const H = this.hero, D = this.hunt.duel, F = this.fishing, W = this.share?.want; if (this.job) { const q = this.job; H.yaw += wrapA(Math.atan2(q.x - H.pos.x, q.z - H.pos.z) - H.yaw) * (1 - Math.exp(-dt * 6)); if (q.p >= 1 || this.village.sites[q.id] !== q || D.on || this.V.ph !== 'stay') { const ok = q.p >= 1; this.idle(); if (ok) this.say(`${BUILD[q.k].name}: finished`); } } if (W) { const q = Object.values(this.village.sites).find(q => q.k === W.k && Math.hypot(q.x - W.x, q.z - W.z) < 1.5 && q.p < 1); if (q) { this.share.want = null; this.help(q); } else if ((W.t -= dt) < 0) this.share.want = null; } this.share?.meals.update(dt); this.share?.update(dt); if (this.bench.on && (D.on || this.V.ph !== 'stay')) this.bench.close(); D.update(dt); this.G.update(dt); if (this.G.dirty) { this.G.dirty = false; this.bagHud(); this.dirty(); } this.common(dt, t);
    if (this.goal) { const g = this.goal; g.t += dt; if (Math.hypot(H.pos.x - g.at[0], H.pos.z - g.at[1]) < 1.9) { if (g.on === 'site') { this.goal = null; if (g.q.p < 1) { H.stop(); H.lock = true; H.work = 1; this.job = g.q; this.dirty(); } } else this.climb(g.on); } else if (g.t > 40 || !H.path.length && H.speed < .05 && g.t > 1) { this.goal = null; if (g.t < 40) this.say('No way to get there'); } }
    if (F.on && F.deep) { this.fp ??= { x: this.raft.p.x, z: this.raft.p.z, t: this.tell('halt') }; if (!this.R || Math.hypot(this.raft.p.x - this.fp.x, this.raft.p.z - this.fp.z) > 3.5) { F.stop(); this.say(this.R ? 'The raft is moving. Fish again when it lies still.' : 'Back at the beach'); } } else this.fp = null; F.update(dt, t); if (F.dirty) { F.dirty = false; this.dirty(); }
    if (H.hp <= 0) { this.kt = (this.kt || 0) + dt; H.lock = true; if (this.kt > 1.7) this.V.fade(Math.min(1, (this.kt - 1.7) * 1.4)); if (this.kt > 3) { this.kt = 0; this.V.fade(0); H.hp = 60; H.lock = false; H.pose = null; H.poseT = -1; H.safe = 3; if (tileAt(H.pos.x, H.pos.z) === HOME) { const c = this.V.camp.home, s = [0, 1, 2, 3, 4, 5].map(i => [c[0] + Math.cos(i) * 2.3, c[1] + Math.sin(i) * 2.3]).find(q => walkable(...q)) || [c[0] + 2, c[1]]; H.pos.set(s[0], heightAt(...s), s[1]); } this.rts.follow = true; this.say('Peng patched you up by the fire'); } } else if (H.hp < 100) H.hp = Math.min(100, H.hp + dt * (this.V.camp.within(H.pos, 13) ? 2.5 : .6)); this.carcass(dt, t);
  }
  /* the boar when it is down: on the ground, over the host's shoulders, or above the fire */
  carcass(dt, t) { const y = this.dead, h = this.hunt; if (!y) { if (h.prey.dead) { const b = h.prey; b.limp = b.spit = false; h.spit.visible = false; } return; } const b = this.beast(y.b); if (!b) return; if (!b.dead) { b.state = 'dead'; b.path = []; b.speed = 0; } h.prey = b; h.bearer = this.F?.u; b.root.visible = true; b.fall = Math.min(1, b.fall + dt * 1.7); b.limp = y.s === 2; b.spit = y.s === 3; h.bk = 1; h.bf ??= b.root.matrix.clone(); if (y.s === 1) { b.pos.x = y.x; b.pos.z = y.z; b.yaw = y.y; } h.spit.visible = y.s === 3; if (y.s === 3) { h.spit.position.set(y.x, heightAt(y.x, y.z), y.z); h.spit.rotation.y = y.y; h.spit.scale.setScalar(1); h.spin = (h.spin || 0) + (y.c < 1 ? dt : 0); h.bar.rotation.x = h.spin; b.uCook.value = .08 + .92 * y.c; } b.meshes.fur.visible = y.s !== 3; }

  /* ===== both ===== */
  common(dt, t) {
    this.cool -= dt; for (const o of this.out) if ((o.t += dt) > 1.3) { o.t = 0; this.post(o); } const w = this.blow; if (w && (w.t -= dt) <= 0) { this.blow = null; const d = Math.hypot(w.b.pos.x - this.hero.pos.x, w.b.pos.z - this.hero.pos.z); if (w.k === 'flank') { if (d < MATE.reach + .6 && this.fight && !this.fight.mine) this.strike(w.b, this.hunt.blade === 'axe' ? 2 : 1); } else this.tell('stab', { b: this.id(w.b), n: this.hunt.blade === 'axe' ? 2 : 1 }); }
    const H = this.hero; if (!this.hunt.duel.on && (H.pose === 'stab' || H.pose === 'chop') && H.poseT < 0) { H.pose = null; H.lock = false; } { const k = `${this.on}|${this.fishing.on && this.fishing.ph !== 'go'}|${this.hunt.duel.on}|${this.voyage.state}|${!!this.voyage.calling}|${this.raft.on}|${this.hunt.prey.dead && this.hunt.state}`; if (k !== this.wasNow) { this.wasNow = k; this.V.acc = 9; } } this.running(dt); this.gear.update(dt, t); const s = this.label(), hot = this.side && this.cool > 0; if (s !== this.was || hot !== this.hot) { this.was = s; this.hot = hot; this.dirty(); }
  }
  /* the host's phone, every frame before the hunt */
  update(dt, t) {
    this.common(dt, t); this.share?.update(dt); const F = this.F, f = this.fight; if (F && this.friendJob) this.share?.lend(this.friendJob, dt); if (!F) { if (f) this.release(); return; } const D = this.hunt.duel;
    if (D.on && this.id(D.b) && D.hero === this.hero) { if (!f?.mine) this.fight = { b: D.b, id: this.id(D.b), mine: true, t: 0 }; return; } if (f?.mine) this.fight = null;
    if (f && !f.mine) { const b = f.b, S = F.beast; f.t += dt; if (F.quiet > 7 || f.t > 6 && !S) { this.release(); return; } if (S) { S.age += dt; const l = Math.min(S.age, .25), gx = S.x + Math.sin(S.yaw) * S.v * l, gz = S.z + Math.cos(S.yaw) * S.v * l, k = 1 - Math.exp(-dt * 11); b.pos.x += (gx - b.pos.x) * k; b.pos.z += (gz - b.pos.z) * k; b.yaw += wrapA(S.yaw - b.yaw) * k; b.speed = lerp(b.speed || 0, S.v, k); b.hop = lerp(b.hop || 0, S.hop, k); b.rear = lerp(b.rear || 0, S.rear, k); b.dz = S.s; } b.state = 'duel'; return; }
    const u = this.prey; if (!u || D.on || this.friendBusy) return; for (const b of [this.hunt.boar, this.hunt.sow]) if (b.vic === u && b.root.visible && !b.dead && b.angry && !b.vs) { const d = Math.hypot(u.pos.x - b.pos.x, u.pos.z - b.pos.z); if (b.state === 'charge' && d < 7 || b.state === 'warn' && d < 4.5 || d < 1.6) { this.pass(b); return; } }
  }
  /* ---- in every message ---- */
  gearNow() { const F = this.fishing; if (!F.on || F.ph === 'go' || F.ph === 'off') return 0; const p = F.method === 'net' ? F.web : F.float; return [this.who(F.u), F.method, F.ph, p.visible ? r2(p.position.x) : 0, p.visible ? r2(p.position.y) : 0, p.visible ? r2(p.position.z) : 0, F.method === 'net' ? r2(F.web.scale.x) : F.ph === 'fight' ? r2(F.fight.T) : 0, r2(F.L)]; }
  mine(o) { const f = this.fight, H = this.hero; o.hp = Math.round(H.hp); if (this.on) o.on = this.on; if (this.fishing.on || this.hunt.duel.on || H.hp <= 0 || this.bench.on) o.busy = 1; if (this.job) o.j = this.job.id; const g = this.gearNow(); if (g) o.g = g; if (f?.mine) { const b = f.b; o.fb = [f.id, r2(b.pos.x), r2(b.pos.z), r2(wrapA(b.yaw)), r2(b.speed), b.dz, r2(b.hop || 0), r2(b.rear || 0)]; } return o; }
  all(o) {
    const f = this.fight, V = this.voyage, R = this.raft, h = this.hunt, P = h.prey, g = this.gearNow(); if (g) o.g = g; if (f?.mine) { const b = f.b; o.f = [f.id, r2(b.hop || 0), r2(b.rear || 0)]; } if (P.dead && P.root.visible && this.id(P)) { const s = P.spit ? 3 : P.limp ? 2 : 1; o.y = s === 3 ? [this.id(P), 3, r2(h.spit.position.x), r2(h.spit.position.z), r2(wrapA(h.spit.rotation.y)), r2((P.uCook.value - .08) / .92)] : [this.id(P), s, r2(P.pos.x), r2(P.pos.z), r2(wrapA(P.yaw)), 0]; }
    if (V.state !== 'none') o.b = [V.on ? 1 : 0, r2(V.p.x), r2(V.p.z), r2(wrapA(V.yaw)), r2(V.v || 0), V.port?.T.id || 'home', V.port?.a || 0, V.leaving ? 1 : 0, V.calling ? 1 : 0, V.team().filter(m => V.has(m.u)).map(m => this.who(m.u) || m.id)]; if (R.on) o.r = [R.q.id, r2(R.p.x), r2(R.p.z), r2(wrapA(R.yaw)), r2(R.v || 0), R.leaving ? 1 : 0, R.homing || 0, r2(R.school.x), r2(R.school.z), R.count(R.q), this.who(R.u) || 'kai']; return o;
  }
  took(d) {
    const F = this.F; if (!F) return; this.gear.took(d.g); if (!this.away) { F.u.hp = num(d.hp, 0, 100, 100); this.friendOn = d.on === 'boat' || d.on === 'raft' ? d.on : null; this.friendBusy = !!d.busy; this.friendJob = typeof d.j === 'string' && Object.hasOwn(this.village.sites, d.j) ? d.j : null; const b = d.fb; if (Array.isArray(b) && this.fight && !this.fight.mine && b[0] === this.fight.id) F.beast = { x: num(b[1], -300, 300), z: num(b[2], -300, 300), yaw: num(b[3], -7, 7), v: num(b[4], 0, 20), s: String(b[5]).slice(0, 8), hop: num(b[6], -1, 2), rear: num(b[7], -2, 2), age: 0 }; else if (!b) F.beast = null; return; }
    if (Array.isArray(d.a)) for (const q of d.a) if (/^r[0-2]$/.test(q?.[0])) while (this.rips.L.length < 3) this.rips.L.push(new Ripclaw(this.rips, this.rips.L.length));
    const f = d.f, y = d.y, b = d.b, r = d.r; if (Array.isArray(f) && this.beast(f[0])) { if (!this.fight) this.fight = { b: this.beast(f[0]), id: f[0], mine: false, t: 0 }; const q = this.fight.b; if (!this.fight.mine) { q.hopTo = num(f[1], -1, 2); q.hop = q.hopTo; q.rear = num(f[2], -2, 2); } } else if (this.fight && !this.fight.mine) { this.fight.b.hop = this.fight.b.rear = 0; this.fight = null; }
    this.dead = Array.isArray(y) && this.beast(y[0]) ? { b: y[0], s: y[1] | 0, x: num(y[2], -300, 300), z: num(y[3], -300, 300), y: num(y[4], -7, 7), c: num(y[5], 0, 1) } : null; const old = this.B; this.B = Array.isArray(b) ? { on: !!b[0], x: num(b[1], -900, 900), z: num(b[2], -900, 900), yaw: num(b[3], -7, 7), v: num(b[4], 0, 30), at: String(b[5]), a: num(b[6], -10, 10), leaving: !!b[7], call: !!b[8], who: Array.isArray(b[9]) ? b[9].slice(0, 13).map(String) : [], age: 0 } : null; if (this.B && !old) { this.voyage.p.x = this.B.x; this.voyage.p.z = this.B.z; this.voyage.yaw = this.B.yaw; }
    this.R = Array.isArray(r) ? { id: String(r[0]), x: num(r[1], -300, 300), z: num(r[2], -300, 300), yaw: num(r[3], -7, 7), v: num(r[4], 0, 20), leaving: !!r[5], homing: r[6] | 0, sx: num(r[7], -300, 300), sz: num(r[8], -300, 300), n: num(r[9], 0, 99) | 0, u: String(r[10] || 'kai').slice(0, 20), age: 0 } : null;
  }
  /* a fight and a boat want fresher news */
  get travel() { return this.job || this.on || this.fishing.on || this.raft.on || this.voyage.on || !this.away && this.hunt.prey.dead && this.hunt.state !== 'done'; }
  get quick() { if (this.fight) return 10; const u = this.F?.u, B = this.hunt.boar; if (u && B.root.visible && !B.dead && (B.angry || Math.hypot(B.pos.x - u.pos.x, B.pos.z - u.pos.z) < 20 || Math.hypot(B.pos.x - this.hero.pos.x, B.pos.z - this.hero.pos.z) < 16)) return 7; return 0; }
  hud() { const l = this.label(), b = $('mAct'), off = !l || this.hunt.duel.on || !this.V.on; b.hidden = off; if (!off) { b.textContent = l; b.dataset.on = l === 'Strike' && this.cool <= 0 || l === 'Climb aboard' && !!this.voyage.calling4; b.disabled = l === 'Strike' && this.cool > 0; } $('matebar').hidden = b.hidden && ['mFish', 'mCraft', 'mEat'].every(q => $(q).hidden); }
}

/* the rod, the spear or the net of the other one, with the line and the float */
class FarGear {
  constructor(T) {
    this.T = T; const F = T.fishing, s = F.scene, still = m => { m.castShadow = true; m.frustumCulled = false; m.renderOrder = 2; m.matrixAutoUpdate = false; m.matrix.copy(F.hm); return m; }; const G = F.rod.geometry.clone(); G.attributes.position.array.set(F.rod0); this.rod = still(new THREE.Mesh(G, F.mat)); this.pole = still(new THREE.Mesh(F.pole.geometry, F.mat)); this.float = new THREE.Mesh(F.float.geometry, F.mat); this.web = new THREE.LineSegments(F.web.geometry, F.web.material); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(17 * 3), 3)); this.cord = new THREE.Line(g, new THREE.LineBasicMaterial({ color: '#efe3bd', transparent: true, opacity: .85 })); for (const m of [this.float, this.web, this.cord]) { m.visible = false; m.frustumCulled = false; s.add(m); } this.to = null; this.ph = '';
  }
  took(g) { this.to = Array.isArray(g) ? { id: String(g[0]), m: String(g[1]), ph: String(g[2]), x: num(g[3], -900, 900), y: num(g[4], -20, 60), z: num(g[5], -900, 900), k: num(g[6], 0, 4), L: num(g[7], -5, 60) } : null; if (!this.to) this.off(); }
  off() { this.rod.removeFromParent(); this.pole.removeFromParent(); this.float.visible = this.web.visible = this.cord.visible = false; this.to = null; this.ph = ''; }
  update(dt, t) {
    const S = this.to, u = S && this.T.unit(S.id); if (!u?.h.root.visible) { if (this.rod.parent || this.pole.parent) this.off(); return; } const F = this.T.fishing, h = u.h.bones.handR, m = S.m === 'line' ? this.rod : S.m === 'fspear' ? this.pole : null; for (const q of [this.rod, this.pole]) if (q !== m) q.removeFromParent(); else if (q.parent !== h) h.add(q); const out = !!(S.x || S.z), P = S.m === 'net' ? this.web : this.float, fresh = !P.visible; this.float.visible = out && S.m === 'line'; this.web.visible = out && S.m === 'net'; if (out) { const p = P.position; if (fresh) p.copy(h.getWorldPosition(V3())); p.lerp(this.w ??= V3(), 0); const k = 1 - Math.exp(-dt * 7); p.x += (S.x - p.x) * k; p.y += (S.y - p.y) * k; p.z += (S.z - p.z) * k; if (S.m === 'net') P.scale.setScalar(Math.max(.1, S.k)); }
    if (out && !F.on) { F.L = S.L; if (S.ph !== this.ph && (S.ph === 'wait' || S.ph === 'fight') || S.ph === 'fight' && Math.random() < dt * 3) F.splash(S.x, S.z, S.ph === 'fight' ? .7 : .5, S.ph === this.ph); } this.ph = S.ph; this.cord.visible = this.float.visible; if (!this.cord.visible) return; this.rod.updateWorldMatrix(true, false); const a = this.rod.localToWorld(V3(0, F.rodL, 0)), b = this.float.position, c = this.cord.geometry.attributes.position, sag = S.ph === 'fight' ? .08 : .5; for (let i = 0; i <= 16; i++) { const k = i / 16; c.setXYZ(i, lerp(a.x, b.x, k), Math.max(S.L + .02, lerp(a.y, b.y, k) - Math.sin(k * Math.PI) * sag), lerp(a.z, b.z, k)); } c.needsUpdate = true;
  }
}
