/* ===== Sound: real recordings, placed in the world. What is near is loud and clear, what is far is soft, dull and carries an echo off the cliffs ===== */
const sound = {
  ctx: null, buf: {}, loops: {}, live: 0, vol: .8, amb: .8, last: {}, ear: null, ready: false,
  /* a browser lets a page make sound only after the first touch. The recordings arrive meanwhile */
  start() {
    if (this.on) { if (this.ctx?.state !== 'running' && !document.hidden) this.ctx?.resume?.().catch(() => {}); return; } this.on = true; try {
      const c = this.ctx = new (self.AudioContext || self.webkitAudioContext)(); try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch { /* older phones */ } c.resume?.().catch(() => {});
      const G = v => { const g = c.createGain(); g.gain.value = v; return g; }, lim = c.createDynamicsCompressor(); lim.threshold.value = -14; lim.knee.value = 12; lim.ratio.value = 5; lim.attack.value = .004; lim.release.value = .22; lim.connect(c.destination); this.out = G(this.vol); const lift = G(1.7); this.out.connect(lift).connect(lim); this.air = G(this.amb); this.air.connect(this.out);
      /* the valley answers: a few early echoes and a soft tail */
      const L = Math.floor(c.sampleRate * 1.9), ir = c.createBuffer(2, L, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let y = 0; for (let i = 0; i < L; i++) { const t = i / c.sampleRate, n = (Math.random() * 2 - 1) * Math.exp(-t * 3.6) * Math.min(1, t * 26); y += (n - y) * (.55 - .4 * Math.min(1, t)); d[i] = y; } for (const [t, a] of [[.043, .5], [.071, .36], [.118, .3], [.19, .2]]) d[Math.floor((t + ch * .006) * c.sampleRate)] += a; }
      this.echo = c.createConvolver(); this.echo.buffer = ir; const w = G(.55); this.echo.connect(w).connect(this.out); this.fetch();
    } catch { this.ctx = null; }
  },
  async fetch() {
    try {
      const a = JSON.parse($('soundpack').textContent); let b; if (a.data) { const s = atob(a.data); b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); } else { const r = await fetch(a.url); if (!r.ok) throw 0; b = new Uint8Array(await r.arrayBuffer()); } const n = new DataView(b.buffer).getUint32(0, true), M = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n))), o = 4 + n;
      /* the short ones first: they answer to a finger */
      for (const [k, at, len] of [...M.filter(m => !m[0].startsWith('l_')), ...M.filter(m => m[0].startsWith('l_'))]) { const q = await new Promise((ok, no) => { const p = this.ctx.decodeAudioData(b.slice(o + at, o + at + len).buffer, ok, no); p?.catch?.(() => {}); }).catch(() => null); if (!q) continue; if (k.startsWith('l_')) this.loops[k.slice(2)] = { b: this.seam(q) }; else (this.buf[k.split('.')[0]] ??= []).push(q); } this.ready = true;
    } catch { setTimeout(() => { if (!this.ready) this.fetch(); }, 20000); }
  },
  /* the end runs into the beginning, so nobody hears where it turns round */
  seam(q) { const r = q.sampleRate, cut = Math.floor(.07 * r), x = Math.floor(1.2 * r), s = q.getChannelData(0), n = s.length - 2 * cut - x, o = this.ctx.createBuffer(1, n, r), d = o.getChannelData(0); for (let i = 0; i < n; i++) d[i] = s[cut + i]; for (let i = 0; i < x; i++) { const k = i / x * Math.PI / 2; d[i] = s[cut + i] * Math.sin(k) + s[cut + n + i] * Math.cos(k); } return o; },
  /* how loud, from which side, and through how much air */
  place(at) { const E = this.ear?.(); if (!at || !E) return { g: 1, p: 0, far: 0 }; const dx = at.x - E.x, dz = at.z - E.z, l = Math.hypot(dx, dz, E.d * .42), k = Math.max(0, l - 7); return { g: 1 / (1 + (k / 17) ** 1.7), p: clamp((dx * Math.cos(E.yaw) - dz * Math.sin(E.yaw)) / (10 + E.d * .7), -.75, .75), far: clamp((l - 12) / 60, 0, 1), l }; },
  /* one sound: g loudness, rate pitch, at where, wet echo, wait seconds, gap the least time between two of them */
  play(k, { g = 1, rate = 1, at = null, wet = .12, wait = 0, gap = .04, take = null, reach = 85, jit = .06 } = {}) {
    const c = this.ctx, B = this.buf[k]; if (!c || !B || c.state !== 'running' || this.live > 26 || !this.vol) return; const t = c.currentTime + wait; if (t - (this.last[k]?.t ?? -9) < gap) return; const P = this.place(at); if (P.l > reach) return; const v = g * P.g * (.88 + Math.random() * .24); if (v < .006) return;
    let i = take ?? Math.floor(Math.random() * B.length); if (take == null && B.length > 1 && i === this.last[k]?.i) i = (i + 1) % B.length; this.last[k] = { t, i }; const s = c.createBufferSource(); s.buffer = B[i % B.length]; s.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * jit); const e = c.createGain(); e.gain.value = v; let n = s; if (P.far > .05) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 14000 * Math.pow(.12, P.far); n.connect(f); n = f; } n.connect(e); n = e; if (c.createStereoPanner && P.p) { const p = c.createStereoPanner(); p.pan.value = P.p; n.connect(p); n = p; } n.connect(this.out); const w = wet + P.far * .5; if (w > .02) { const q = c.createGain(); q.gain.value = Math.min(1, w); n.connect(q).connect(this.echo); }
    this.live++; s.onended = () => { this.live--; e.disconnect(); }; s.start(t);
  },
  /* something that never stops: only its loudness changes */
  bed(k, g, rate = 1, pan = 0) { const c = this.ctx, L = this.loops[k]; if (!c || !L || c.state !== 'running') return; if (!L.s) { if (g < .004) return; L.s = c.createBufferSource(); L.s.buffer = L.b; L.s.loop = true; L.e = c.createGain(); L.e.gain.value = 0; L.p = c.createStereoPanner?.() || c.createGain(); L.s.connect(L.e).connect(L.p).connect(this.air); L.s.start(0, Math.random() * L.b.duration); } const t = c.currentTime; L.e.gain.setTargetAtTime(g < .004 ? 0 : g, t, .5); L.s.playbackRate.setTargetAtTime(rate, t, .4); L.p.pan?.setTargetAtTime(pan, t, .3); if (g < .004) { L.off ??= t; if (t - L.off > 4) { L.s.stop(); L.p.disconnect(); L.s = null; L.off = null; } } else L.off = null; },
  level(v, a) { this.vol = v; this.amb = a; if (!this.ctx || !this.out) return; this.out.gain.setTargetAtTime(v, this.ctx.currentTime, .05); this.air.gain.setTargetAtTime(a, this.ctx.currentTime, .05); },
  splash(s = 1, at = null) { if (s > 1.5) this.play('bigsplash', { g: Math.min(1, .38 + s * .16), rate: s > 2.2 ? .9 : 1.08, at, wet: .2, gap: .12 }); else if (s < .3) this.play('blub', { g: .30 + s, rate: 1.05, at, gap: .09 }); else this.play('splash', { g: .28 + s * .34, rate: 1.22 - s * .2, at, gap: .08 }); },
  /* the weightier message wins when two come at once */
  beat(n) { const W = { news: 1, soft: 1, done: 2, dread: 3, toll: 4 }; if (this.bq && W[this.bq] > W[n]) return; this.bq = n; clearTimeout(this.bt); this.bt = setTimeout(() => { this.bq = null; this.drums(BEAT[n]); }, 40); },
  /* drums speak when something happens to the tribe */
  drums(p, g = 1) { p.forEach(([t, k, v]) => this.play(k ? 'drum' : 'drumhi', { g: v * g, wait: t, wet: .5, gap: 0, jit: .02 })); },
};
for (const n of ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click']) addEventListener(n, () => sound.start(), { capture: true, passive: true });
document.addEventListener('visibilitychange', () => { const c = sound.ctx; if (!c) return; if (document.hidden) c.suspend?.().catch(() => {}); else c.resume?.().catch(() => {}); });
const BEAT = { news: [[0, 1, .55], [.17, 0, .34], [.34, 0, .42]], done: [[0, 0, .4], [.14, 0, .36], [.28, 0, .45], [.42, 1, .62], [.70, 1, .75]], dread: [[0, 1, .9], [.62, 1, .6]], toll: [[0, 1, .95], [1.25, 1, .75], [2.5, 1, .55]], soft: [[0, 0, .26], [.2, 0, .18]] };

/* ===== Listening to the island: feet, hands, animals, water and fire. It only watches the game and never changes it ===== */
class Soundscape {
  constructor(o) { Object.assign(this, o); this.W = new WeakMap(); this.t = 0; this.wave = 1; this.next = { bird: 3, night: 6, gull: 8, frog: 4, pig: 3, twig: 1, dog: 9, hen: 5 }; this.shore = null; this.b = {}; }
  ground(u) { if (u.deck != null) return 'wood'; if (u.depth > .04) return 'wade'; return heightAt(u.pos.x, u.pos.z) < 1.25 && this.shoreD < 40 ? 'sand' : 'grass'; }
  /* ---- a person ---- */
  body(u) {
    const h = u.h; if (!h?.actions || !h.root.visible) return; const w = this.W.get(u) || this.W.set(u, { ph: 0, pose: null, hp: u.hp, fed: u.fed ?? 0, wet: u.wet ?? 0, thr: -1, bt: 0 }).get(u), at = u.pos, main = u.main !== false && u === this.sel() ? 1 : .55;
    if (u.speed > .35) { const a = u.sneak ? h.actions.sneak : h.actions.walk, p = a.time / a.getClip().duration % 1, q = w.ph; const c1 = u.sneak ? .02 : u.speed > 3 ? .10 : .38, c2 = c1 + .5, over = c => q <= p ? q < c && p >= c : q < c || p >= c; /* the moment a foot comes down */ if (over(c1) || over(c2)) { const k = this.ground(u), run = u.speed > 3; sound.play(k, { g: ({ grass: .30, sand: .26, wood: .26, wade: .30 }[k]) * (u.sneak ? .3 : run ? 1.15 : .75) * main * (h.sc < .8 ? .6 : 1), rate: (run ? 1.06 : .96) * (h.sc < .8 ? 1.2 : 1), at, reach: 42, wet: .04, gap: .05 }); if (k === 'grass' && Math.random() < .10) sound.play('leaves', { g: .10 * main, at, reach: 30 }); } w.ph = p; }
    const o = u.throwT >= 0 ? 'throw' : u.poseT >= 0 ? u.pose : u.work ? 'work' : u.pose; if (o !== w.pose) { w.pose = o; const P = { throw: ['whoosh', .7, .95, .34], cast: ['whoosh', .45, 1.35, .3], jab: ['whoosh', .5, 1.2, .1], dodge: ['cloth', .5, 1, 0], knock: ['heavy', .75, 1, .22], haul: ['creak', .3, 1, 0], sit: ['cloth', .2, .9, .1] }[o]; if (P) sound.play(P[0], { g: P[1], rate: P[2], wait: P[3], at }); }
    if (o === 'work') { const a = h.actions.build, p = a.time / a.getClip().duration % 1; if (w.bt < .5 && p >= .5) sound.play(this.tool(u), { g: .42 * main + .1, at, reach: 55 }); w.bt = p; }
    if (u.fed != null) { if (u.fed > w.fed + 3) sound.play('eat', { g: .34, at }); w.fed = u.fed; } if (u.wet != null) { if (u.wet > w.wet + 3) sound.play('drink', { g: .34, at, gap: .4 }); w.wet = u.wet; }
  }
  tool(u) { return this.job?.(u) || (Math.random() < .75 ? 'knock' : 'chop'); }
  /* ---- all of it ---- */
  update(dt) {
    if (!sound.ctx || sound.ctx.state !== 'running' || !sound.vol) return; for (const u of this.people()) this.body(u); this.beasts(dt); { const n = this.fires().length; if (this.nf != null && n > this.nf) sound.play('ignite', { g: .6 }); else if (this.nf != null && n < this.nf) sound.play('douse', { g: .5 }); this.nf = n; } if (this.whirl?.() && (this.wh = (this.wh || 0) - dt) < 0) { this.wh = .40; sound.play('whoosh', { g: .34, rate: 1.5 }); } if ((this.t -= dt) > 0) return; const step = .25; this.t = step; this.around(step);
  }
  beasts(dt) {
    for (const b of this.wild()) { if (b.cry) { if (b.root?.visible && !b.dead && b.speed > 2.6 && (b.fs = (b.fs || 0) - dt * b.speed) < 0) { b.fs = 1.7; sound.play('soft', { g: .4, rate: 1.05, at: b.pos, reach: 50, wet: .08 }); } continue; } if (!b.root?.visible) continue; const w = this.W.get(b) || this.W.set(b, { s: b.state, d: !!b.dead, n: 4 + Math.random() * 8 }).get(b), big = b === this.stalker(); if (!!b.dead !== w.d) { w.d = !!b.dead; if (w.d) { sound.play(big ? 'roar' : 'squeal', { g: big ? .9 : .6, rate: big ? .8 : .78, at: b.pos, wet: .3 }); sound.play('heavy', { g: .6, wait: .55, at: b.pos }); } } if (b.dead) continue;
      if (b.state !== w.s) { w.s = b.state; if (b.state === 'charge') sound.play(big ? 'roar' : 'boar', { g: .85, rate: big ? 1 : 1.12, at: b.pos, wet: .25, gap: .5 }); else if (b.state === 'stun') sound.play(big ? 'growl' : 'squeal', { g: .6, rate: big ? 1 : .85, at: b.pos }); else if (b.state === 'alert' && !big) sound.play('boar', { g: .5, at: b.pos, gap: 1 }); }
      if ((w.n -= dt) < 0) { w.n = big ? 5 + Math.random() * 6 : 5 + Math.random() * 10; if (big) { if (b.state !== 'sleep') sound.play('breath', { g: .5, rate: .9, at: b.pos, reach: 34, wet: .3 }); } else sound.play('boar', { g: .30, rate: b === this.sow() ? 1.12 : .95, at: b.pos, reach: 45 }); }
      if (b.speed > 2.6 && (w.g = (w.g || 0) - dt * b.speed) < 0) { w.g = 1.5; sound.play('soft', { g: .42, rate: big ? .8 : 1, at: b.pos, reach: 50, wet: .08 }); } }
  }
  around(dt) {
    const E = sound.ear(), H = this.day.hour, N = this.next, night = H > 19.6 || H < 5.3 ? 1 : H > 18.4 ? (H - 18.4) / 1.2 : H < 6.2 ? (6.2 - H) / .9 : 0, high = clamp((E.d - 20) / 60, 0, 1), near = (x, z, r) => { const l = Math.hypot(x - E.x, z - E.z, E.d * .5); return clamp(1 - l / r, 0, 1) ** 2; }, side = (x, z) => sound.place({ x, z }).p * .8, sleep = this.day.asleep != null ? .5 : 1, home = this.home();
    /* the beach: which way, and how far */
    if ((this.st = (this.st || 0) - dt) <= 0) { this.st = 1; let b = null; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.2832; for (let r = 0; r < 90; r += r < 24 ? 6 : 11) { const x = E.x + Math.sin(a) * r, z = E.z + Math.cos(a) * r; if (heightAt(x, z) < .02) { if (!b || r < b.r) b = { r, x, z }; break; } } } this.shore = b; this.shoreD = b ? b.r : 99; }
    const sea = this.shore ? clamp(1 - this.shoreD / 85, 0, 1) ** 1.6 : 0; if ((this.wave -= dt) < 0 && sea > .01) { this.wave = 1.7 + Math.random() * 2.1; const a = Math.random() * 6.28; sound.play('wave', { g: .10 + sea * .52 * (1 - high * .4), at: null, wet: .06, gap: .5, jit: .1 }); }
    const c = home ? nearestOn(CREEK, E.x, E.z).d : 999, p = home ? Math.max(0, Math.hypot(E.x - POND.x, E.z - POND.z) - POND.r) : 999, w = Math.min(c, p + 5); sound.bed('creek', .75 * clamp(1 - Math.hypot(w, E.d * .4) / 42, 0, 1) ** 2); sound.bed('fall', home ? 1.15 * near(FALL.x, FALL.lipZ + 6, 100) : 0, 1, side(FALL.x, FALL.lipZ));
    sound.bed('wind', (.10 + .34 * high + .10 * sea) * (1 + .25 * Math.sin(performance.now() * .00023)), .92 + .12 * high); sound.bed('birds', .42 * (1 - night) * (1 - sea * .7) * (1 - high * .5) * sleep); sound.bed('crickets', .30 * night * (1 - sea * .75) * (1 - high * .5));
    let F = 0, fx = 0, fz = 0; for (const f of this.fires()) { const g = near(f[0], f[1], 40) * (f[2] ?? 1); if (g > F) { F = g; fx = f[0]; fz = f[1]; } } sound.bed('fire', F * 1.25, 1, F ? side(fx, fz) : 0); const S = this.cook(); sound.bed('sizzle', S ? .5 * near(S[0], S[1], 34) : 0, 1, S ? side(S[0], S[1]) : 0);
    const about = (r0, r1) => { const a = Math.random() * 6.28, r = r0 + Math.random() * (r1 - r0); return { x: E.x + Math.sin(a) * r, z: E.z + Math.cos(a) * r }; }, A = sound.amb, tick = (k, lo, hi, f) => { if ((N[k] -= dt) < 0) { N[k] = lo + Math.random() * (hi - lo); f(); } };
    if (F > .25) tick('twig', .8, 4.5, () => sound.play('twig', { g: .16 * A * F, rate: .7, at: { x: fx, z: fz }, jit: .2 }));
    tick('bird', 4, 13, () => { if (night < .3 && sea < .6 && this.day.asleep == null) sound.play('bird', { g: .30 * A, at: about(14, 34), wet: .3, jit: .08 }); }); tick('gull', 7, 20, () => { if (night < .4 && sea > .15) sound.play('gull', { g: .30 * A, at: about(12, 34), wet: .25 }); });
    tick('night', 12, 34, () => { if (night > .6 && sea < .7) Math.random() < .4 ? sound.play('owl', { g: .34 * A, at: about(20, 42), wet: .5, jit: .03 }) : sound.play('cricket', { g: .20 * A, at: about(6, 20) }); }); tick('frog', 2, 8, () => { if (night > .3 && home && p < 45) { const a = Math.random() * 6.28; sound.play('frog', { g: .34 * A, at: { x: POND.x + Math.sin(a) * POND.r, z: POND.z + Math.cos(a) * POND.r }, jit: .12 }); } });
    const P = this.pigs(); if (P.length) tick('pig', 3, 10, () => { const q = P[Math.random() * P.length | 0], y = q.age != null && q.age < .7; if (night < .7) sound.play(y ? 'squeal' : 'pig', { g: y ? .18 : .30, rate: y ? 1.35 : .95, at: q.pos, reach: 45 }); });
  }
  /* ---- hands and buttons ---- */
  take(k, at) { const K = /stick|wood|pole/.test(k) ? ['tap', .4, .9] : /flint|stone|obsid|^ore|iron/.test(k) ? ['pebble', .42, 1] : /shell|pearl|bone|glass/.test(k) ? ['clay', .3, 1.5] : /mud|clay/.test(k) ? ['dig', .4, .8] : /hen|meat|fish/.test(k) ? ['leather', .4, 1] : ['leaves', .36, 1.1]; sound.play(K[0], { g: K[1], rate: K[2], at }); }
  tap(e) { const b = e.target.closest?.('button,summary,select,a'); if (!b || b.id === 'uact' && b.disabled) return; const big = b.dataset.on === 'true' || b.id === 'uact' || b.id === 'btnAct' || b.classList.contains('main'); if (/close$/i.test(b.id)) sound.play('cloth', { g: .22, rate: 1.2, wet: 0 }); else if (/btnBag|btnInv|stock|btnCraft|btnTribe|btnPeople/i.test(b.id)) sound.play('leather', { g: .34, wet: 0 }); else sound.play('tap', { g: big ? .34 : .20, rate: big ? .85 : 1.12, wet: 0, gap: .05 }); }
}
