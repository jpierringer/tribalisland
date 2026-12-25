/* ===== Wild boar: skinned model, gaits, senses and temper ===== */
/* Scent is wired in but has no strength until the game has wind. */
const WIND = { on: false, x: .8, z: .5, reach: 45 };
function scentAt(b, h, d) { if (!WIND.on || d > WIND.reach) return 0; const l = Math.hypot(WIND.x, WIND.z), down = ((b.x - h.x) * WIND.x + (b.z - h.z) * WIND.z) / (d * l || 1); return sstep(.55, .95, down) * (1 - d / WIND.reach); }
/* can an animal at a see a person at b? trunks, boulders and rises in the ground block it */
function lineClear(ax, az, bx, bz, tall) {
  const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1; for (const c of COLLIDERS) { const t = ((c.x - ax) * dx + (c.z - az) * dz) / L2; if (t < .06 || t > .96) continue; if ((ax + dx * t - c.x) ** 2 + (az + dz * t - c.z) ** 2 < (c.r * .85) ** 2) return false; }
  const y0 = heightAt(ax, az) + .6, y1 = heightAt(bx, bz) + tall; for (let i = 1; i < 9; i++) if (heightAt(ax + dx * i / 9, az + dz * i / 9) > lerp(y0, y1, i / 9)) return false; return true;
}
const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a)), boarAsset = () => boarAsset.v ??= (() => { const { man, get } = loadAsset('boar-asset'); return { man, geo: Object.fromEntries(Object.keys(man.meshes).map(k => [k, assetGeo(man.meshes[k], get)])) }; })();
class Boar {
  constructor(scene, kind = 'lone') {
    const { man, geo } = boarAsset(), bones = man.bones.map(([n, , x, y, z]) => { const b = new THREE.Bone(); b.name = n; b.position.set(x, y, z); return b; }), pig = kind === 'piglet'; this.kind = kind; this.sc = pig ? .37 : kind === 'sow' ? 1.06 : 1;
    man.bones.forEach(([, p], i) => { if (p >= 0) bones[p].add(bones[i]); });
    this.b = Object.fromEntries(bones.map(b => [b.name, b])); this.rest = bones[0].position.clone(); this.root = new THREE.Group(); this.root.matrixAutoUpdate = false; this.root.add(bones[0]); this.root.updateMatrixWorld(true); const sk = new THREE.Skeleton(bones);
    this.uCook = { value: 0 }; const M = THREE.MeshStandardMaterial, vp = 'attribute float aRough; varying float vR; varying vec3 vRest;', vt = 'vR=aRough; vRest=position;', ps = 'uniform float uCook; varying float vR; varying vec3 vRest;' + HERO_SHADERS.noise;
    const cook = `float cn=vn(vRest*9.)*.6+vn(vRest*24.)*.4; vec3 rs=mix(vec3(.36,.115,.022),vec3(.10,.026,.008),smoothstep(.35,.75,cn)); rs=mix(vec3(.62,.36,.26),rs,smoothstep(.1,.75,uCook)); diffuseColor.rgb=mix(diffuseColor.rgb,rs,smoothstep(0.,.08,uCook));`;
    // piglets: rusty coat with cream stripes running nose to tail
    const stripe = `{ float an=atan(vRest.x,vRest.y-.43); float st=smoothstep(.15,.65,cos(an*8.5+vn(vRest*7.)*.9))*smoothstep(1.9,1.3,abs(an))*smoothstep(.62,.40,vRest.z); vec3 rust=mix(vec3(.25,.115,.05),vec3(.17,.07,.03),vn(vRest*20.)); diffuseColor.rgb=mix(mix(diffuseColor.rgb,rust,.8*smoothstep(.10,.26,vRest.y)*smoothstep(.72,.55,vRest.z)),vec3(.62,.43,.25),st*.85); }`;
    this.uShine = { value: 0 }; const lit = pig ? ' totalEmissiveRadiance+=(diffuseColor.rgb*.8+vec3(.04,.028,.01))*uShine;' : '', us = pig ? 'uniform float uShine;' : '';
    const body = softLight(new M({ vertexColors: true, roughness: 1 }), { key: pig ? 'pig' : 'boar', wrap: [.16, .11, .08], rim: .14, vertAO: true, spec: .7, uniforms: { uCook: this.uCook, uShine: this.uShine }, vpars: vp, vert: vt, pars: ps + us, rfrag: 'roughnessFactor=mix(vR,.34,smoothstep(.2,.9,uCook));', frag: 'float gn=vn(vRest*vec3(140.,140.,30.)); diffuseColor.rgb*=.72+.5*gn;' + (pig ? stripe + lit : cook) });
    const fur = softLight(new M({ vertexColors: true, roughness: .72, side: THREE.DoubleSide, color: kind === 'sow' ? '#e2b795' : '#ffffff' }), { key: pig ? 'pigfur' : 'boarfur', wrap: [.2, .16, .12], rim: .12, vertAO: true, spec: .5, vpars: 'varying vec3 vRest;', vert: 'vRest=position;', uniforms: { uShine: this.uShine }, pars: 'varying vec3 vRest;' + us + HERO_SHADERS.noise, frag: pig ? stripe + lit : '', nfrag: 'normal=normalize(vNormal); { vec3 vd=normalize(vViewPosition); normal=normalize(normal+vd*max(0.,.25-dot(normal,vd))); }' });
    this.meshes = {}; for (const [k, mat] of [['body', body], ['fur', fur]]) { const m = new THREE.SkinnedMesh(geo[pig ? 'pig' + k[0].toUpperCase() + k.slice(1) : k], mat); m.castShadow = m.receiveShadow = true; m.boundingSphere = new THREE.Sphere(V3(0, .6, 0), 2.6); m.renderOrder = 2; this.root.add(m); m.bind(sk, new THREE.Matrix4()); this.meshes[k] = m; }
    if (pig) this.b.head.scale.setScalar(1.22); this.root.visible = false; scene.add(this.root); this.pos = V3(); this.yaw = 0; this.k = { graze: 0, look: 0, limp: 0, spit: 0, threat: 0 }; this.reset();
  }
  reset() { this.state = 'graze'; this.act = 'root'; this.aware = 0; this.see = this.hear = 0; this.speed = 0; this.ph = Math.random(); this.path = []; this.wait = 2; this.fall = 0; this.gaze = 0; this.lookYaw = 0; this.uCook.value = 0; this.meshes.fur.visible = true; for (const q in this.k) this.k[q] = 0; this.vel = V3(); this.den = null; this.tm = 0; this.runs = 0; this.held = null; this.hp = this.kind === 'sow' ? 3 : 2; this.calm = 0; this.los = 0; this.clear = false; this.range = 0; this.jit = 0; }
  spawn(x, z) { this.reset(); this.home = [x, z]; this.pos.set(x, heightAt(x, z), z); this.yaw = Math.random() * 6.28; this.root.visible = true; }
  get dead() { return this.state === 'dead'; }
  get angry() { return ['warn', 'charge', 'skid', 'stun', 'guard', 'duel'].includes(this.state); }
  /* in a duel its fight decides what it looks like */
  get mood() { return this.state === 'duel' ? this.dz : this.state; }
  go(s, t = 0) { this.state = s; this.tm = t; }
  /* pick somewhere to bolt to: far from the hunter, on dry walkable land */
  flee(h) {
    this.go('flee'); this.aware = 1; let best = null; const away = Math.atan2(this.pos.x - h.x, this.pos.z - h.z);
    for (let i = 0; i < 26; i++) { const a = away + (Math.random() - .5) * (i < 16 ? 2.2 : 6), d = 32 + Math.random() * 20, x = this.pos.x + Math.sin(a) * d, z = this.pos.z + Math.cos(a) * d; if (!boarGround(x, z)) continue; const s = Math.hypot(x - h.x, z - h.z) - 8 * Math.random(); if (!best || s > best[0]) best = [s, x, z]; }
    if (best) { this.path = findPath(this.pos.x, this.pos.z, best[1], best[2]) || []; this.home = [best[1], best[2]]; }
  }
  /* ---- senses: eyes (wide field, blocked by cover, weak while rooting), ears (all round), nose (needs wind) ---- */
  sense(dt, h, who) {
    const dx = h.x - this.pos.x, dz = h.z - this.pos.z, d = this.d = Math.hypot(dx, dz), a = Math.abs(wrapA(Math.atan2(dx, dz) - this.yaw - this.gaze)); this.to = Math.atan2(dx, dz);
    this.range = 27 * (who.sneak ? .52 : 1) * (who.moving ? 1 : .6) * (who.running ? 1.2 : 1) * (who.cover ? .4 : 1) * lerp(1, .5, this.k.graze) * (1 - .4 * WORLDNOW.dark);
    if ((this.los -= dt) < 0) { this.los = .2; this.clear = d < 40 && lineClear(this.pos.x, this.pos.z, h.x, h.z, who.sneak ? .8 : 1.4); }
    this.see = this.clear ? sstep(2.1, 1.2, a) * clamp(1.12 - d / this.range, 0, 1) : 0; this.hear = clamp(1 - d / who.noise, 0, 1); this.smell = scentAt(this.pos, h, d);
    const s = this.see * 1.6 + this.hear * 1.5 + this.smell * 1.2; if (s > .01) this.why = this.see * 1.6 > this.hear * 1.5 ? 'sees you' : 'hears you'; this.aware = clamp(this.aware + (s > .01 ? s + .1 : -.15) * dt + (d < 2 ? 3 * dt : 0), 0, 1);
  }
  think(dt, h, who) {
    this.sense(dt, h, who); const d = this.d; let top = 0; this.tm -= dt; this.calm = Math.max(0, this.calm - dt); const sow = this.kind === 'sow', face = (r) => { const q = wrapA(this.to - this.yaw); this.yaw += clamp(q * Math.min(1, dt * 8), -r * dt, r * dt); return Math.abs(q); };
    if (sow && this.kids?.some(p => p.root.visible && !p.held && Math.hypot(p.pos.x - h.x, p.pos.z - h.z) < 5.5) && !this.angry && this.state !== 'flee') this.aware = 1;             // a piglet squeals
    if (who.safe && this.angry && this.state !== 'charge') { this.go('alert'); this.aware = .3; }                                                        // will not follow him to the fire
    switch (this.state) {
      case 'graze':
        if (this.aware >= 1) { this.decide(h, who); break; } if (this.aware > .3) { this.go('alert', 2); this.path = []; break; }
        // never just stands there: roots about, moves on, then lifts its head and has a look round
        if ((this.wait -= dt) < 0 || (this.act === 'walk' && !this.path.length)) {
          const r = Math.random(), was = this.act; this.act = was === 'scan' ? (r < .55 ? 'root' : 'walk') : r < .55 ? 'scan' : was === 'root' ? 'walk' : 'root'; this.wait = this.act === 'root' ? 3 + r * 5 : this.act === 'scan' ? 2.4 + r * 2.2 : 9; this.t0 = 0; this.swing = r < .5 ? 1 : -1;
          if (this.act === 'walk') for (let i = 0; i < 8; i++) { const a = Math.random() * 6.28, q = 3 + Math.random() * 8, x = this.home[0] + Math.cos(a) * q, z = this.home[1] + Math.sin(a) * q; if (boarGround(x, z)) { this.path = findPath(this.pos.x, this.pos.z, x, z) || []; break; } }
        }
        this.t0 = (this.t0 || 0) + dt; this.gaze += ((this.act === 'scan' ? this.swing * Math.sin(this.t0 * 1.7) * 1.05 : this.act === 'walk' ? .35 * Math.sin(this.t0 * 1.1) : 0) - this.gaze) * (1 - Math.exp(-dt * 5)); top = .72; break;
      case 'alert': // stares at whatever it noticed, turns to face it, takes a few steps to find out more
        if (this.aware >= 1) { this.decide(h, who); break; } if (this.aware < .14) { this.go('graze'); this.act = 'scan'; this.wait = 2; break; }
        if (this.see + this.hear > .01) this.mind = this.to; this.gaze += (clamp(wrapA((this.mind ?? this.yaw) - this.yaw), -1.1, 1.1) - this.gaze) * (1 - Math.exp(-dt * 7)); if (this.tm < 0) { const q = wrapA((this.mind ?? this.yaw) - this.yaw); this.yaw += clamp(q, -1.5 * dt, 1.5 * dt); if (this.tm < -1.4 && this.tm + dt >= -1.4 && d > 7) { const x = this.pos.x + Math.sin(this.mind ?? this.yaw) * 2.4, z = this.pos.z + Math.cos(this.mind ?? this.yaw) * 2.4; if (boarGround(x, z)) this.path = [[x, z]]; } if (this.tm < -5) this.tm = 1; } top = .7; break;
      case 'flee': top = 7; this.gaze = 0; if (!this.path.length) { this.go('alert', 2); this.aware = .5; } break;
      case 'warn': this.gaze = 0; face(5); this.k.paw = Math.sin(this.tm * 15); if (this.tm <= 0) { this.go('charge', 3.6); this.hit = false; this.path = []; } break;
      case 'charge': this.charge(dt, h, who); return;
      case 'skid': if (this.tm <= 0) { this.runs++; if (sow ? Math.hypot(h.x - (this.den ??= [...this.home])[0], h.z - this.den[1]) > 27 : this.runs > 1) { if (sow) { this.go('alert', 2); this.aware = .45; this.home = [...this.den]; this.path = findPath(this.pos.x, this.pos.z, ...this.den) || []; this.runs = 0; } else { this.runs = 0; this.flee(h); } } else { this.go('warn', .65); this.onWarn?.(this); } } break;
      case 'stun': this.gaze = .4 * Math.sin(this.tm * 9); if (this.tm <= 0) this.go('skid', .3); break;
      case 'guard': face(3); if (d < 13 && this.tm < 2 || this.tm < 0) { if (Math.hypot(h.x - this.den[0], h.z - this.den[1]) < 15) { this.go('warn', 1.1); this.onWarn?.(this); } else if (this.tm < 0) { this.go('alert', 2); this.aware = .4; this.home = [...this.den]; } } break;
    }
    this.move(dt, top);
  }
  decide(h, who) {
    this.path = []; this.runs = 0; if (who.safe) { this.flee(h); return; }
    if (this.kind === 'sow') { if (this.calm > 0) { this.flee(h); return; } if (this.d < 26) { { const K = (this.kids || []).filter(p => p.root.visible); this.den = K.length ? [K.reduce((a, p) => a + p.pos.x, 0) / K.length, K.reduce((a, p) => a + p.pos.z, 0) / K.length] : [...this.home]; } this.go('warn', 1.15); this.onWarn?.(this); } else { this.go('alert', 1); this.aware = .85; } }
    else if (this.d < 9 || (this.d < 17 && Math.random() < .4)) { this.go('warn', .95); this.onWarn?.(this); } else { this.flee(h); this.onBolt?.(this); }
  }
  /* head down and committed: it can hardly turn in the last few metres, so sidestep late */
  charge(dt, h, who) {
    const d = this.d, q = wrapA(this.to - this.yaw), r = (d > 5.5 ? 2.6 : .5) * dt; if (Math.abs(q) < 1.5) this.yaw += clamp(q, -r, r); this.gaze = 0; this.speed += (8.2 - this.speed) * (1 - Math.exp(-dt * 3.2)); const s = Math.sin(this.yaw), c = Math.cos(this.yaw), nx = this.pos.x + s * this.speed * dt, nz = this.pos.z + c * this.speed * dt; let bump = !walkable(nx, nz);
    if (!bump) { const a = nx + HALF >> 2, b = nz + HALF >> 2; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) for (const o of SOLID.get((a + i) + ',' + (b + j)) || []) { const ex = o.x - nx, ez = o.z - nz, m = Math.hypot(ex, ez); if (m < o.r + .42) { if ((ex * s + ez * c) / m > .72) bump = true; else { this.pos.x -= ex / m * (o.r + .43 - m); this.pos.z -= ez / m * (o.r + .43 - m); } } } }
    if (bump) { const hard = this.speed > 4.5; this.speed = 0; this.go(hard ? 'stun' : 'skid', hard ? 1.9 : .6); if (hard) this.onStun?.(this); return; }
    this.pos.x = nx; this.pos.z = nz; this.vel.set(s * this.speed, 0, c * this.speed);
    if (!this.hit && d < .95 && this.speed > 3) { if (this.onHit?.(this, s, c)) { this.hit = true; if (this.state !== 'charge') { this.speed *= .3; return; } /* cut down or stunned by a blade as it hit */ if (this.kind === 'sow') { this.go('guard', 6); this.speed *= .6; return; } this.runs = 9; } }
    if ((Math.abs(q) > 1.5 && d > 2.4) || this.tm <= 0) this.go('skid', 1.05);
  }
  move(dt, top) {
    let want = 0; const ox = this.pos.x, oz = this.pos.z;
    if (this.path.length && top) { const [tx, tz] = this.path[0], dx = tx - ox, dz = tz - oz, l = Math.hypot(dx, dz); if (l < (top > 2 ? 1 : .3)) this.path.shift(); else { const q = wrapA(Math.atan2(dx, dz) - this.yaw), r = (top > 2 ? 7 : 2.6) * dt; this.yaw += clamp(q * Math.min(1, dt * 9), -r, r); want = top * Math.max(.2, Math.cos(clamp(q, -1.4, 1.4))); this.turn = q; } }
    this.speed += (want - this.speed) * (1 - Math.exp(-dt * (this.state === 'skid' ? 2.4 : top > 2 ? 4.5 : 4))); if (this.speed < .015) this.speed = 0;
    let nx = ox + Math.sin(this.yaw) * this.speed * dt, nz = oz + Math.cos(this.yaw) * this.speed * dt; const a = nx + HALF >> 2, b = nz + HALF >> 2, w = .35 * Math.min(1, this.sc + .2); for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) for (const c of SOLID.get((a + i) + ',' + (b + j)) || []) { const ex = nx - c.x, ez = nz - c.z, q = Math.hypot(ex, ez), m = c.r + w; if (q < m && q > 1e-3) { nx = c.x + ex / q * m; nz = c.z + ez / q * m; } }
    if (walkable(nx, nz) || !walkable(ox, oz)) { this.pos.x = nx; this.pos.z = nz; } else if (this.path.length) { this.path.shift(); }
    if (dt > 0) this.vel.set((this.pos.x - ox) / dt, 0, (this.pos.z - oz) / dt);
  }
  /* piglets: trail their mother, root when she stops, huddle when she fights */
  tag(dt, mom, i) {
    const a = mom.yaw + Math.PI + (i - 1.5) * .75, r = 1.25 + (i % 2) * .7, hud = mom.angry, tx = hud ? (mom.den ?? mom.home)[0] + Math.cos(i * 1.6) * .55 : mom.pos.x + Math.sin(a) * r, tz = hud ? (mom.den ?? mom.home)[1] + Math.sin(i * 1.6) * .55 : mom.pos.z + Math.cos(a) * r, d = Math.hypot(tx - this.pos.x, tz - this.pos.z); this.jit -= dt;
    if (d > 14 && this.jit < 0) { this.jit = 1.2; this.path = findPath(this.pos.x, this.pos.z, tx, tz) || []; } else if (d < 14) { this.go0 = d > (this.go0 ? .35 : 1.0); this.path = this.go0 ? [[tx, tz]] : []; }
    this.state = d > 1.4 || hud ? 'follow' : 'graze'; this.act = mom.state === 'alert' || hud ? 'scan' : 'root'; this.gaze = this.act === 'scan' ? .5 * Math.sin(this.ph * 6 + performance.now() * .002 + i) : 0; this.move(dt, d > 4 ? 6.6 : d > 1.6 ? 2.6 : 1.0);
  }
  pose(dt, t) {
    const b = this.b, k = this.k, e = 1 - Math.exp(-dt * 5), dead = this.dead, set = (q, v) => k[q] += (v - k[q]) * e, thr = this.mood === 'warn' || this.mood === 'charge'; set('graze', this.state === 'graze' && this.act === 'root' && this.speed < .35 ? 1 : 0); set('look', this.mood === 'alert' || this.state === 'guard' || (this.state === 'graze' && this.act === 'scan') ? 1 : 0); set('threat', thr ? 1 : 0); k.limp += ((this.limp ? 1 : 0) - k.limp) * e; k.spit += ((this.spit ? 1 : 0) - k.spit) * (this.spit ? 1 : e);
    const v = this.speed / Math.sqrt(this.sc), run = sstep(1.6, 4, v), mv = Math.min(1, v / .45) * (dead ? 0 : 1); this.ph = (this.ph + dt * lerp(1.9 * Math.min(1.6, Math.max(v, .3) / .62) * .55, 2.7, run) * (v ? 1 : 0) / Math.sqrt(this.sc)) % 1;
    const A = lerp(.34, .72, run) * mv, L = { HL: [0, 0], FL: [.25, .45], HR: [.5, .13], FR: [.75, .58] };
    for (const q in L) {
      const f = (this.ph + lerp(L[q][0], L[q][1], run)) * 6.2832, sw = Math.max(0, -Math.sin(f)) * mv * lerp(.8, 1.25, run), F = q[0] === 'F', s = q[1] === 'L' ? 1 : -1, sp = k.spit, lm = k.limp, d = this.fall * (F ? .25 : -.2) * (s > 0 ? 1 : .4) * (1 - lm) * (1 - sp), pw = q === 'FR' && this.mood === 'warn' ? .5 + .5 * (k.paw || 0) : 0;
      b[q + 'a'].rotation.set(-A * Math.cos(f) + d + sp * (F ? -1.15 : 1.05) + lm * (F ? -.55 : .42) + (pw - .3 * (pw > 0)) * .55, 0, lm * .06); b[q + 'b'].rotation.set((F ? -.45 : .6) * sw + d * .6 + sp * (F ? .25 : .1) - pw * .25, 0, lm * .22); b[q + 'c'].rotation.set((F ? 1.05 : -.85) * sw + this.fall * .25 + sp * (F ? .4 : -.5) + pw * .6, 0, lm * .8);
    }
    const g = k.graze * (1 - run), nib = Math.sin(t * 7 + this.sc * 40) * .035 * g + Math.sin(t * 1.3) * .05 * g, ly = dead ? 0 : clamp(this.gaze, -1.15, 1.15), lm = k.limp, th = k.threat, snort = th * Math.sin(t * 21) * .03;
    b.root.position.copy(this.rest); b.root.position.y += (.012 * Math.sin(this.ph * 12.566) * mv + run * .05 * Math.sin(this.ph * 6.283)); b.root.rotation.set(run * .10 * Math.sin(this.ph * 6.283 + .6) + g * .05, -lm * .22, 0); b.chest.rotation.set(-run * .14 * Math.sin(this.ph * 6.283 + .2) + g * .10 + th * .05, lm * .42 + clamp(this.turn || 0, -.5, .5) * mv * .3 + ly * .12, 0);
    b.neck.rotation.set(g * .44 + nib - k.look * .22 + this.fall * .12 + th * .26, ly * .48 + lm * .25, 0); b.head.rotation.set(g * .34 + nib - k.look * .06 + this.fall * .1 + th * .16 + snort, ly * .42 + lm * .2, 0); b.tail.rotation.set(run * -.9 - th * .8, 0, Math.sin(t * 5) * .25 * (dead ? 0 : 1));
  }
  /* put the root on the ground (tilted with the slope, rolled over once hit) */
  ground(dt) {
    this.pos.y += (heightAt(this.pos.x, this.pos.z) - this.pos.y) * (1 - Math.exp(-dt * 14)); const s = Math.sin(this.yaw), c = Math.cos(this.yaw), p = Math.atan2(heightAt(this.pos.x - s * .4, this.pos.z - c * .4) - heightAt(this.pos.x + s * .4, this.pos.z + c * .4), .8); this.pitch = lerp(this.pitch || 0, p, 1 - Math.exp(-dt * 8));
    const f = this.fall * 1.5, m = this.root.matrix; m.compose(V3(this.pos.x, this.pos.y + (this.hop || 0) + .13 * Math.sin(f) + Math.sin(Math.min(1, this.fall) * Math.PI) * .12, this.pos.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(this.pitch - (this.rear || 0), this.yaw, f, 'YXZ')), V3(this.sc, this.sc, this.sc)); this.root.matrixWorldNeedsUpdate = true;
  }
  center() { return V3(0, .45, 0).applyMatrix4(this.root.matrix); }
}
const boarGround = (x, z) => { const h = heightAt(x, z); return Math.abs(x) < 190 && Math.abs(z) < 190 && h > 1.7 && h < 13 && walkable(x, z) && slopeAt(x, z) < .5 && waterDepth(x, z) < 0; };

