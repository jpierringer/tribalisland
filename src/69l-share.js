/* ===== One tribe, one store. The host's phone keeps the count. The visitor's phone changes its own copy at once and sends only the difference, so whatever anybody uses, makes or brings in is right on both ===== */
const SHARE = { n: ['hooks', 'tent', 'canteen', 'rug'], b: ['line', 'fspear', 'sling', 'torch', 'cloak', 'mail', 'glass', 'bigsail'], built: ['pen', 'hut', 'cellar', 'fire', 'wall', 'sundial', 'raft'] };
class Share {
  constructor(mate, o) {
    Object.assign(this, o); this.m = mate; mate.share = this; const T = this.tools, B = this.bench; this.t = 0; this.last = ''; this.used = 0; this.u = 0; this.pend = []; if (!mate.away) return;
    /* the visitor's side */
    T.pending = null; T.pots ??= []; this.carry = T.carry || null; this.blade0 = T.knife; const V = this.village; this.seen = this.read(); B.onMade = k => this.made(k); V.place = g => this.place(g);
    const M = this.meals; M.members = () => [this.hero]; M.on = () => true; M.busy = u => u.pose === 'knock' || mate.hunt.duel.on || mate.fishing.on; this.hero.fed = 85; this.hero.wet = 100; this.hero.sip = 0; NAMES.Hero = mate.V.me.name; mate.G.name = NAMES.Hero;
  }
  /* everything that can be counted: s stock, f what is bad in it, n gear by number, b gear there is or is not, p spares, t the net */
  read() { const T = this.tools, o = {}, put = (k, v) => { v = Math.round(+v || 0); if (v) o[k] = v; }; for (const k in KIND) { put('s.' + k, this.stock[k]); put('f.' + k, T.foul?.[k]); } for (const k of SHARE.n) put('n.' + k, T[k]); for (const k of SHARE.b) put('b.' + k, T[k] ? 1 : 0); for (const k in RECIPE) put('p.' + k, T.spare?.[k]); put('t.net', T.net?.hp); return o; }
  set(id, v) {
    const T = this.tools, k = id.slice(2); v = Math.max(0, v); switch (id[0]) {
      case 's': if (v) this.stock[k] = v; else if (k in this.stock) this.stock[k] = 0; break; case 'f': if (v) (T.foul ??= {})[k] = v; else if (T.foul) delete T.foul[k]; break; case 'n': if (v || T[k]) T[k] = v; if (k === 'hooks' && !v && T.bait !== 'grub') T.bait = 'grub'; break; case 'b': if (!!T[k] !== !!v) T[k] = v ? true : null; break; case 'p': if (v) (T.spare ??= {})[k] = v; else if (T.spare) delete T.spare[k]; break; case 't': T.net = v ? { ...T.net, hp: Math.min(3, v) } : null;
    }
  }
  known(id) { const k = id.slice(2); return /^[sf]\./.test(id) ? Object.hasOwn(KIND, k) : /^n\./.test(id) ? SHARE.n.includes(k) : /^b\./.test(id) ? SHARE.b.includes(k) : /^p\./.test(id) ? Object.hasOwn(RECIPE, k) : id === 't.net'; }
  /* ---- the visitor's phone ---- */
  /* what changed here since the last look goes over */
  flush() { const now = this.read(), d = {}; let any = false; for (const k of new Set([...Object.keys(now), ...Object.keys(this.seen)])) { const v = (now[k] || 0) - (this.seen[k] || 0); if (v) { d[k] = v; any = true; } } if (!any) return; this.seen = now; this.pend.push({ n: ++this.u, d }); this.m.tell('use', { n: this.u, d }); }
  on_store(m) {
    if (!this.m.away || !m.v || typeof m.v !== 'object') return; this.flush(); this.pend = this.pend.filter(q => q.n > num(m.u, 0, 1e9)); const want = {}; for (const k in m.v) if (this.known(k)) want[k] = Math.round(num(m.v[k], 0, 9999)); for (const q of this.pend) for (const k in q.d) want[k] = Math.max(0, (want[k] || 0) + q.d[k]);
    for (const k of new Set([...Object.keys(want), ...Object.keys(this.seen)])) if ((want[k] || 0) !== (this.seen[k] || 0)) this.set(k, want[k] || 0); this.carry = this.tools.carry = ['basket', 'satchel'].includes(m.c) ? m.c : null; this.axe(); this.seen = this.read(); if (Array.isArray(m.p)) { this.tools.pots = m.p.slice(0, 40).filter(q => Array.isArray(q?.R) && Array.isArray(q?.I)); this.setPots(); } this.dirty();
  }
  /* a spare axe of the tribe is his to carry */
  axe() { const T = this.tools, on = !!this.mine || T.spare?.axe > 0; if (on && !T.axe) T.axe = this.mine || { q: .85, p: Array.from({ length: 27 }, (_, i) => { const x = -110 + i * 9, w = x < 0 ? 38 : 38 + (x / 124) ** 2 * 60; return [x, Math.round(-w), Math.round(w)]; }) }; if (!on) T.axe = null; T.armed = T.axe ? 'axe' : 'knife'; }
  /* a thing is finished on the visitor's bench: it belongs to the tribe */
  made(k) {
    const T = this.tools; if (k === 'knife' || k === 'axe') { const b = this.bench.blade, had = k === 'knife' ? this.blade0 : this.had; if (had && T.spare?.[k] > 0 && !--T.spare[k]) delete T.spare[k]; if (k === 'knife') T.knife = this.blade0; else { this.mine = { q: b.q, p: b.p }; T.axe = this.mine; T.armed = 'axe'; } this.flush(); this.m.tell('blade', { a: k, q: b.q, p: b.p }); }
    else if (k === 'satchel' || k === 'basket') { if (this.carry && T.spare?.[this.carry] > 0 && !--T.spare[this.carry]) delete T.spare[this.carry]; T.carry = this.carry; this.flush(); this.m.tell('carry', { a: k }); } else if (k === 'pot') { const p = T.pots.pop(); this.flush(); if (p) this.m.tell('pot', { p }); } else { this.flush(); if (k) this.m.tell('made', { a: k }); }
    this.had = T.axe; this.dirty();
  }
  /* the ground is chosen here, and checked and paid for on the host's phone */
  place(g) { const V = this.village; V.aim(g); if (!V.cur) return; if (V.cur.why) { V.say(V.cur.why); return; } const k = V.placing, { x, z, yaw } = V.cur; V.cancel(); if (!V.has(BUILD[k].need)) return; this.flush(); this.want = { k, x, z, t: 12 }; this.m.tell('build', { a: k, x: r2(x), z: r2(z), y: r2(yaw ?? V.yaw(k, x, z)) }); }
  /* ---- the host's phone ---- */
  get who() { return this.m.F?.name || 'Your friend'; }
  fresh() { this.used = 0; this.last = ''; this.pots = ''; }
  on_use(m) { if (this.m.away || !m.d) return; const now = this.read(); for (const k in m.d) if (this.known(k)) this.set(k, (now[k] || 0) + Math.round(num(m.d[k], -99, 99))); this.used = num(m.n, 0, 1e9); this.last = ''; this.t = 0; this.keep(); this.dirty(); }
  blade(m) { const p = Array.isArray(m.p) && m.p.length >= 8 && m.p.length < 60 ? m.p.map(q => [num(q?.[0], -400, 400), num(q?.[1], -300, 300), num(q?.[2], -300, 300)].map(Math.round)) : null; return p && { q: num(m.q, .3, 1, .7), p }; }
  on_blade(m) { const T = this.tools, k = m.a === 'axe' ? 'axe' : 'knife', b = this.blade(m); if (this.m.away || !b) return; const old = T[k]; if (old) { (T.spare ??= {})[k] = (T.spare[k] || 0) + 1; } if (!old || b.q > old.q) T[k] = b; this.told(k); }
  on_carry(m) { const T = this.tools, k = m.a === 'basket' ? 'basket' : 'satchel'; if (this.m.away) return; if (T.carry) { const S = T.spare ??= {}; S[T.carry] = (S[T.carry] || 0) + 1; } T.carry = k; this.told(k); }
  on_pot(m) { if (this.m.away || !m.p) return; try { const q = m.p, f = a => Array.from({ length: 29 }, (_, i) => Math.round(num(a?.[i], 0, 600))), p = { R: f(q.R), I: f(q.I), h: num(q.h, .05, 4, 1), fy: num(q.fy, 0, 1, .1), s: num(q.s, -1e6, 1e6) }; Object.assign(p, potName(potLoad(p))); (this.tools.pots ??= []).push(p); this.setPots(); this.told('pot'); } catch (e) { console.error(e); } }
  on_made(m) { if (!this.m.away && Object.hasOwn(RECIPE, m.a)) this.told(m.a, true); }
  told(k, quiet) { this.last = ''; this.made0(k); this.keep(); this.dirty(); this.m.say(`${this.who} made: ${RECIPE[k].name}`); }
  on_build(m) {
    const V = this.village, k = String(m.a); if (this.m.away || !SHARE.built.includes(k)) return; let x = num(m.x, -300, 300), z = num(m.z, -300, 300), yaw = num(m.y, -9, 9), why = ''; if (k === 'raft') { const s = V.raft.snap({ x, z }); why = s ? s.why : 'No beach there'; if (s) { x = s.x; z = s.z; yaw = s.yaw ?? yaw; } } else why = V.problem(k, x, z); const n = BUILD[k].need; if (!why && !V.has(n)) why = 'Not enough in the store any more'; if (why) { this.m.tell('say', { t: why }); return; }
    for (const q in n) this.stock[q] -= n[q]; const q = V.raise(k, x, z, yaw, .001); this.keep(); if (k !== 'raft') V.work(q, V.here().filter(u => u !== this.hero)); this.m.tell('site', { i: q.id }); this.m.say(`${this.who} starts to build: ${BUILD[k].name}`); this.dirty();
  }
  on_site() { this.V.acc = 9; }
  get V() { return this.m.V; }
  /* the friend lends a hand at a building */
  lend(id, dt) { const V = this.village, q = V.sites[id], u = this.m.F?.u; if (!q || q.p >= 1 || !u || Math.hypot(u.pos.x - q.x, u.pos.z - q.z) > q.c.r + 3) return; const others = [...V.jobs.values()].some(j => j.q === q && j.kind === 'build'); q.p = Math.min(others ? .999 : 1, q.p + dt / BUILD[q.k].time); V.show(q); if (q.p >= 1) V.finish(q); }
  update(dt) {
    if ((this.t -= dt) > 0) return; this.t = .3; if (this.m.away) { this.flush(); return; } if (!this.m.F) return; const v = this.read(), c = this.tools.carry || '', s = JSON.stringify([v, c]), ps = JSON.stringify(this.tools.pots || []); if (s === this.last && ps === this.pots) return; const o = { v, c, u: this.used }; if (ps !== this.pots) o.p = JSON.parse(ps).slice(0, 40); this.last = s; this.pots = ps; this.m.tell('store', o);
  }
}
