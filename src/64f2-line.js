/* ===== The leader's line: when Hero or Peng is gone, whoever leads can marry again, and their children can lead after them ===== */
const ADULT = 18, LASTCHILD = 48;
class Lineage {
  constructor(o) { Object.assign(this, o); this.scene2 = null; this.hr = -1; }
  get T() { return this.surv.tools; }
  get union() { return this.T.union || null; }
  /* as long as the first Hero and the first Peng live, they have a story of their own */
  get mine() { const T = this.T; return this.surv.on && (!!T.heir.hero || !!T.heir.peng || !!T.gone.peng); }
  get leader() { const H = this.T.heir.hero; return { name: own(NAMES.Hero || 'Hero'), girl: !!H?.girl, kin: H?.kin || [], age: H?.age == null ? 30 : H.age < ADULT ? H.age + (this.day.h - H.at) / YEAR : H.age }; }
  /* the one the leader is married to, if still here */
  get spouse() { const w = this.union?.who; if (!w) return null; const c = { peng: this.peng, kai: this.kai, nalu: this.nalu }[w]; if (c) return c.joined ? { u: c.u, name: own(c.name), girl: !!this.union.girl, age: 30 } : null; const m = this.settlers.find(w); return m ? { u: m.u, name: m.name, girl: m.p.g === 'f', age: this.settlers.age(m), m } : null; }
  /* everybody grown up, not married, and not of the same family */
  get list() {
    const T = this.T, me = this.leader, L = [], kin = new Set(me.kin.map(bare)), F = this.surv.faces(); for (const k of ['peng', 'kai', 'nalu']) { const c = this[k], girl = T.heir[k] ? !!T.heir[k].girl : k === 'peng'; if (!c.joined || c.u.fallen || girl === me.girl || kin.has(bare(c.name)) || k === 'kai' && this.settlers.find('nahe') && !T.heir.kai) continue; L.push({ id: k, name: own(c.name), face: F[k], u: c.u, c, girl, age: 30, ok: !this.voyage.away(c.u), note: this.voyage.away(c.u) ? 'Away from the island' : 'Would be glad to' }); }
    for (const m of this.settlers.helpers) { const girl = m.p.g === 'f', age = this.settlers.age(m), sad = (T.loyal[m.id] ?? 60) < 45; if (girl === me.girl || age < ADULT || kin.has(bare(m.name)) || this.settlers.mate(m)) continue; const late = (girl ? age : me.age) >= LASTCHILD; L.push({ id: m.id, name: m.name, face: m.face, u: m.u, m, girl, age, ok: !sad && !this.voyage.away(m.u), note: sad ? 'Unhappy here. A gift of food may help first' : this.voyage.away(m.u) ? 'Away from the island' : late ? 'A good companion, but too old for children' : 'Would be glad to' }); }
    return L.sort((a, b) => b.ok - a.ok || a.age - b.age);
  }
  /* children who carry the line on */
  get heirs() { return this.family.kids.filter(k => k.line || !k.of); }
  get open() { const H = this.hero; return this.mine && !this.union && !this.scene2 && !this.surv.ended && this.leader.age >= ADULT && this.village.done('hut') && !this.surv.grief && !this.T.fallen.length && H.hp > 0 && !H.fallen && !H.lock && !H.carry && H.deck == null && !this.voyage.away(H) && !this.hunt.threat; }
  choose() {
    if (!this.open) return; const L = this.list, D = $('heir'), e = (t, x, c) => { const q = document.createElement(t); if (x != null) q.textContent = x; if (c) q.className = c; return q; }; D.replaceChildren(e('h2', 'A life together'), e('p', L.length ? `Who should ${this.leader.name} ask?` : 'There is nobody to ask yet. Strangers come by, and there are people on the other islands.')); const w = e('div', null, 'heirs');
    for (const c of L) { const b = e('button'), n = e('span'); if (c.face) { const i = new Image(); i.src = c.face; i.alt = ''; b.append(i); } else b.append(e('i', c.name[0], 'noface')); n.append(e('b', c.name), e('small', c.note)); b.append(n); b.disabled = !c.ok; b.onclick = () => { D.close(); this.ask(c); }; w.append(b); } const row = e('div', null, 'row'), no = e('button', 'Not now'); no.onclick = () => D.close(); row.append(no); D.append(w, row); D.oncancel = null; if (!D.open) D.showModal();
  }
  ask(c) {
    if (!this.open || !c.u) return; const H = this.hero, u = c.u; if (c.m) { this.settlers.free(c.m); this.village.stop(u); this.settlers.drop(c.m); c.m.with = false; c.m.hold = null; c.m.site = null; c.m.fight = true; } else { this.surv.fighter(u, true); c.c.mode = 'fight'; } this.village.stop(H); this.surv.select(); H.stop(); H.lock = true; u.lock = false; u.pose = null; u.stop(); u.run = Math.hypot(u.pos.x - H.pos.x, u.pos.z - H.pos.z) > 12; this.scene2 = { c, ph: 'come', t: 0, re: 0 }; this.rts.td = Math.min(this.rts.td, 9); this.dirty();
  }
  end() { const S = this.scene2, H = this.hero; if (!S) return; const { c } = S, u = c.u; this.scene2 = null; H.lock = u.lock = false; H.work = 0; H.pose = u.pose = null; if (c.m) { c.m.fight = false; c.m.ph = 'idle'; c.m.wait = 3; } else if (c.c.mode === 'fight') { c.c.mode = 'camp'; c.c.tm = 0; } this.dirty(); }
  play(dt) {
    const S = this.scene2, H = this.hero, u = S.c.u, d = Math.hypot(u.pos.x - H.pos.x, u.pos.z - H.pos.z), face = (a, b) => { a.yaw += wrapA(Math.atan2(b.pos.x - a.pos.x, b.pos.z - a.pos.z) - a.yaw) * (1 - Math.exp(-dt * 6)); }; S.t += dt; if (this.hunt.threat || H.fallen || u.fallen || H.poseT >= 0 || S.t > 45) { this.end(); return; } face(H, u);
    if (S.ph === 'come') { if (d < 2) { u.stop(); u.lock = true; S.ph = 'kneel'; S.t = 0; } else if ((S.re -= dt) < 0) { S.re = 1; u.goTo(H.pos.x + (u.pos.x - H.pos.x) / d * 1.35, H.pos.z + (u.pos.z - H.pos.z) / d * 1.35); } return; }
    face(u, H); if (S.ph === 'kneel') { H.work = 1; if (S.t > 3) { H.work = 0; S.ph = 'yes'; S.t = 0; H.pose = u.pose = 'wave'; } return; } if (S.t > 2.4) { const c = S.c; this.end(); this.marry(c.id, c.name, c.girl); }
  }
  marry(who, name, girl) { this.T.union = { who, name, girl: girl ? 1 : 0, since: +this.day.h.toFixed(2) }; if (this.T.loyal[who] != null) this.T.loyal[who] = 95; this.banner(`${this.leader.name} and ${name} are married`, 'The tribe sings by the fire tonight. Perhaps there will be a child before long.'); this.keep(); this.dirty(); }
  /* somebody has died, or gone */
  lost(id, lead) { const T = this.T; if (this.scene2 && (lead || (this.scene2.c.id === id))) this.end(); if (T.unborn && (T.unborn.mom === id || lead && T.unborn.mom === 'hero')) T.unborn = null; if (lead || T.union?.who === id) T.union = null; }
  /* what a new leader brings along: a wife or a husband, the family they come from */
  before(h) { const S = this.settlers, F = this.family, o = h.m ? S.partner(h.m) : h.k === 'kai' && !this.T.heir.kai ? S.find('nahe') : null; return { mate: o && { id: o.id, name: o.name, girl: o.p.g === 'f' }, kin: h.kid ? (h.kid.of ? h.kid.of.split(' and ') : ['Hero', 'Peng']).map(bare) : [], age: +(h.kid ? F.age(h.kid) : h.m ? S.age(h.m) : 30).toFixed(2) }; }
  after(h, B) { const T = this.T, F = this.family; Object.assign(T.heir.hero, { kin: B.kin, age: B.age, at: +this.day.h.toFixed(2) }); T.union = B.mate ? { who: B.mate.id, name: B.mate.name, girl: B.mate.girl ? 1 : 0, since: +this.day.h.toFixed(2) } : null; if (T.unborn && T.unborn.mom === (h.m ? h.m.id : h.k)) T.unborn.mom = 'hero'; if (h.k === 'peng' && F.due) { T.unborn = { due: F.due, of: `${own('Hero')} and ${own('Peng')}`, mom: 'hero' }; F.due = 0; } }
  /* the children of the first two keep their names, whoever leads now */
  settle() { const T = this.T, back = this.peng.joined && !T.heir.peng; if (back && !T.heir.hero) return; for (const k of this.family.kids) if (!k.of) { if (back) k.back = 1; /* Peng still carries hers */ k.of = `${own('Hero')} and ${own('Peng')}`; k.line = 1; } }
  update(dt) {
    if (!this.surv.on || dt <= 0) return; this.settle(); if (this.scene2) this.play(dt); const T = this.T, now = this.day.h, U = T.unborn; if (U && now >= U.due && this.day.asleep == null && !this.hunt.threat && !$('heir').open) { T.unborn = null; const g = Math.random() < .5, used = new Set([...this.family.kids.map(k => k.name), ...this.settlers.list.map(m => m.name)]), L = (g ? GIRLS : BOYS).filter(n => !used.has(n)), name = L[Math.random() * L.length | 0] || (g ? 'Little Star' : 'Little Hawk'), k = this.family.add({ name, girl: g, born: now, of: U.of, line: 1 }); this.banner(g ? 'It’s a girl!' : 'It’s a boy!', `Child of ${U.of}. One day ${g ? 'she' : 'he'} may lead the tribe.`); this.keep(); this.dirty(); this.family.naming?.(k); return; }
    const h = Math.floor(now); if (h === this.hr) return; this.hr = h; const H = this.day.hour, u = T.union, s = this.spouse; if (u && !s) { T.union = null; return; } if (!u || U || H < 6 || H > 12 || this.day.asleep != null || this.surv.grief) return; const me = this.leader, mom = me.girl ? me : s, dad = me.girl ? s : me; if (!mom.girl || mom.age >= LASTCHILD) return;
    const of = `${own(dad.name)} and ${own(mom.name)}`, K = this.family.kids.filter(k => k.of && bare(k.of) === bare(of)); if (K.length >= BROOD || now - u.since < FIRST || K.some(k => this.family.age(k) < 3)) return; if (this.family.room <= 0) { if (!this.full) { this.full = true; this.say(`${me.name} and ${s.name} would like a child, but every bed is taken. Another hut would make room.`); } return; } this.full = false;
    T.unborn = { due: +(now + TERM).toFixed(2), of, mom: me.girl ? 'hero' : u.who }; this.banner(`${mom.name} is expecting a child`, 'The baby will be here in three days.'); this.keep(); this.dirty();
  }
}