/* what an animal can see right now, drawn on the ground */
class SightFan {
  constructor(scene) { const n = this.n = 30, m = this.m = 7, g = new THREE.BufferGeometry(), I = [], e = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((n + 1) * (m + 1) * 3), 3)); for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const s = Math.abs(i / n * 2 - 1); e.push((1 - sstep(.55, 1, s)) * (.35 + .65 * j / m)); if (i < n && j < m) { const a = i * (m + 1) + j; I.push(a, a + 1, a + m + 1, a + 1, a + m + 2, a + m + 1); } } g.setAttribute('aE', new THREE.Float32BufferAttribute(e, 1)); g.setIndex(I); this.o = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms: { c: { value: new THREE.Color() }, a: { value: 0 } }, vertexShader: 'attribute float aE; varying float e; void main(){ e=aE; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying float e; uniform vec3 c; uniform float a; void main(){ gl_FragColor=vec4(c,a*e); }' })); this.o.frustumCulled = false; this.o.renderOrder = 19; this.o.visible = false; scene.add(this.o); this.r = 0; this.a = 0; }
  update(dt, b, on) {
    this.a += ((on ? .30 : 0) - this.a) * (1 - Math.exp(-dt * 5)); this.o.visible = this.a > .01; if (!this.o.visible) return; this.r += (b.range * 1.08 - this.r) * (1 - Math.exp(-dt * 6)); const p = this.o.geometry.attributes.position, y = b.yaw + b.gaze; let k = 0; for (let i = 0; i <= this.n; i++) { const a = y + (i / this.n * 2 - 1) * 1.85, s = Math.sin(a), c = Math.cos(a); for (let j = 0; j <= this.m; j++) { const r = .5 + (this.r - .5) * j / this.m, x = b.pos.x + s * r, z = b.pos.z + c * r; p.setXYZ(k++, x, Math.max(heightAt(x, z), waterAt(x, z) || 0) + .12, z); } } p.needsUpdate = true; this.o.material.uniforms.a.value = this.a; this.o.material.uniforms.c.value.set(b.aware > .7 || b.angry ? '#ff4a2a' : b.aware > .3 ? '#ffab3a' : '#fff0b8');
  }
}
