/* ===== Visits: a friend comes over the sea. The host's phone runs the island; the visitor walks in a copy of it that is thrown away afterwards. What travels between them is where everybody is, and what the two do together (see 69k) ===== */
const VISIT = { hz: 4, still: 1.4, lost: 8, wait: 45, paused: 90, letters: 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', page: 'https://jpierringer.github.io/tribalisland/' };
const EMOTES = [['👋', 'Hello'], ['🫴', 'Come here'], ['👍', 'Good'], ['😄', 'Laugh'], ['❤️', 'Thank you'], ['❗', 'Help']];
const VPOSE = [null, 'build', 'throw', 'dodge', 'knock', 'stab', 'chop', 'sit', 'wave', 'rod', 'haul', 'cast', 'poise', 'jab'];
/* how the visitor looks, on both screens */
const VISITOR = { m: { id: 'visitor-m', g: 'm', age: 30, k: 1.01, hair: 'ash', wear: 'crest' }, f: { id: 'visitor-f', g: 'f', age: 28, k: .98, hair: 'dark', wear: 'shell' } };
const cleanName = s => String(s ?? '').replace(/[\u0000-\u001f<>&"'`\\\u200b-\u200f\u2028-\u202f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 14);
const cleanCode = s => [...String(s ?? '').toUpperCase()].filter(c => VISIT.letters.includes(c)).join('').slice(0, 5);
/* a world that comes from somebody else is only numbers and plain words */
const cleanTree = (v, d = 0) => d > 14 ? null : typeof v === 'string' ? v.replace(/[<>&"`]/g, '').slice(0, 4000) : Array.isArray(v) ? v.slice(0, 20000).map(q => cleanTree(q, d + 1)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([k]) => /^[\w .:-]{1,60}$/.test(k) && k !== '__proto__').map(([k, q]) => [k, cleanTree(q, d + 1)])) : typeof v === 'number' ? isFinite(v) ? v : 0 : typeof v === 'boolean' ? v : null;
const num = (v, a, b, d = 0) => typeof v === 'number' && isFinite(v) ? clamp(v, a, b) : d;
/* what Hero carries stays with Hero: the visitor comes with a spear and nothing else */
const unarmed = s => { for (const k of ['knife', 'axe', 'sword', 'ironaxe', 'ironspear', 'mail', 'cloak', 'sling', 'armed', 'torch', 'charm']) if (s.tools) delete s.tools[k]; return s; };
const squeeze = async s => { const b = new Uint8Array(await new Response(new Blob([s]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()); let r = ''; for (let i = 0; i < b.length; i += 8192) r += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(r); };
const unsqueeze = async s => new Response(new Blob([Uint8Array.from(atob(s), c => c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).text();

/* one line to Supabase Realtime, that mends itself */
class Line {
  constructor(topic, on, state) { this.topic = 'realtime:' + topic; this.on = on; this.state = state; this.ref = 1; this.tries = 0; this.open(); }
  open() {
    if (this.closed) return; let w; try { w = this.w = new WebSocket(CLOUD.url.replace(/^http/, 'ws') + '/realtime/v1/websocket?apikey=' + CLOUD.key + '&vsn=1.0.0'); } catch { this.again(); return; }
    w.onopen = () => { if (w !== this.w) return; this.raw('phx_join', { config: { broadcast: { self: false, ack: false }, presence: { key: '' }, private: false } }, this.jr = String(this.ref++)); clearInterval(this.beat); this.beat = setInterval(() => { if (this.w?.readyState === 1) this.w.send(JSON.stringify({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: String(this.ref++) })); }, 25e3); };
    w.onmessage = m => { if (w !== this.w || this.closed) return; let d; try { d = JSON.parse(m.data); } catch { return; } if (d.topic !== this.topic) return; if (d.event === 'phx_reply' && d.ref === this.jr) { if (d.payload?.status === 'ok') { this.tries = 0; this.ok = true; this.state(true); } else w.close(); } else if (d.event === 'phx_error' || d.event === 'phx_close') w.close(); else if (d.event === 'broadcast' && d.payload) this.on(d.payload.event, d.payload.payload || {}); };
    w.onclose = w.onerror = () => { if (w !== this.w) return; this.w = null; clearInterval(this.beat); if (this.ok) { this.ok = false; this.state(false); } this.again(); };
  }
  again() { if (this.closed) return; clearTimeout(this.re); this.re = setTimeout(() => this.open(), Math.min(8000, 500 * 2 ** this.tries++)); }
  raw(event, payload, ref = null) { if (this.w?.readyState !== 1) return false; this.w.send(JSON.stringify({ topic: this.topic, event, payload, ref, join_ref: this.jr })); return true; }
  send(event, payload) { return this.ok && this.raw('broadcast', { type: 'broadcast', event, payload }); }
  close() { this.closed = true; clearTimeout(this.re); clearInterval(this.beat); const w = this.w; this.w = null; this.ok = false; if (w) setTimeout(() => w.close(), 150); }
}

class Visit {
  /* before anything else is loaded: is this page a visit? Then the friend's island is what the game finds in its store, and the own one is out of reach */
  static world() { try { const v = JSON.parse(sessionStorage.getItem('tribe.visit')); return v && v.code && v.world?.camp ? v : null; } catch { return null; } }
  static forget() { try { sessionStorage.removeItem('tribe.visit'); } catch { /* private mode */ } }
  static note(t) { try { if (t) sessionStorage.setItem('tribe.note', t); else { const n = sessionStorage.getItem('tribe.note'); sessionStorage.removeItem('tribe.note'); return n; } } catch { /* private mode */ } return null; }
  constructor(o) { Object.assign(this, o); this.away = !!this.v; this.friend = null; this.line = null; this.code = this.v?.code || ''; this.acc = 0; this.idle = 0; this.hear = 0; this.says = []; this.boat = null; this.t = 0; if (this.away) { this.id = this.v.id; this.me = this.v.me; this.ph = 'sail'; this.host = this.v.host; } }
  /* somebody else is here, or on the way */
  get on() { return !!this.friend; }
  get open() { return !this.away && !!this.code; }
  /* ---- the island's side ---- */
  start(name) {
    if (this.away || this.line) return; this.me = { name: cleanName(name) || 'Hero' }; this.code = Array.from(crypto.getRandomValues(new Uint8Array(5)), n => VISIT.letters[n % VISIT.letters.length]).join(''); this.line = new Line('tribal-visit-' + this.code, (e, d) => this.asHost(e, d), ok => { this.up = ok; this.changed?.(); });
    this.changed?.();
  }
  stop(quiet) { if (this.away || !this.line) return; if (this.friend || this.seat) this.line.send('bye', { to: 'all' }); this.line.close(); this.line = null; this.code = ''; this.up = false; this.seat = null; if (this.friend) this.sendOff(quiet ? null : `${this.friend.name} sails home`); this.changed?.(); }
  async asHost(e, d) {
    const id = typeof d.id === 'string' ? d.id.slice(0, 40) : ''; if (!id) return; const F = this.friend, mine = F?.id === id;
    if (e === 'hi') {
      const no = why => this.line.send('no', { to: id, why }); if (d.v !== this.ver) { no('version'); return; } if (F && !mine && !F.going || this.seat && this.seat.id !== id && this.t - this.seat.t < 60) { no('full'); return; } if (this.busy()) { no('busy'); return; }
      const name = cleanName(d.name) || 'A friend'; this.seat = { id, t: this.t, name, look: d.look === 'f' ? 'f' : 'm' }; const P = this.port(), w = this.pack(); if (!P) { no('busy'); return; } const z = await squeeze(JSON.stringify(w)); if (z.length > 230e3) { no('big'); return; } this.line?.send('yes', { to: id, host: this.me.name, a: P.a, z }); this.say(`${name} is getting the boat ready`); return;
    }
    if (e === 'bye' && mine) { this.sendOff(`${F.name} sails home`); return; }
    if (e === 'here' || e === 's') { if (!mine) { if (F && !F.going) return; const S = this.seat; if (S?.id !== id) { if (S) return; } if (e !== 'here') return; this.seat = null; await this.welcome(id, cleanName(d.name) || 'A friend', d.look === 'f' ? 'f' : 'm'); } if (this.friend?.id === id) this.took(d); }
    if (!mine) return; if (e === 'x' || e === 'xa') { this.mate.hear(e, d); return; } if (e === 'em') this.emote(F, d.n); if (e === 'zz') { F.zz = true; F.quiet = 0; }
  }
  async welcome(id, name, look) { if (this.making) return; this.making = true; try { if (this.friend) this.clear(); const h = await this.kin.body(VISITOR[look]); this.meet(id, name, h); this.boatAt(null); this.banner(`${name} is coming!`, 'A sail out on the water. Your friend lands on the beach below the camp.'); this.sound(); this.mate.met(); this.changed?.(); } finally { this.making = false; } }
  meet(id, name, h) { const u = new HeroController(h, 0, 0); u.main = false; h.root.visible = false; this.scene.add(h.root); this.friend = { id, name, h, u, to: null, quiet: 0 }; }
  /* the friend goes: by boat, whatever happened to the line */
  sendOff(t) { const F = this.friend; if (!F || F.going) return; this.mate.parted(); if (F.u.deck != null && this.mate.sat || tileAt(F.u.pos.x, F.u.pos.z) !== HOME) { if (t) this.say(t); this.clear(); return; } F.going = { t: 0, from: F.u.pos.clone() }; F.to = null; if (t) this.say(t); this.changed?.(); }
  clear() { const F = this.friend; if (F) this.scene.remove(F.h.root); this.friend = null; if (this.boat) this.boat.visible = false; this.changed?.(); }
  /* ---- the visitor's side ---- */
  /* from the own island: ask, then come back as a visitor */
  ask(code, name, look) {
    return new Promise((ok, no) => {
      code = cleanCode(code); if (code.length < 5) { no(new Error('The code has five letters or numbers.')); return; } const id = Array.from(crypto.getRandomValues(new Uint8Array(9)), n => n.toString(36)).join(''); let done = false, tm; const end = (f, v) => { if (done) return; done = true; clearTimeout(tm); clearInterval(rp); L.close(); f(v); };
      const L = new Line('tribal-visit-' + code, async (e, d) => {
        if (d.to !== id) return; if (e === 'no') end(no, new Error({ version: 'You two have different versions of the game. Both reload the page, then try again.', full: 'Somebody else is visiting that island already.', busy: 'Your friend is not at the camp right now. Try again in a moment.', big: 'That island is too big to send. That should not happen: tell the maker of the game.' }[d.why] || 'That did not work. Try again.'));
        if (e === 'yes') try { const w = cleanTree(JSON.parse(await unsqueeze(String(d.z)))), v = { code, id, host: cleanName(d.host) || 'Your friend', a: num(d.a, -10, 10), me: { name: cleanName(name) || 'A friend', look: look === 'f' ? 'f' : 'm' }, world: { camp: String(w.camp || ''), hunt: 'done', tribe: String(w.tribe || ''), stuff: JSON.stringify(unarmed(w.stuff || {})), played: '0', game: 'visit' } }; if (!/^-?[\d.]+,-?[\d.]+$/.test(v.world.camp)) throw new Error('world'); sessionStorage.setItem('tribe.visit', JSON.stringify(v)); end(ok, v); } catch (x) { console.error(x); end(no, new Error('The island did not arrive in one piece. Try again.')); }
      }, up => { if (up) hi(); }), hi = () => L.send('hi', { id, name: cleanName(name), look, v: this.ver }), rp = setInterval(hi, 3000); tm = setTimeout(() => end(no, new Error(L.ok ? 'No open island has this code. Is your friend’s game open?' : 'No connection. Try again in a moment.')), 13e3); this.stopAsking = () => end(no, new Error(''));
    });
  }
  /* on the friend's island: put on the visitor's looks, and get into the boat */
  async arrive() {
    const { look } = this.me, me = await this.kin.body(VISITOR[look]); this.guise(me); const h = await createHero('hero-asset', { from: this.heroModel }); h.spear?.mesh.removeFromParent(); for (const m of Object.values(h.parts)) { m.renderOrder = 2; m.frustumCulled = false; } this.meet('host', this.host, h);
    try { await this.bodies(); } catch (e) { console.error(e); } this.P = landing(HOME, this.v.a) || this.port(); this.boatAt(0); const H = this.hero; H.hp = 100; H.lock = true; this.seatIn(H); this.rts.f.copy(H.pos); this.rts.tf.copy(H.pos); this.rts.td = 26; this.rts.follow = true;
    this.line = new Line('tribal-visit-' + this.code, (e, d) => this.asGuest(e, d), ok => { this.up = ok; if (ok) this.hello(); }); this.hello();
  }
  hello() { this.line.send('here', { id: this.id, name: this.me.name, look: this.me.look, ...this.mine() }); }
  asGuest(e, d) { const F = this.friend; if (e === 'bye' && (d.to === 'all' || d.to === this.id)) { this.homeward(`${this.host} has closed the island. Time to sail home.`); return; } if (e === 'x' || e === 'xa') { this.mate.hear(e, d); return; } if (e === 'w') { this.took(d); this.met = true; } if (e === 'em') this.emote(F, d.n); if (e === 'zz') { F.zz = true; F.quiet = 0; this.say(`${this.host} has put the game away for a moment`); } }
  /* walk to the boat and go. Asked twice, he does not wait to get there */
  leave() { if (!this.away || this.ph === 'off') return; if (this.mate.abroad && this.ph === 'stay') { this.ph = 'off'; this.quick = true; this.k = 0; this.line?.send('bye', { id: this.id }); if (this.fishing().on) this.fishing().stop(); this.hero.stop(); this.hero.lock = true; this.changed?.(); return; } if (this.ph === 'walk' || this.ph === 'sail') { this.cast(); return; } this.mate.goal = this.mate.dash = null; if (this.fishing().on) this.fishing().stop(); this.ph = 'walk'; this.wt = 0; this.rts.follow = true; this.hero.goTo(...this.P.stand); this.say('Back to the boat'); this.changed?.(); }
  homeward(t) { if (this.ph === 'off') return; if (t) this.banner('Homeward', t); Visit.note(t || ''); this.ph === 'sail' ? this.cast() : (this.ph = 'stay', this.leave()); }
  cast() { if (this.ph === 'off') return; this.ph = 'off'; this.k = 0; this.line?.send('bye', { id: this.id }); const H = this.hero; H.stop(); H.lock = true; this.changed?.(); }
  done() { if (this.over) return; this.over = true; this.mate?.pack(); this.line?.close(); Visit.forget(); if (!this.dry) location.reload(); }
  /* ---- the boat of the visitor ---- */
  port() { const c = this.camp.home; return this.P = landingNear(HOME, { x: c[0], z: c[1] }, l => this.taken().every(q => Math.hypot(q.x - l.x, q.z - l.z) > 15)); }
  boatAt(k) {
    if (!this.boat) { const g = this.boat = new THREE.Group(), s = new THREE.Mesh(sailGeo(), this.mat); s.position.z = .05; g.add(new THREE.Mesh(boatGeo(), this.mat), s); g.traverse(m => { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; }); g.add(boatLid()); this.scene.add(g); } if (k == null) { this.boat.visible = false; return; }
    const P = this.P, e = 1 - (1 - k) ** 2, d = 62 * (1 - e), x = P.x + Math.cos(P.a) * d, z = P.z + Math.sin(P.a) * d; this.place(x, z, k < 1 ? Math.atan2(-Math.cos(P.a), -Math.sin(P.a)) : P.yaw);
  }
  place(x, z, yaw) { const b = this.boat, t = this.t; if (!b.visible) b.rotation.y = yaw; b.visible = true; b.position.set(x, .02 + .07 * Math.sin(t * .9), z); b.rotation.set(.02 * Math.sin(t * .8), b.rotation.y + clamp(wrapA(yaw - b.rotation.y), -.02, .02), .035 * Math.sin(t * .7)); b.updateMatrixWorld(true); }
  seatIn(u) { const w = V3(0, 0, .4).applyMatrix4(this.boat.matrixWorld); u.path = []; u.pos.x = w.x; u.pos.z = w.z; u.pos.y = u.deck = w.y + BOATY; u.yaw = this.boat.rotation.y; u.lock = true; if (u.poseT < 0) u.pose = 'sit'; }
  sail(dt) { // the visitor's own way in and out
    const H = this.hero; if (this.ph === 'sail') { this.k = Math.min(1, (this.k || 0) + dt / 9); this.boatAt(this.k); this.seatIn(H); if (this.k >= 1) { this.ph = 'stay'; H.deck = null; H.lock = false; H.pose = null; const [x, z] = this.P.stand; H.pos.set(x, heightAt(x, z), z); H.goTo(...this.P.inland); this.banner(`${this.host}’s island`, 'You are a guest here. Your own camp waits just as you left it.'); this.changed?.(); } return; }
    if (this.ph === 'off' && this.quick) { this.k += dt / 1.6; this.fade(Math.min(1, this.k)); if (this.k >= 1) this.done(); return; } if (this.ph === 'off') { this.k += dt / 7; const q = 1 - this.k ** 1.6; this.boatAt(1 - Math.sqrt(1 - Math.max(0, Math.min(1, q)))); this.seatIn(H); this.fade(Math.max(0, (this.k - .72) / .28)); if (this.k >= 1) this.done(); return; }
    this.boatAt(1); if (this.ph === 'walk') { this.wt += dt; const [x, z] = this.P.stand, d = Math.hypot(H.pos.x - x, H.pos.z - z); if (d < 1.8 || this.wt > 70) this.cast(); else if (this.steering()) { this.ph = 'stay'; this.changed?.(); } else if (!H.path.length && H.speed < .1) H.goTo(x, z); }
  }
  /* ---- everybody, as numbers ---- */
  pack() { const s = JSON.parse(this.save()); delete s.stuff.other; delete s.stuff.glory; const T = s.stuff.tools || {}; for (const k of ['wall', 'hearth']) delete T[k]; return s; }
  one(id, u) { const p = u.poseT >= 0 ? Math.round(u.poseT * 100) : -1, th = u.throwT >= 0; return [id, Math.round(u.pos.x * 100), Math.round(u.pos.z * 100), Math.round(wrapA(u.yaw) * 100), Math.round(u.speed * 10), th ? 2 : Math.max(0, VPOSE.indexOf(u.pose)), th ? Math.round(u.throwT * 100) : p, Math.round((u.poseDur || 1) * 10), (u.sneak ? 1 : 0) | (u.carry ? 2 : 0) | (u.work ? 4 : 0) | (th ? 8 : 0), u.deck == null ? null : Math.round(u.deck * 100)]; }
  mine() { const o = { me: this.one('v', this.hero) }; if (this.boat?.visible && this.ph !== 'stay') o.b = [this.boat.position.x, this.boat.position.z, this.boat.rotation.y].map(v => +v.toFixed(2)); return this.mate.mine(o); }
  all() {
    const E = [], A = []; for (const [id, u] of this.people()) if (u.h.root.visible && !u.fallen) E.push(this.one(id, u)); for (const [id, b] of this.animals()) if (b && (b.root.visible || b.trust !== undefined && this.dogsOut()) && !b.dead && !b.held) A.push([id, Math.round(b.pos.x * 100), Math.round(b.pos.z * 100), Math.round(wrapA(b.yaw) * 100), Math.round((b.speed || 0) * 10), b.trust !== undefined ? b.want?.lie ? 'lie' : b.want?.sit ? 'sit' : '' : String(b.mood || '')]);
    const o = { e: E, a: A, h: +this.day.h.toFixed(3) }, s = JSON.stringify(this.sites()); if (s !== this.sent || this.t > (this.sentT || 0) + 20) { this.sent = s; this.sentT = this.t; o.w = JSON.parse(s); } return this.mate.all(o);
  }
  /* ---- and back again ---- */
  mark(F, r) { if (!Array.isArray(r)) return; const S = { x: num(r[1], -8e4, 8e4) / 100, z: num(r[2], -8e4, 8e4) / 100, yaw: num(r[3], -400, 400) / 100, v: num(r[4], 0, 120) / 10, pose: VPOSE[r[5] | 0] || null, pt: num(r[6], -1, 100, -1) / 100, dur: num(r[7], 1, 100, 10) / 10, f: r[8] | 0, deck: r[9] == null ? null : num(r[9], -300, 900) / 100, age: 0, fresh: true }; F.to = S; }
  took(d) {
    const F = this.friend; if (!F || F.going) return; F.quiet = 0; F.zz = false; this.mate.took(d); if (F.said) { F.said = false; this.say(`${F.name} is back`); }
    if (!this.away) { this.mark(F, d.me); F.boat = Array.isArray(d.b) ? d.b.map(v => num(v, -900, 900)) : null; return; }
    this.hour = num(d.h, 0, 1e6, this.day.h); this.puppets ??= new Map(); this.beasts ??= new Map(); const seen = new Set(), E = Array.isArray(d.e) ? d.e.slice(0, 90) : [], A = Array.isArray(d.a) ? d.a.slice(0, 40) : [];
    for (const r of E) { const id = String(r?.[0]); seen.add(id); if (id === 'hero') this.mark(F, r); else { const P = this.puppets.get(id) || {}; this.mark(P, r); this.puppets.set(id, P); } } for (const [k, P] of this.puppets) if (!seen.has(k)) P.to = null; const was = new Set(A.map(r => String(r?.[0]))); for (const r of A) if (Array.isArray(r)) this.beasts.set(String(r[0]), { x: num(r[1], -8e4, 8e4) / 100, z: num(r[2], -8e4, 8e4) / 100, yaw: num(r[3], -400, 400) / 100, v: num(r[4], 0, 200) / 10, s: String(r[5]).slice(0, 12), age: 0 }); for (const k of this.beasts.keys()) if (!was.has(k)) this.beasts.delete(k);
    if (d.w && typeof d.w === 'object') this.built(cleanTree(d.w));
  }
  /* a person who is moved from afar */
  move(u, S, dt) {
    const h = u.h, r = h.root; if (!S) { r.visible = false; return; } S.age += dt; const lead = Math.min(S.age, .35), gx = S.x + Math.sin(S.yaw) * S.v * lead, gz = S.z + Math.cos(S.yaw) * S.v * lead, far = S.snap || Math.hypot(gx - u.pos.x, gz - u.pos.z) > 9 || !r.visible, k = far ? 1 : 1 - Math.exp(-dt * 7), x0 = u.pos.x, z0 = u.pos.z; r.visible = true; u.pos.x += (gx - u.pos.x) * k; u.pos.z += (gz - u.pos.z) * k; u.yaw += wrapA(S.yaw - u.yaw) * (far ? 1 : 1 - Math.exp(-dt * 9));
    const went = far || dt <= 0 ? S.v : Math.hypot(u.pos.x - x0, u.pos.z - z0) / dt; u.speed = lerp(u.speed || 0, S.v > .05 ? Math.min(went * 1.02, S.v + 1.5) : Math.min(went, 1.2), far ? 1 : 1 - Math.exp(-dt * 10)); if (u.speed < .06) u.speed = 0; const gy = S.deck ?? heightAt(u.pos.x, u.pos.z); u.pos.y += (gy - u.pos.y) * (far || S.deck != null ? 1 : 1 - Math.exp(-dt * 16)); u.depth = S.deck != null ? 0 : waterDepth(u.pos.x, u.pos.z); u.deck = S.deck;
    if (S.fresh) { S.fresh = false; const th = S.f & 8; u.throwT = th ? S.pt : -1; if (!th) { u.pose = S.pose; if (S.pt < 0) u.poseT = -1; else if (u.poseT < 0 || Math.abs(u.poseT - S.pt) > .3) u.poseT = S.pt; u.poseDur = S.dur; } u.sneak = !!(S.f & 1); u.carry = !!(S.f & 2); u.work = S.f & 4 ? 1 : 0; } if (u.poseT >= 0 && (u.poseT += dt / u.poseDur) > 1) { u.poseT = -1; u.pose = null; } if (u.throwT >= 0 && (u.throwT += dt / THROW.dur) > 1) u.throwT = -1;
    if (u.wave > 0) { u.wave -= dt; if (!u.pose && u.speed < .3) u.pose = 'wave'; if (u.wave <= 0 && u.pose === 'wave') u.pose = null; } r.position.copy(u.pos); r.rotation.set(0, u.yaw, 0); h.animate(dt, u.speed, u); r.updateMatrixWorld(true);
  }
  beast(b, S, dt, t) { if (!b || this.mate.fighting && this.mate.fight.b === b || this.mate.dead && this.mate.beast(this.mate.dead.b) === b) return; if (!S) { b.root.visible = false; return; } S.age += dt; const l = Math.min(S.age, .35), gx = S.x + Math.sin(S.yaw) * S.v * l, gz = S.z + Math.cos(S.yaw) * S.v * l, far = !b.root.visible || Math.hypot(gx - b.pos.x, gz - b.pos.z) > 12, k = far ? 1 : 1 - Math.exp(-dt * 7); b.root.visible = true; b.pos.x += (gx - b.pos.x) * k; b.pos.z += (gz - b.pos.z) * k; b.yaw += wrapA(S.yaw - b.yaw) * (far ? 1 : 1 - Math.exp(-dt * 8)); b.speed = lerp(b.speed || 0, S.v, k); b.path = []; if (b.want && b.trust !== undefined) { b.want = S.s === 'lie' ? { lie: 1, sleep: 1 } : S.s ? { sit: 1 } : {}; b.pos.y = heightAt(b.pos.x, b.pos.z); b.pose(dt, t); return; } if (b.dead && b.den !== undefined && S.s !== 'dead' && b.kind !== 'ripclaw') { b.limp = b.spit = false; b.fall = 0; b.meshes?.fur && (b.meshes.fur.visible = true); if (b.uCook) b.uCook.value = 0; } if (S.s && S.s !== 'dead') b.state = S.s; if (b.kind === 'ripclaw' || b.kind === 'dragon') { if (S.s === 'dead') b.state = 'dead'; else b.fall = 0; b.pos.y = heightAt(b.pos.x, b.pos.z); b.pose(dt, t); return; } if (b.kind === 'stalker') { b.pos.y = heightAt(b.pos.x, b.pos.z); b.body(dt, t); } }
  /* what the friend sees above a head */
  emote(F, n) { const e = EMOTES[n | 0]; if (!e || !F) return; this.says = this.says.filter(s => s.u !== F.u); this.says.push({ u: F.u, e: e[0], t: 3.4 }); if (!(n | 0)) F.u.wave = 2.2; this.sound(1); }
  act(n) { const e = EMOTES[n]; if (!e || !this.on || this.t - (this.saidAt ?? -9) < .7) return; this.saidAt = this.t; this.says = this.says.filter(s => s.u !== this.hero); this.says.push({ u: this.hero, e: e[0], t: 3.4 }); const H = this.hero; if (!n && H.speed < .3 && !H.pose && !H.lock && H.poseT < 0) { H.pose = 'wave'; this.waving = 2.2; } this.line?.send('em', { id: this.id || 'host', n }); }
  /* ---- every frame ---- */
  update(dt, t) {
    this.t += dt; for (const s of this.says) s.t -= dt; this.says = this.says.filter(s => s.t > 0); if (this.waving > 0) { const H = this.hero; this.waving -= dt; if (H.speed > .3 || this.waving <= 0) { this.waving = 0; if (H.pose === 'wave') H.pose = null; } } if (!this.line && !this.friend) return; const F = this.friend;
    if (this.away) this.sail(dt); if (!F) return;
    if (F.going) this.gone(F, dt); else if (this.away) { if (this.met) this.move(F.u, F.to, dt); else F.h.root.visible = false; } else { const s = this.mate.friendOn && F.to && this.mate.seat(this.mate.friendOn); this.mate.sat = !!s; if (s) { Object.assign(F.to, s, { yaw: s.yaw ?? F.to.yaw, v: 0, snap: true }); } else if (F.to) F.to.snap = false; this.move(F.u, F.to, dt); if (F.boat) this.place(...F.boat); else if (F.to && this.P) this.boatAt(1); }
    /* silence: first a word, then the boat */
    if (!F.going && this.ph !== 'off') { F.quiet += dt; if (this.away && !this.met) { if ((this.hi = (this.hi || 0) + dt) > 2) { this.hi = 0; this.hello(); } if (F.quiet > 25) this.homeward(`${this.host} did not answer`); } else if (F.quiet > (F.zz ? 4 : VISIT.lost) && !F.said) { F.said = true; if (!F.zz) this.say(this.up ? `${F.name} has gone quiet. Waiting a moment…` : 'The connection is gone. Trying to get it back…'); } if (F.quiet > (F.zz ? VISIT.paused : VISIT.wait)) this.away ? this.homeward(`The connection to ${F.name} is lost`) : this.sendOff(`The connection is lost. ${F.name} sails home.`); }
    this.acc += dt; const busy = this.away ? this.hero.speed > .05 || this.hero.pose || this.ph !== 'stay' : this.lively(); const hz = this.mate.quick; if (this.acc >= (hz ? 1 / hz : busy || this.mate.travel ? 1 / VISIT.hz : VISIT.still)) { this.acc = 0; if (this.away) { this.line.send('s', { id: this.id, ...this.mine() }); } else if (!F.going) this.line?.send('w', this.all()); }
  }
  lively() { for (const [, u] of this.people()) if (u.speed > .05 || u.poseT >= 0) return true; for (const [, b] of this.animals()) if (b?.root.visible && b.speed > .05) return true; return false; }
  gone(F, dt) {
    const g = F.going, u = F.u; g.t += dt; if (!this.P) { this.clear(); return; } if (F.h.root.visible && g.t < 1.2 && u.deck == null) { u.speed = 0; u.h.root.updateMatrixWorld(true); return; }
    g.k = (g.k || 0) + dt / 8; const q = 1 - g.k ** 1.6; this.boatAt(1 - Math.sqrt(1 - Math.max(0, Math.min(1, q)))); this.seatIn(u); u.speed = 0; const r = F.h.root; r.visible = true; u.pose = 'sit'; r.position.copy(u.pos); r.rotation.set(0, u.yaw, 0); F.h.animate(dt, 0, u); r.updateMatrixWorld(true); if (g.k >= 1) this.clear();
  }
  /* the copy of the island on the visitor's phone */
  shadow(dt, t) { for (const [id, u] of this.people(true)) this.move(u, this.puppets?.get(id)?.to, dt); for (const [id, b] of this.animals(true)) { if (id === 'stalker' && !b && this.beasts?.has(id)) this.stalker().build(); this.beast(b, this.beasts?.get(id), dt, t); } if (this.hour != null) { const d = this.hour - this.day.h; this.day.h += Math.abs(d) > .5 ? d : d * (1 - Math.exp(-dt * 1.5)); this.hour += dt / HOUR; } this.day.apply(); }
}

/* ===== The card where an island is opened, or a friend is joined ===== */
class VisitCard {
  constructor(v, o) { Object.assign(this, o); this.v = v; this.d = $('visitdlg'); this.d.addEventListener('click', e => { if (e.target === this.d) this.d.close(); }); this.d.addEventListener('close', () => this.v.stopAsking?.()); v.changed = () => { this.mark(); if (this.d.open && this.view === 'open') this.show(v.open ? 'open' : 'home'); }; }
  el(t, x, at) { const e = document.createElement(t); if (x != null) e.textContent = x; Object.assign(e, at || {}); return e; }
  btn(x, f, c = '') { return this.el('button', x, { type: 'button', className: c, onclick: f }); }
  field(label, at) { const l = this.el('label'), i = this.el('input', null, at); i.setAttribute('aria-label', label); i.spellcheck = false; i.autocomplete = 'off'; l.append(this.el('span', label), i); return [l, i]; }
  row(...b) { const r = this.el('div', null, { className: 'row' }); r.append(...b); return r; }
  get name() { return cleanName(this.store.get('nick') || this.nick() || ''); }
  mark() { const v = this.v, b = $('visitstate'); if (b) b.textContent = v.friend && !v.away ? v.friend.name : v.open ? 'Open' : ''; $('visitbar').hidden = !v.on || !!v.friend?.going; $('btnHome').hidden = !v.away || v.ph === 'off'; $('homelabel').textContent = v.ph === 'walk' || v.ph === 'sail' ? 'Leave now' : 'Sail home'; if (!v.on) $('emotes').hidden = true; }
  show(view, a = {}) { this.view = view; const D = this.d; D.replaceChildren(); const x = this.btn('×', () => D.close(), 'x'); x.setAttribute('aria-label', 'Close'); this.err = this.el('p', a.err || '', { className: 'err', hidden: !a.err }); this.err.setAttribute('role', 'alert'); D.append(x); this[view + 'View'](D, a); if (!D.open) D.showModal(); }
  fail(t) { this.err.textContent = t; this.err.hidden = !t; }
  homeView(D) {
    const no = this.cannot(), [nl, n] = this.field('Your name', { type: 'text', maxLength: 14, value: this.name }), ok = () => { const s = cleanName(n.value); if (!s) { this.fail('Give yourself a name first.'); n.focus(); return false; } this.store.set('nick', s); return s; };
    const open = this.btn('Open my island', () => { const s = ok(); if (s) { this.v.start(s); this.show('open'); } }, 'main'), join = this.btn('Visit a friend', () => { if (ok()) this.show('join'); }); open.disabled = !!no; D.append(this.el('h2', 'Play with a friend'), this.el('p', 'One of you opens an island, and the other comes by boat. Your own camp waits just as you left it.'), nl, this.err, this.row(open, join)); if (no) D.append(this.el('p', no));
  }
  openView(D) {
    const v = this.v, c = this.el('div', v.code, { className: 'code' }), F = v.friend; c.setAttribute('aria-label', 'Code ' + [...v.code].join(' ')); const share = this.btn('Send the code', async () => { const url = VISIT.page + '?join=' + v.code, text = `Come and visit my island in Tribal Island! The code is ${v.code}.`; try { if (navigator.share) { await navigator.share({ title: 'Tribal Island', text, url }); return; } await navigator.clipboard.writeText(text + ' ' + url); share.textContent = 'Copied'; } catch (e) { if (e.name !== 'AbortError') this.fail('Tell your friend the code yourself: ' + v.code); } }, 'main');
    D.append(this.el('h2', F ? `${F.name} is visiting` : 'Your island is open'), c, this.el('p', F ? 'Look for the name over the head, or the dot on the map.' : v.up ? 'Give this code to a friend. Keep the game open: when you put it away, the island stands still.' : 'Connecting…'), this.err, this.row(...(F ? [] : [share]), this.btn('Close the island', () => { v.stop(); this.show('home'); })));
  }
  joinView(D, a) {
    const [cl, k] = this.field('The code from your friend', { type: 'text', maxLength: 5, value: a.code || '', className: 'codein' }); k.autocapitalize = 'characters'; k.addEventListener('input', () => { k.value = cleanCode(k.value); }); let look = this.store.get('look') === 'f' ? 'f' : 'm'; const L = this.el('div', null, { className: 'looks' }), draw = () => [...L.children].forEach(b => b.setAttribute('aria-pressed', b.dataset.k === look)); L.setAttribute('role', 'group'); L.setAttribute('aria-label', 'Who travels?'); for (const [q, t] of [['m', 'A man'], ['f', 'A woman']]) { const b = this.btn(t, () => { look = q; this.store.set('look', q); draw(); }); b.dataset.k = q; L.append(b); } draw();
    const named = this.name, [nl, n] = this.field('Your name', { type: 'text', maxLength: 14, value: named }), go = this.el('button', 'Set sail', { type: 'submit', className: 'main' }), f = this.el('form'); f.noValidate = true; f.append(this.el('h2', 'Visit a friend'), cl, ...(named ? [] : [nl]), this.el('p', 'Who travels?', { className: 'lab' }), L, this.err, this.row(go, this.btn('Back', () => this.show('home')))); D.append(f);
    f.onsubmit = async e => { e.preventDefault(); const s = cleanName(n.value) || named; if (!s) { this.fail('Give yourself a name first.'); n.focus(); return; } this.store.set('nick', s); this.fail(''); go.disabled = true; go.textContent = 'Looking for the island…'; try { this.before(); await this.v.ask(k.value, s, look); go.textContent = 'Casting off…'; if (!this.v.dry) location.reload(); } catch (x) { go.disabled = false; go.textContent = 'Set sail'; this.fail(x.message); } };
  }
}
