/* ===== The first goal: hike to the falls, choose a spot, build and light a campfire ===== */
/* flames, smoke, sparks and the stones and sticks they rise from */
class Campfire {
  constructor(scene) {
    const r = mulberry(31), g = this.g = new THREE.Group(); g.visible = false; scene.add(g); this.stones = []; this.sticks = []; this.lit = 0; this.scene = scene;
    const plain = (key, spec) => softLight(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9 }), { key: 'camp' + key, vertAO: true, rim: .1, spec, pars: '', frag: 'diffuseColor.rgb*=.7+.6*texture2D(uNoise,vWP.xz*.9+vWP.y*.7).r;' });
    const mat = this.mat = plain('fire', .4);
    for (let i = 0; i < 10; i++) {
      const a = i / 10 * 6.283 + r() * .12, s = .15 + r() * .045, geo = rockGeo(100 + i * 7, 4, .8), n = geo.attributes.position.count, c = new Float32Array(n * 3), p = geo.attributes.position, k = .85 + r() * .4;
      const dx = Math.cos(a), dz = Math.sin(a); for (let j = 0; j < n; j++) { const soot = clamp(.62 + .55 * (p.getX(j) * dx + p.getZ(j) * dz), .22, 1) * k; c.set([.34 * soot, .30 * soot, .265 * soot], j * 3); }
      geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); const m = new THREE.Mesh(geo, mat); m.position.set(dx * .56, .05, dz * .56); m.scale.setScalar(s); m.castShadow = m.receiveShadow = true; g.add(m); this.stones.push(m);
    }
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * 6.283 + r() * .3, L = .72 + r() * .16, G = new Geo(), low = i > 5, out = low ? .34 : .36, top = low ? V3(-Math.cos(a) * .22, .13 + .03 * i, -Math.sin(a) * .22) : V3(-Math.cos(a) * .05, L * .82, -Math.sin(a) * .05), bot = V3(Math.cos(a) * out, low ? .06 : .0, Math.sin(a) * out), pts = [0, .33, .66, 1].map(t => bot.clone().lerp(top, t).add(V3(Math.sin(t * 5 + i) * .012, 0, Math.cos(t * 4 + i) * .012)));
      G.tube(pts, [.042, .044, .038, .026], 7, (q, k) => RGB(.30, .19, .11).multiplyScalar((.65 + .5 * ((k * 3 + q) % 4) / 4) * (low ? .6 : 1 - .18 * q)), () => 0, q => .7); const tip = G.v(pts[3], top.clone().normalize(), RGB(.55, .40, .24)); for (let k = 0; k < 7; k++) G.i.push(tip, 21 + (k + 1) % 7, 21 + k);
      const m = new THREE.Mesh(G.build(), mat); m.castShadow = m.receiveShadow = true; g.add(m); this.sticks.push(m);
    }
    const uf = this.u = { ...U, uL: { value: 0 } };
    // ember bed
    const bed = new THREE.Mesh(new THREE.CircleGeometry(.42, 24).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: uf, vertexShader: 'varying vec2 p; void main(){ p=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 p; uniform float uL,uTime; uniform sampler2D uNoise; void main(){ float n=texture2D(uNoise,p*.9).b, b=texture2D(uNoise,p*.35+uTime*.03).r; float h=smoothstep(.12,.5,n)*smoothstep(.3,.65,b)*uL; gl_FragColor=vec4(mix(vec3(.03,.025,.02),vec3(4.,.85,.10),h),smoothstep(.42,.28,length(p))*min(1.,uL*2.)); }' })); bed.position.y = .055; bed.renderOrder = 6; g.add(bed);
    // flame tongues: camera-facing cards shaped by rising noise, premultiplied so they read in daylight
    const nF = 5, fg = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1, 1, 1)); fg.instanceCount = nF; fg.setAttribute('aS', new THREE.InstancedBufferAttribute(Float32Array.from([0, 0, 1, .1, .15, .06, .72, .4, -.14, .05, .68, .7, .05, -.12, .62, .25, -.05, .14, .55, .9]), 4));
    const fl = new THREE.Mesh(fg, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: uf,
      vertexShader: 'attribute vec4 aS; varying vec2 vU; varying float vS; uniform float uL; void main(){ vU=uv; vS=aS.w; vec3 c=(modelMatrix*vec4(aS.x,.05,aS.y,1.)).xyz; vec3 rt=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0])); vec3 up=normalize(vec3(viewMatrix[0][1],viewMatrix[1][1]+.75,viewMatrix[2][1])); float s=aS.z*uL; vec3 w=c+rt*position.x*.92*s*(.6+.4*uL)+up*uv.y*1.25*s; w+=normalize(cameraPosition-c)*(.12+aS.w*.05); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }',
      fragmentShader: `varying vec2 vU; varying float vS; uniform float uTime,uL; uniform sampler2D uNoise;
        void main(){ float t=uTime*1.05+vS*7., y=vU.y; float n=texture2D(uNoise,vec2(vU.x*.42+vS,y*.40-t*.55)).r*.62+texture2D(uNoise,vec2(vU.x*.95-vS,y*.75-t*.98)).g*.38;
          float x=(vU.x-.5)*2.+(n-.5)*1.5*y+sin(t*2.6+y*4.)*.10*y; float w=.62*pow(1.-y,.62)*smoothstep(-.05,.16,y)+.02; float d=1.-abs(x)/w; d-=smoothstep(.15,1.,y)*(1.-n)*1.25; float a=smoothstep(0.,.32,d); float heat=clamp(d*1.15+(1.-y)*.42-.18,0.,1.);
          vec3 c=mix(vec3(.95,.07,.006),vec3(1.75,.42,.03),smoothstep(.1,.5,heat)); c=mix(c,vec3(2.5,1.35,.28),smoothstep(.62,1.,heat)); a*=smoothstep(1.,.8,y)*min(1.,uL*2.); gl_FragColor=vec4(c*a,a*mix(.75,.95,heat)); }`,
    })); fl.frustumCulled = false; fl.renderOrder = 16; g.add(fl);
    // smoke and sparks
    const cloud = (n, vs, fs, order, prem) => { const q = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1)); q.instanceCount = n; q.setAttribute('aS', new THREE.InstancedBufferAttribute(Float32Array.from({ length: n * 4 }, () => r()), 4)); const m = new THREE.Mesh(q, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: uf, vertexShader: vs, fragmentShader: fs, ...(prem ? { blending: THREE.AdditiveBlending } : {}) })); m.frustumCulled = false; m.renderOrder = order; g.add(m); };
    cloud(26, 'attribute vec4 aS; varying vec2 vU; varying float vA,vR; uniform float uTime,uL; void main(){ vU=uv; vR=aS.x; float l=fract(aS.w+uTime*(.085+.03*aS.x)); vec3 c=(modelMatrix*vec4((aS.x-.5)*.2,.95+l*7.5,(aS.z-.5)*.2,1.)).xyz; c.xz+=vec2(.8,.5)*(l*l*3.2)+vec2(sin(uTime*.7+aS.y*6.+l*5.),cos(uTime*.6+aS.x*6.+l*4.))*.35*l; vA=smoothstep(0.,.12,l)*pow(1.-l,1.4)*.30*uL; vec4 m=viewMatrix*vec4(c,1.); float s=.35+2.5*l; m.xy+=(uv-.5)*s; gl_Position=projectionMatrix*m; }',
      'varying vec2 vU; varying float vA,vR; uniform sampler2D uNoise; uniform float uTime; uniform vec3 uAmb; void main(){ float d=length(vU-.5)*2.; float n=texture2D(uNoise,vU*.28+vR+uTime*.02).r; gl_FragColor=vec4(vec3(.62,.62,.63)*mix(uAmb,vec3(.55,.42,.34),.12),vA*smoothstep(1.,.2,d+(n-.5)*1.1)); }', 17);
    cloud(34, 'attribute vec4 aS; varying vec2 vU; varying float vA; uniform float uTime,uL; void main(){ vU=uv; float l=fract(aS.w+uTime*(.35+.4*aS.x)); vec3 c=(modelMatrix*vec4((aS.x-.5)*.35,.35+l*(1.4+1.6*aS.y),(aS.z-.5)*.35,1.)).xyz; c.xz+=vec2(sin(uTime*3.+aS.x*20.+l*6.),cos(uTime*2.6+aS.y*20.+l*5.))*.22*l+vec2(.8,.5)*l*l*.7; vA=(1.-l)*uL*step(aS.y,.75); vec4 m=viewMatrix*vec4(c,1.); m.xy+=(uv-.5)*(.045+.0006*-m.z); gl_Position=projectionMatrix*m; }',
      'varying vec2 vU; varying float vA; void main(){ gl_FragColor=vec4(vec3(5.,1.9,.35),vA*smoothstep(1.,.2,length(vU-.5)*2.)); }', 18, true);
    this.light = new THREE.PointLight('#ff8a3a', 0, 16, 1.7); this.light.position.set(0, 1.0, 0); scene.add(this.light);
    // placement ghost
    this.ghostM = new THREE.MeshBasicMaterial({ color: '#8dff9a', transparent: true, opacity: .55, depthWrite: false, fog: false }); this.ghost = new THREE.Group(); this.ghost.visible = false; for (const m of [...this.stones, ...this.sticks]) { const c = new THREE.Mesh(m.geometry, this.ghostM); c.position.copy(m.position); c.scale.copy(m.scale); c.renderOrder = 21; this.ghost.add(c); } scene.add(this.ghost);
  }
  at(x, z) { const y = heightAt(x, z); this.g.position.set(x, y, z); this.light.position.set(x, y + 1, z); this.x = x; this.z = z; }
  /* 0..1: stones settle one by one, then the sticks are stacked */
  progress(p) {
    this.g.visible = p > 0; const pop = (m, a, s, drop) => { const t = clamp((p - a) / .06, 0, 1); m.visible = t > 0; if (s) m.scale.setScalar(s); m.position.y = (m.userData.y ??= m.position.y) + drop * (1 - t) * (1 - t); };
    this.stones.forEach((m, i) => pop(m, .02 + i * .052, 0, .28)); this.sticks.forEach((m, i) => pop(m, .56 + ((i + 3) % 9) * .043, 0, .35)); U.uCamp.value.set(this.x, this.z, 2.4 * sstep(0, .4, p), 0);
  }
  update(dt, t, on) { this.lit += ((on ? this.level ?? 1 : 0) - this.lit) * (1 - Math.exp(-dt * (on ? 1.1 : 6))); if (this.lit < .004) this.lit = 0; this.u.uL.value = this.lit; this.light.distance = 16 + 12 * WORLDNOW.dark; this.light.intensity = this.lit * (1 + .35 * WORLDNOW.dark) * (17 + 3.2 * Math.sin(t * 11) + 2.4 * Math.sin(t * 17.3 + 1) + 2 * Math.sin(t * 6.1)); }
}

