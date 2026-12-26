/* ===== Skills: what one person knows and another can learn. Everybody brings something, every island teaches something, and at home it is passed on ===== */
/* icon, name, what it is good for, who has it by nature, and the island where it can be learned */
const ARTS = {
  hunt: { icon: 'knife', name: 'Hunting', t: 'Stands up to a wild beast, and gets hurt less when it attacks.', of: ['hero'] },
  plants: { icon: 'berry', name: 'Plants and clay', t: 'Gathers twice as much food, and knows Peng’s secrets of leaf and clay.', of: ['peng', 'suli'] },
  sea: { icon: 'midfish', name: 'Fishing', t: 'Catches fish in half the time, and knows the deep water.', of: ['kai', 'tano'], isle: 'face' },
  stars: { icon: 'bigsail', name: 'Sailing', t: 'Reads wind and stars. With a second sailor aboard, the boat is a fifth faster.', of: ['nalu'] },
  cloth: { icon: 'cloth', name: 'Barkcloth', t: 'Beats bark into fine cloth, as daily work or at the workbench.', of: ['imi', 'nahe'], isle: 'face' },
  carve: { icon: 'figure', name: 'Carving', t: 'Carves small figures that other tribes love to trade for.', of: ['raro', 'keli'], isle: 'face' },
  heal: { icon: 'herb', name: 'Healing', t: 'Finds healing herbs. Everyone at camp recovers faster.', of: ['yuna', 'sefa'], isle: 'face' },
  wood: { icon: 'stick', name: 'Woodcraft', t: 'Brings home twice as much wood and reed.', of: ['boro'], isle: 'face' },
  smoke: { icon: 'smokefish', name: 'Smoking', t: 'Smokes fish and meat over the fire as daily work.', of: ['lea'], isle: 'face' },
  dive: { icon: 'pearl', name: 'Pearl diving', t: 'Dives for river pearls. Nothing is worth more in trade.', of: ['sina'], isle: 'ring' },
  ember: { icon: 'fire', name: 'Fire and glass', t: 'Blades cut a quarter deeper, torches burn half again as long, and fires need half the wood.', of: ['kahu'], isle: 'fire' },
  birds: { icon: 'feather', name: 'Cliff climbing', t: 'Climbs for eggs and feathers, as daily work.', of: ['rua'], isle: 'bird' },
  glave: { icon: 'glave', name: 'Glave riding', t: 'Tames wild glaves with patience and berries, and rides them.', of: ['wenna'], isle: 'iron' },
  smith: { icon: 'anvil', name: 'Smithing', t: 'Melts ore into iron at a forge, and hammers it into tools and weapons.', of: ['gorm'], isle: 'iron' },
};
/* work that only somebody who learned it can do, and what each kind of work gains from a skill */
const JOBART = { cloth: 'cloth', carve: 'carve', herb: 'heal', smoke: 'smoke', dive: 'dive', nest: 'birds' }, GOODAT = { ...JOBART, wood: 'wood', food: 'plants', stone: 'carve', fish: 'sea' }, MASTERS = { peng: 'plants', kai: 'sea', nalu: 'stars' };
const LESSON = 13, SCHOOL = 24; // seconds with a teacher abroad, hours at home beside the daily work
class Arts {
  constructor(o) { Object.assign(this, o); this.lesson = null; this.t = 0; this.for = null; this.ask = null; this.d = $('arts'); $('artsx').onclick = () => this.d.close(); this.d.addEventListener('click', e => { if (e.target === this.d) this.d.close(); }); this.d.addEventListener('close', () => { this.for = this.ask = null; }); }
  get s() { return this.tools.arts ??= {}; }
  get study() { return this.tools.study ??= []; }
  knows(id) { return Object.keys(ARTS).filter(k => this.know(id, k)); }
  know(id, k) { return !!id && (ARTS[k].of.includes(id) || !!this.s[id]?.includes(k)); }
  /* everyone old enough: Hero, his crew, and the people in the huts */
  people() { return this.folk().filter(m => !m.id.startsWith('kid') && !m.id.startsWith('dog') && !(m.id.startsWith('f:') && (!this.settlers.works(m.kid) || m.kid.state !== 'home'))).map(m => ({ id: m.id.replace(/^f:/, ''), name: m.name, u: m.u, face: m.face, away: !!m.u && this.voyage.away(m.u) })).filter(m => !m.u?.fallen); }
  has(k) { return this.people().some(m => this.know(m.id, k)); }
  good(id, job) { return !!GOODAT[job] && this.know(id, GOODAT[job]); }
  crew(k) { return ['hero', 'peng', 'kai', 'nalu'].some(id => this.know(id, k) && this.people().some(m => m.id === id)); }
  add(id, k) { if (this.know(id, k)) return; (this.s[id] ??= []).push(k); this.keep(); this.dirty(); }
  /* the heir takes along what he knows */
  move(a, b) { for (const k of this.knows(a)) this.add(b, k); }
  /* ---- at home: beside the daily work, in a day ---- */
  teachers(k) { return this.people().filter(m => !m.away && this.know(m.id, k)); }
  pupils(k) { return this.people().filter(m => !m.away && !this.know(m.id, k)); }
  begin(id, k) { const A = this.people(), p = A.find(m => m.id === id), q = this.teachers(k)[0]; if (!p || !q) return; const L = this.study, i = L.findIndex(s => s.id === id); if (i >= 0) L.splice(i, 1); L.push({ id, k, from: q.id, till: this.day.h + SCHOOL }); this.say(`${q.name} teaches ${p.name}: ${ARTS[k].name.toLowerCase()}. It takes a day, beside the work.`); this.keep(); this.dirty(); }
  /* ---- abroad: a short lesson, face to face ---- */
  offer(w, k, ok, why) { const A = ARTS[k]; return [ok ? `Learn: ${A.name.toLowerCase()}` : `Learn: ${A.name.toLowerCase()} (${why})`, ok, () => { this.pick = { w, k }; this.dirty(); }]; }
  choice(w) { const q = this.pick; if (!q || q.w !== w) return null; const A = ARTS[q.k], L = this.voyage.team().filter(m => !m.rider && m.u.deck == null && Math.hypot(m.u.pos.x - w.u.pos.x, m.u.pos.z - w.u.pos.z) < 60); return { h: A.name, p: `${A.t} Whoever learns it can teach the others at home. Who learns from ${w.p.name}?`, a: [...L.map(m => [this.know(m.id, q.k) ? `${m.name} knows it already` : m.name, !this.know(m.id, q.k), () => this.start(w, m, q.k)]), ['Not now', true, () => { this.pick = null; this.dirty(); }]] }; }
  start(w, m, k) { this.pick = null; this.shut(); this.ready(m.u); if (m.T) { m.T.rise(); m.T.mode = 'fight'; } const a = Math.atan2(m.u.pos.x - w.u.pos.x, m.u.pos.z - w.u.pos.z); let e = null; for (let i = 0; i < 12 && !e; i++) { const b = a + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .5, x = w.u.pos.x + Math.sin(b) * 1.35, z = w.u.pos.z + Math.cos(b) * 1.35; if (walkable(x, z)) e = [x, z]; } w.u.stop(); w.u.pose = null; w.u.lock = false; w.lesson = true; m.u.lock = false; m.u.pose = null; m.u.run = true; if (e) m.u.goTo(...e); this.lesson = { w, m, k, t: 0, go: 0 }; this.dirty(); }
  done(ok) { const L = this.lesson; if (!L) return; this.lesson = null; const { w, m, k } = L; for (const u of [w.u, m.u]) { u.work = 0; u.lock = false; } w.lesson = false; if (m.T) { m.T.mode = 'follow'; m.T.tm = 0; } if (ok) { this.add(m.id, k); this.banner(`${m.name} has learned something new`, `${ARTS[k].name}. ${ARTS[k].t} At home, open Tribe and Skills to pass it on.`); this.cheer?.(); } this.keep(); this.dirty(); }
  update(dt) {
    const L = this.lesson; if (L) { const { w, m } = L, d = Math.hypot(w.u.pos.x - m.u.pos.x, w.u.pos.z - m.u.pos.z), turn = (a, b) => { a.yaw += wrapA(Math.atan2(b.pos.x - a.pos.x, b.pos.z - a.pos.z) - a.yaw) * (1 - Math.exp(-dt * 6)); }; L.go += dt; if (this.busy() || L.go > 45 && !L.t) this.done(false); else if (L.t || d < 1.9) { m.u.path = []; if (!L.t) { m.u.stop(); m.u.lock = true; } L.t += dt; turn(w.u, m.u); turn(m.u, w.u); const s = L.t % 4.4; w.u.work = s < 2.2 ? 1 : 0; m.u.work = s > 2.4 ? 1 : 0; if (L.t > LESSON) this.done(true); } else if (!m.u.path.length) m.u.goTo(w.u.pos.x, w.u.pos.z); }
    if ((this.t -= dt) > 0) return; this.t = 1; const S = this.study; if (!S.length) return; const A = this.people(); for (const q of [...S]) { const p = A.find(m => m.id === q.id), f = A.find(m => m.id === q.from); if (!p || !f) { S.splice(S.indexOf(q), 1); if (p) this.say(`${p.name} has lost the teacher`); continue; } if (p.away || f.away) { q.till += 1 / HOUR; continue; } if (this.day.h < q.till) continue; S.splice(S.indexOf(q), 1); this.add(q.id, q.k); this.banner(`${p.name} has learned from ${f.name}`, `${ARTS[q.k].name}. ${ARTS[q.k].t}`); this.cheer?.(); }
    if (this.d.open) this.fill();
  }
  get label() { const L = this.lesson; return L && L.t ? { p: L.m.u.pos.clone().lerp(L.w.u.pos, .5).add(V3(0, 2.15, 0)), t: `${ARTS[L.k].name}, ${Math.min(99, Math.round(L.t / LESSON * 100))}%` } : null; }
  /* ---- the page ---- */
  open(id = null) { this.for = id; this.ask = null; this.fill(); if (!this.d.open) this.d.showModal(); $('artsbody').scrollTop = 0; }
  when(h) { const n = Math.max(0, h - this.day.h); return n < 1.5 ? 'within the hour' : n < 24 ? `in ${Math.round(n)} hours` : 'in a day'; }
  fill() {
    const e = (t, x, c) => { const q = document.createElement(t); if (x != null) q.textContent = x; if (c) q.className = c; return q; }, A = this.people(), me = A.find(m => m.id === this.for), face = m => { if (m.face) { const i = new Image(); i.src = m.face; i.alt = m.name; i.title = m.name; return i; } const s = e('i', m.name[0], 'noface'); s.title = m.name; return s; }, B = $('artsbody'), top = B.scrollTop, rows = [];
    $('artsh').textContent = me ? `What can ${me.name} learn?` : 'Skills'; for (const k in ARTS) { const R = ARTS[k], W = A.filter(m => this.know(m.id, k)), here = this.teachers(k), S = this.study.filter(s => s.k === k), can = this.pupils(k).filter(m => !S.some(s => s.id === m.id)), mine = me && this.know(me.id, k); const r = e('section', null, W.length ? '' : 'far'), i = e('i', null, 'ico'), b = e('div'); i.innerHTML = ICON[R.icon]; b.append(e('h3', R.name), e('p', R.t)); if (W.length) { const f = e('div', null, 'who'); f.append(...W.map(face), e('span', W.length > 3 ? `${W.length} people know it` : W.map(m => m.name).join(' and ') + (W.length > 1 ? ' know it' : ' knows it'))); b.append(f); } else { const T = ISLES.find(q => q.id === R.isle); b.append(e('p', T ? this.voyage.found.has(T.id) ? `${HERMITS.find(h => h.art === k)?.name || WALLFOLK.find(h => R.of.includes(h.id))?.name || 'One of the Keepers'} on ${T.name} can teach it.` : `Somebody over the sea can teach it: ${T.hint.charAt(0).toLowerCase() + T.hint.slice(1)}.` : 'Nobody is left who knows it.', 'where')); }
      for (const s of S) { const p = A.find(m => m.id === s.id), f = A.find(m => m.id === s.from); if (p && f) b.append(e('p', `${p.name} learns it from ${f.name}, ready ${this.when(s.till)}.`, 'now')); } r.append(i, b);
      if (W.length && !mine) { if (!here.length) b.append(e('p', 'Whoever knows it is away. It is taught at home.', 'where')); else if (me) { if (can.some(m => m.id === me.id)) { const g = e('button', `Learn from ${here[0].name}`, 'go'); g.onclick = () => { this.begin(me.id, k); this.fill(); }; b.append(g); } } else if (can.length) { if (this.ask === k) { const c = e('div', null, 'pick'); c.append(...can.map(m => { const g = e('button'); g.append(face(m), e('span', m.name)); g.onclick = () => { this.ask = null; this.begin(m.id, k); this.fill(); }; return g; })); b.append(e('p', 'Who should learn it?', 'now'), c); } else { const g = e('button', 'Teach someone', 'go'); g.onclick = () => { this.ask = k; this.fill(); }; b.append(g); } } }
      rows.push([mine ? 2 : W.length ? here.length && can.length ? 0 : 1 : 3, r]); } rows.sort((a, b) => a[0] - b[0]); B.replaceChildren(e('p', 'One person teaches another at home. It takes a day, beside the daily work. New skills come from the people of other islands.', 'lead'), ...rows.map(r => r[1])); B.scrollTop = top;
  }
}