/* add or remove one solid object from the walking grid */
function setSolid(c, on) {
  const [a, b] = cellOf(c.x, c.z), W = Math.max(2, Math.ceil((c.r + .4) / GC)), key = (c.x + HALF >> 2) + ',' + (c.z + HALF >> 2);
  if (on) { c.saved = []; for (let j = -W; j <= W; j++) for (let i = -W; i <= W; i++) { const u = a + i, v = b + j, k = v * NG + u; if (u >= 0 && v >= 0 && u < NG && v < NG && Math.hypot((u + .5) * GC - GH - c.x, (v + .5) * GC - GH - c.z) < c.r + .4) { c.saved.push([k, COST[k]]); COST[k] = 0; } } c.keys = []; const K = Math.max(0, Math.ceil((c.r - 1) / 4)); for (let j = -K; j <= K; j++) for (let i = -K; i <= K; i++) { const q = ((c.x + HALF >> 2) + i) + ',' + ((c.z + HALF >> 2) + j); if (!SOLID.has(q)) SOLID.set(q, []); SOLID.get(q).push(c); c.keys.push(q); } }
  else { (c.saved || []).forEach(([k, v]) => COST[k] = v); for (const q of c.keys || [key]) { const l = SOLID.get(q) || [], i = l.indexOf(c); if (i >= 0) l.splice(i, 1); } }
}