/* ===== One teacher on each of the empty islands. They like it quiet, but not too quiet ===== */
const HERMITS = [
  { id: 'sina', isle: 'ring', name: 'Sina', g: 'f', age: 61, k: .96, hair: 'white', wear: 'shell', who: 'who dives for pearls', art: 'dive', goods: { pearl: 2, coco: 4, seaweed: 4 }, likes: ['smoked', 'smokefish', 'cloth'], first: '“A boat! Sit, sit. Mind the crabs. I am Sina. The lagoon gives me pearls, but it never talks back.”', say: '“You hold your breath, and then you hold it a little longer. That is all there is to it.”' },
  { id: 'kahu', isle: 'fire', name: 'Kahu', g: 'm', age: 52, k: 1.05, hair: 'black', wear: 'band', who: 'who keeps the fire', art: 'ember', goods: { obsid: 4, flint: 4 }, likes: ['banana', 'coco', 'midfish', 'leather'], first: '“You climb well, for people who smell of fish. I am Kahu. The mountain makes the glass. I only pick it up.”', say: '“Fire is a hungry friend. Feed it little and often.”' },
  { id: 'rua', isle: 'bird', name: 'Rua', g: 'm', age: 26, k: .98, hair: 'dark', wear: 'crest', who: 'who climbs with the birds', art: 'birds', goods: { egg: 5, feather: 6 }, likes: ['rope', 'berry', 'obsid'], first: '“Don’t look down. I never do. I am Rua. The birds were here first, so we ask them nicely.”', say: '“Three points on the rock. Always three. The fourth is for the egg.”' },
];
class Hermits {
  constructor(o) { Object.assign(this, o); this.list = []; this.open = null; this.want = null; this.t = 0; }
  st(p) { return (this.tools.hermits ??= {})[p.id] ??= { met: 0, trust: 0, goods: { ...p.goods }, day: 0 }; }
  at(T) { return this.list.find(w => w.T === T); }
  /* a lean-to and a fire near the spring, made when somebody first comes to the island */
  async prepare(T) {
    const p = HERMITS.find(h => h.isle === T.id); if (!p || this.at(T)) return; const b = this.springs.at(T); if (!b) return; const w = { p, T, hermit: true, wait: 2 }; this.list.push(w); let c = null; const flat = (x, z, r) => { const y = heightAt(x, z); for (let i = 0; i < 8; i++) { const X = x + Math.cos(i * .785) * r, Z = z + Math.sin(i * .785) * r; if (Math.abs(heightAt(X, Z) - y) > .65 || waterDepth(X, Z) > -.12) return false; } return COLLIDERS.every(q => Math.hypot(q.x - x, q.z - z) > q.r + r * .8); };
    for (let i = 0; i < 260 && !c; i++) { const a = i * 2.39996, d = 7.5 + Math.sqrt(i) * 1.1, x = b.x + Math.cos(a) * d, z = b.z + Math.sin(a) * d; if (tileAt(x, z) !== T || !flat(x, z, 1.5)) continue; const y = Math.atan2(b.x - x, b.z - z); for (const s of [Math.PI, 2.3, -2.3]) { const hx = x + Math.sin(y + s) * 3, hz = z + Math.cos(y + s) * 3; if (flat(hx, hz, 1.6) && canReach({ x: b.x + Math.sin(b.yaw) * 2.6, z: b.z + Math.cos(b.yaw) * 2.6 }, { x: x + 1.4 * Math.sin(y), z: z + 1.4 * Math.cos(y) })) { c = { x, z, hx, hz, yaw: Math.atan2(x - hx, z - hz) }; break; } } }
    if (!c) { this.list.splice(this.list.indexOf(w), 1); return; } w.c = c; const m = w.hut = new THREE.Mesh(tentGeo(), this.mat); m.position.set(c.hx, heightAt(c.hx, c.hz), c.hz); m.rotation.y = c.yaw; m.scale.setScalar(1.12); m.castShadow = m.receiveShadow = true; this.scene.add(m); w.fire = new Campfire(this.scene); this.scene.remove(w.fire.light, w.fire.ghost); w.fire.at(c.x, c.z); w.fire.g.visible = true; w.fire.lit = 1; w.fire.g.scale.setScalar(.85); setSolid({ x: c.hx, z: c.hz, r: 1.45 }, true); setSolid({ x: c.x, z: c.z, r: .55 }, true); bareGround(c.x, c.z, 1.8, 1.8, true); bareGround(c.hx, c.hz, 1.8, 1.8, true); this.flora.clear(c.x, c.z, 1.8); this.flora.clear(c.hx, c.hz, 2);
    const h = await this.kin.body(p), u = new HeroController(h, c.x + Math.sin(c.yaw) * 1.5, c.z + Math.cos(c.yaw) * 1.5); u.main = false; u.run = false; w.h = h; w.u = u; w.name = p.name;
  }
  d(w) { return Math.hypot(w.u.pos.x - this.hero.pos.x, w.u.pos.z - this.hero.pos.z); }
  get close() { if (this.hero.lock || this.hero.deck != null || this.arts.lesson) return null; return this.list.find(w => w.u && this.d(w) < 5) || null; }
  talk(w) { this.open = w; this.want = null; this.hero.stop(); w.u.stop(); this.daily(w); const s = this.st(w.p); if (!s.met) { s.met = this.day.n || 1; this.keep(); } this.dirty(); }
  go(w) { if (this.d(w) < 3.2) this.talk(w); else { this.want = w; this.hero.goTo(w.u.pos.x, w.u.pos.z); } }
  hit(o, d) { for (const w of this.list) { if (!w.u) continue; const v = w.u.pos.clone().add(V3(0, .9, 0)).sub(o); if (v.sub(d.clone().multiplyScalar(v.dot(d))).length() < .7 + this.rts.d * .008) return w; } return null; }
  daily(w) { const s = this.st(w.p); if (s.day === this.day.n) return; s.day = this.day.n; for (const k in w.p.goods) s.goods[k] = Math.max(s.goods[k] || 0, w.p.goods[k]); }
  /* the scales ask these: one person, their goods, and what they are fond of */
  shop(w) { const H = this, s = this.st(w.p), T = w.T, bags = () => [H.voyage.hold, ...H.voyage.team().filter(m => tileAt(m.u.pos.x, m.u.pos.z) === T).map(m => H.GG(m.u).bag)]; return {
    title: `Trade with ${w.p.name}`, goods: s.goods, likes: w.p.likes, s, mood: s.trust >= 25 ? 'A good friend' : s.trust >= 8 ? 'Friendly' : 'Curious about you', get rate() { return (s.trust >= 25 ? .8 : 1) * (H.tools.cloak ? .85 : 1); }, daily: () => H.daily(w), have: k => bags().reduce((a, b) => a + (b[k] || 0), 0), dirty: () => H.dirty(),
    deal(theirs, mine, val) { let a = 0, b = 0; for (const k in theirs) { a += WORTH[k] * theirs[k]; s.goods[k] -= theirs[k]; H.voyage.hold[k] = (H.voyage.hold[k] || 0) + theirs[k]; } for (const k in mine) { b += val(k) * mine[k]; let n = mine[k]; for (const q of bags()) while (n > 0 && q[k] > 0) { if (!--q[k]) delete q[k]; n--; } } s.trust = Math.min(60, s.trust + (a ? 3 : 0) + Math.max(0, Math.min(20, (b - a * this.rate) * (a ? 1 : 1.5)))); w.u.pose = 'wave'; w.pt = 1.8; H.say(a ? `${w.p.name} nods. “A good trade.”` : `${w.p.name} beams. “For me? Come, I will show you something.”`); H.keep(); H.dirty(); } }; }
  info() { const w = this.open; if (!w) return null; const c = this.arts.choice(w); if (c) return c; const p = w.p, s = this.st(p), fresh = s.met === this.day.n && s.trust < 1, ok = s.trust >= 6; return { h: `${p.name}, ${p.who}`, p: (fresh ? p.first : p.say) + (ok ? '' : ` ${p.g === 'f' ? 'She' : 'He'} would teach a friend. A gift is a good start.`), a: [['Trade, or give something', true, () => { this.open = null; this.dirty(); this.bar.show(this.shop(w)); }], this.arts.offer(w, p.art, ok, 'bring a gift first')] }; }
  update(dt, t) {
    if ((this.t -= dt) < 0) { this.t = 1; const V = this.voyage, T = V.state !== 'none' && (V.on ? V.goal?.T : V.at) || null, L = [T, tileAt(this.hero.pos.x, this.hero.pos.z)]; for (const q of L) if (q && q !== HOME && !this.at(q) && !(V.on && Math.hypot(V.p.x - q.x, V.p.z - q.z) > 260)) this.prepare(q); }
    for (const w of this.list) {
      if (!w.u) continue; const u = w.u, c = w.c, far = Math.hypot(this.rts.f.x - c.x, this.rts.f.z - c.z), on = far < 170; w.h.root.visible = on; w.hut.visible = w.fire.g.visible = far < 260; if (!on) continue; w.fire.update(dt, t, true); const d = this.d(w), s = this.st(w.p);
      if (this.open === w && d > 9) { this.open = null; this.dirty(); } if (this.want === w) { if (d < 2.8) { this.hero.stop(); this.talk(w); } else if (!this.hero.path.length) this.want = null; } if (w.pt > 0 && (w.pt -= dt) <= 0 && u.pose === 'wave') u.pose = null;
      /* guests! Whoever has not met them yet walks down to the beach to have a look */
      if (!s.met && !w.lesson && tileAt(this.hero.pos.x, this.hero.pos.z) === w.T && this.hero.deck == null && !this.voyage.calling && !this.away?.()) { w.see = (w.see || 0) + dt; if (w.see > 1.5 && this.open !== w) { if (!w.come) { w.come = 1; u.pose = null; u.lock = false; w.sit = false; const n = Math.round(d); this.say(`Smoke, ${n} steps from here. Somebody comes down to meet you!`); } w.wait = 3; if (d > 4.9) { if ((w.re = (w.re || 0) - dt) < 0 && u.pose !== 'wave') { w.re = .6; u.run = d > 9; const H = this.hero.pos, a = Math.atan2(u.pos.x - H.x, u.pos.z - H.z), x = H.x + Math.sin(a) * 2.6, z = H.z + Math.cos(a) * 2.6; if (!u.goTo(...(walkable(x, z) ? [x, z] : [H.x, H.z]))) w.see = -20; } } else { u.path = []; if (!w.talked && !this.hero.path.length) { w.talked = 1; this.talk(w); } } } }
      if (!s.met && d < 16 && !w.hi) { w.hi = 1; u.stop(); u.lock = false; u.pose = 'wave'; w.pt = 1.6; w.wait = 6; this.banner('Somebody lives here', `${w.p.name} waves at you.`); }
      if (w.lesson) { /* the lesson moves them */ } else if (this.open === w || this.want === w || d < 5 && u.pose !== 'wave') { if (u.pose === 'sit') { u.pose = null; u.lock = false; } u.path = []; u.yaw += wrapA(Math.atan2(this.hero.pos.x - u.pos.x, this.hero.pos.z - u.pos.z) - u.yaw) * (1 - Math.exp(-dt * 5)); }
      else if (!u.path.length && (w.wait -= dt) < 0) { u.pose = null; u.lock = false; u.work = 0; if (w.sit) { w.sit = false; w.wait = 5 + Math.random() * 8; const b = this.springs.at(w.T), k = Math.random() < .5; const a = Math.random() * 6.28, q = k ? [b.x + Math.sin(b.yaw) * 2.6, b.z + Math.cos(b.yaw) * 2.6] : [c.x + Math.sin(a) * 5, c.z + Math.cos(a) * 5]; if (walkable(...q)) u.goTo(...q); } else { w.sit = true; w.wait = 16 + Math.random() * 22; for (let i = 0; i < 12; i++) { const a = c.yaw + i * .6, x = c.x + Math.sin(a) * 1.7, z = c.z + Math.cos(a) * 1.7; if (walkable(x, z)) { u.goTo(x, z); break; } } } }
      else if (w.sit && !u.path.length && Math.hypot(u.pos.x - c.x, u.pos.z - c.z) < 2.6 && u.pose !== 'wave') { u.pose = 'sit'; u.lock = true; u.yaw += wrapA(Math.atan2(c.x - u.pos.x, c.z - u.pos.z) - u.yaw) * (1 - Math.exp(-dt * 5)); }
      u.update(dt, KIDWISH.set(0, 0), false);
    }
  }
  /* a sign over whoever lives on this island */
  get sign() { if (this.open || this.hero.deck != null) return null; const w = this.at(tileAt(this.hero.pos.x, this.hero.pos.z)); if (!w?.u || w.lesson) return null; const d = this.d(w); return d < 5.5 ? null : { w, p: w.u.pos.clone().add(V3(0, 2.1, 0)), t: `${this.st(w.p).met ? w.p.name : 'Somebody lives here'}, ${Math.round(d)} steps` }; }
  reset() { for (const w of this.list) { this.scene.remove(w.hut, w.fire.g); if (w.h) this.scene.remove(w.h.root); } this.list = []; this.open = this.want = null; delete this.tools.hermits; }
}