/* why a fire cannot go here, or '' when it can */
function fireProblem(x, z) {
  if (Math.hypot(x - FALL.x, z + 53) > 38 || z < FALL.lipZ + 4) return 'Too far from the waterfall';
  if (waterDepth(x, z) > -.22) return 'Too wet here';
  if (slopeAt(x, z) > .3) return 'Too steep here';
  for (const c of COLLIDERS) if (Math.hypot(c.x - x, c.z - z) < c.r + 1.25) return 'Something is in the way';
  for (const l of SOLID.values()) for (const c of l) if (c.r > 2 && Math.hypot(c.x - x, c.z - z) < c.r + 2.4) return 'Too close to a building';
  return walkable(x, z) ? '' : 'Something is in the way';
}

/* goal flow: seek -> ready -> placing -> walking -> building -> done */
class CampQuest {
  constructor({ scene, hero, rts, flora, camera, canvas, say, saved }) {
    Object.assign(this, { hero, rts, flora, camera, canvas, say }); this.fire = new Campfire(scene); this.state = 'seek'; this.p = 0; this.solid = null; this.home = null; this.ring = new GroundRing(scene, '#9dffaa', 1.15, 1.35, 56); this.goal = new GroundRing(scene, '#ffd58a', 5.4, 6.2, 72); this.dirty = true;
    if (saved && !isNaN(saved[0]) && !fireProblem(saved[0], saved[1])) { this.found(saved[0], saved[1]); this.fire.lit = 1; }
  }
  get busy() { return this.state === 'placing'; }
  /* every fire that burns: the first one, and those built later (`more`). `near` gives the one closest to somebody */
  get hearths() { return this.home ? [{ id: '', at: this.home, fire: this.fire }, ...(this.more?.() || [])] : []; }
  close(p) { let b = null; for (const f of this.hearths) { const d = Math.hypot(p.x - f.at[0], p.z - f.at[1]); if (!b || d < b.d) b = { ...f, d }; } return b; }
  near(p) { return this.close(p)?.at || this.home; }
  within(p, r) { const f = this.close(p); return !!f && f.d < r; }
  found(x, z) { this.home = [x, z]; this.fire.at(x, z); this.fire.progress(1); this.solid = { x, z, r: .72 }; setSolid(this.solid, true); this.flora.clear(x, z, 2.4); this.state = 'done'; this.p = 1; this.dirty = true; }
  reset() { if (this.solid) setSolid(this.solid, false); this.solid = null; this.home = null; this.p = 0; this.fire.lit = 0; this.fire.g.visible = false; this.fire.ghost.visible = false; U.uCamp.value.z = 0; this.state = 'seek'; this.dirty = true; }
  begin() {
    if (this.state === 'placing') return this.cancel(); if (this.state === 'seek') { this.say('Hike to the base of the waterfall first'); return; } if (this.state !== 'ready' && this.state !== 'done') return; if (this.blocked?.()) { this.say('Finish with the boar first'); return; }
    this.back = this.state; this.state = 'placing'; this.hero.stop(); this.dirty = true; this.rts.td = clamp(this.rts.td, 18, 34); this.cur = null;
    if (Math.hypot(this.hero.pos.x - CAMP.x, this.hero.pos.z - CAMP.z) > 30) { this.rts.follow = false; this.rts.tf.set(CAMP.x, 0, CAMP.z); }
  }
  cancel() {
    if (this.state === 'placing') this.state = this.back; else if (this.state === 'walking' || this.state === 'building') { this.hero.stop(); this.hero.work = 0; if (this.solid) { setSolid(this.solid, false); this.solid = null; } this.p = 0; this.fire.g.visible = false; U.uCamp.value.z = 0; this.state = 'ready'; if (this.home) { this.found(...this.home); } this.say('Stopped building'); } this.fire.ghost.visible = false; this.dirty = true;
  }
  aim(g) { this.cur = g && { x: g.x, z: g.z, why: fireProblem(g.x, g.z) || (this.hearths.slice(1).some(f => Math.hypot(f.at[0] - g.x, f.at[1] - g.z) < 16) ? 'Too close to the other fire' : '') }; }
  place(g) {
    this.aim(g); if (!this.cur) return; const { x, z, why } = this.cur; if (why) { this.say(why); return; }
    // stand on the near side so the hero faces the fire with the falls behind it
    let best = null; for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, sx = x + Math.cos(a) * 1.18, sz = z + Math.sin(a) * 1.18; if (!walkable(sx, sz) || waterDepth(sx, sz) > .05) continue; const c = Math.hypot(sx - this.hero.pos.x, sz - this.hero.pos.z); if (!best || c < best[0]) best = [c, sx, sz]; }
    if (!best) { this.say('No room to kneel here'); return; } const end = this.hero.goTo(best[1], best[2]); if (!end || Math.hypot(end[0] - best[1], end[1] - best[2]) > 1) { this.hero.stop(); this.say('No way to get there'); return; }
    if (this.solid) { setSolid(this.solid, false); this.solid = null; } this.stand = [best[1], best[2]]; this.spot = [x, z]; this.fire.lit = 0; this.fire.g.visible = false; U.uCamp.value.z = 0; this.fire.at(x, z); this.fire.ghost.position.copy(this.fire.g.position); this.ghostOk(true); this.state = 'walking'; this.rts.follow = true; this.dirty = true;
  }
  ghostOk(ok) { this.fire.ghostM.color.set(ok ? '#8dff9a' : '#ff6a4d'); this.ring.m.material.uniforms.c.value.set(ok ? '#9dffaa' : '#ff6a4d'); }
  update(dt, t) {
    const h = this.hero, f = this.fire; let ring = 0;
    if (this.state === 'seek' && Math.hypot(h.pos.x - FALL.x, h.pos.z + 53) < 26 && h.pos.y < 12) { this.state = 'ready'; this.dirty = true; this.onReach?.(); }
    if (this.state === 'placing') { f.ghost.visible = !!this.cur; if (this.cur) { f.ghost.position.set(this.cur.x, heightAt(this.cur.x, this.cur.z), this.cur.z); this.ghostOk(!this.cur.why); this.ring.set(this.cur.x, this.cur.z, 1, .9); ring = 1; } }
    if (this.state === 'walking') {
      f.ghost.visible = true; this.ring.set(this.spot[0], this.spot[1], 1, .6 + .3 * Math.sin(t * 5)); ring = 1;
      if (!h.path.length) { const d = Math.hypot(h.pos.x - this.stand[0], h.pos.z - this.stand[1]); if (d < 1) { this.state = 'building'; this.p = 0; f.ghost.visible = false; this.flora.clear(...this.spot, 2.4); this.solid = { x: this.spot[0], z: this.spot[1], r: .72 }; setSolid(this.solid, true); this.dirty = true; this.rts.td = Math.min(this.rts.td, 18); } else this.cancel(); }
    }
    if (this.state === 'building') {
      const ty = Math.atan2(this.spot[0] - h.pos.x, this.spot[1] - h.pos.z), d = Math.atan2(Math.sin(ty - h.yaw), Math.cos(ty - h.yaw)); h.yaw += d * (1 - Math.exp(-dt * 7)); h.work = 1; this.p += dt / 9; f.progress(clamp(this.p, .001, 1));
      if (this.p >= 1) { const first = !this.home; setSolid(this.solid, false); this.found(...this.spot); h.work = 0; f.lit = .02; this.glow = 1.2; this.onFound?.(first); }
    }
    if (this.glow > 0) this.glow -= dt; f.update(dt, t, this.state === 'done' || (this.state === 'placing' && this.back === 'done'));
    if (!ring) this.ring.m.visible = false; if (this.state === 'seek') this.goal.set(CAMP.x, CAMP.z, 1 + .05 * Math.sin(t * 2.4), .55 + .25 * Math.sin(t * 2.4)); else this.goal.m.visible = false;
  }
}
