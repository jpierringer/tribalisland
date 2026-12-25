/* ===== The turning of the day: a clock that drives the sun, two moons, the sky, all the light, and what comes out at night =====
   One day lasts twelve minutes of real time, so an hour on the island lasts half a minute (HOUR, in seconds). Hunger, thirst, pig feed and the stork's appetite are set so that they keep the pace of a real minute, not of the short day. The island lies near the equator and the world does
   not tilt, so every day is alike: sunrise in the east (+X) at six, noon overhead, sunset at six. */
const HOUR = 30, LAT = 14 * Math.PI / 180, WAKE = 6.25;
const sunAt = h => { const a = (h - 6) / 12 * Math.PI; return V3(Math.cos(a), Math.sin(a) * Math.cos(LAT), Math.sin(a) * Math.sin(LAT)); };
/* by height of the sun: horizon, zenith, tint for things that carry their own colour, sky fill, ground fill, fill strength, bounce, exposure */
const SKYKEY = [
  [-.32, [.018, .040, .105], [.0035, .008, .030], [.085, .125, .26], '#7f9de0', '#26314a', .52, 1.05, 2.25],
  [-.10, [.085, .070, .175], [.018, .030, .105], [.17, .18, .34], '#8391d8', '#2b2b42', .38, .85, 1.95],
  [.00, [.62, .27, .19], [.075, .115, .30], [.52, .40, .46], '#b9a5d6', '#5b4744', .45, .62, 1.62],
  [.14, [.86, .52, .30], [.13, .29, .56], [.92, .74, .60], '#e2d3dc', '#75664a', .52, .50, 1.44],
  [.45, [.521, .745, .823], [.16, .42, .74], [1, 1, 1], '#cfe8ff', '#7d7a45', .60, .46, 1.38],
].map(k => [k[0], new THREE.Color(...k[1]), new THREE.Color(...k[2]), new THREE.Color(...k[3]), new THREE.Color(k[4]), new THREE.Color(k[5]), k[6], k[7], k[8]]);
const LOW_SUN = new THREE.Color('#ff8a3c'), HIGH_SUN = new THREE.Color('#ffe0ae'), MOONLIGHT = new THREE.Color('#9fbcff');
class Day {
  constructor({ scene, sun, hemi, pipe, env }) { Object.assign(this, { scene, sun, hemi, pipe, env }); this.h = 8; this.envH = -9; this.qh = -9; this.apply(); }
  get hour() { return this.h % 24; }
  get n() { return Math.floor(this.h / 24) + 1; }
  get up() { return this.hour >= 6.4 && this.hour <= 17.6; }          // high enough to throw a shadow that can be read
  get dark() { return this.hour >= 18.4 || this.hour < 5.4; }
  get words() { const h = this.hour; return h < 4 ? 'the dead of night' : h < 5.5 ? 'before dawn' : h < 7 ? 'sunrise' : h < 11 ? 'morning' : h < 13 ? 'midday' : h < 17 ? 'afternoon' : h < 18.5 ? 'sunset' : h < 21 ? 'evening' : 'night'; }
  /* what a sundial can tell: to the nearest ten minutes */
  get read() { const m = Math.round(this.hour * 6) * 10, h = Math.floor(m / 60); return `${(h + 11) % 12 + 1}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; }
  /* the clock on the screen, to the minute: one goes by every two and a half seconds */
  get clock() { const m = Math.floor(this.hour * 60 + 1e-6), h = Math.floor(m / 60); return `${(h + 11) % 12 + 1}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; }
  tick(dt) { this.h += dt / HOUR; this.apply(); }
  apply(force) {
    // the sun moves in small steps, so the edges of shadows do not shimmer
    const q = Math.round(this.h * 75) / 75; if (q === this.qh && !force) return; this.qh = q; const h = q % 24, d = sunAt(h), s = Math.sin((h - 6) / 12 * Math.PI), day = s > 0;
    let i = 0; while (i < SKYKEY.length - 2 && s > SKYKEY[i + 1][0]) i++; const A = SKYKEY[i], B = SKYKEY[i + 1], k = sstep(A[0], B[0], s), mix = (c, j) => c.lerpColors(A[j], B[j], k);
    mix(HORIZON, 1); mix(U.uZen.value, 2); mix(U.uAmb.value, 3); mix(this.hemi.color, 4); mix(this.hemi.groundColor, 5); this.hemi.intensity = lerp(A[6], B[6], k); this.scene.environmentIntensity = lerp(A[7], B[7], k); this.pipe.mOut.uniforms.toneMappingExposure.value = lerp(A[8], B[8], k);
    const m = (h + 6) % 24 / 12 * Math.PI, moon = U.uMoon.value.set(Math.cos(m), Math.sin(m) * .9, -Math.sin(m) * .42).normalize(), m2 = m * 1.07 + .16; U.uMoon2.value.set(Math.cos(m2), Math.sin(m2) * .9, -Math.sin(m2) * .1).normalize();
    const key = day ? d : moon.clone(); key.y = Math.max(key.y, .1); SUN.copy(key.normalize()); const p = day ? sstep(0, .17, s) : sstep(.03, .26, -s);
    if (day) { this.sun.color.lerpColors(LOW_SUN, HIGH_SUN, sstep(.04, .5, s)); this.sun.intensity = 4.3 * p; SUN_COLOR.copy(this.sun.color).multiplyScalar(p); } else { this.sun.color.copy(MOONLIGHT); this.sun.intensity = 1.7 * p; SUN_COLOR.copy(MOONLIGHT).multiplyScalar(.16 * p); }
    WORLDNOW.dark = sstep(.05, -.2, s); U.uStar.value = sstep(-.03, -.26, s); this.scene.fog.color.copy(HORIZON);
    /* the reflections are the costly part: never more than one in two seconds, however fast the sun runs */ const now = performance.now(); if (force || Math.abs(q - this.envH) > (Math.abs(s) < .5 ? .1 : .4) && now - (this.envT || 0) > 2000) { this.envT = now; this.envH = q; this.scene.environment = this.env(); }
  }
}

/* Drifters: soft glowing bells that rise off the pond when it gets dark. Shy: they float away from people. Nothing like them lives on Earth. */
class Drifters {
  constructor(scene) {
    const n = this.n = 16, r = mulberry(77), P = [], K = [], I = [], seg = 16, row = 7; // K: 0 bell .. 1 rim, then ribbons 1..2
    for (let j = 0; j <= row; j++) for (let i = 0; i <= seg; i++) { const a = i / seg * 6.2832, t = j / row * 1.75, rr = Math.sin(Math.min(t, 1.62)) * .5; P.push(Math.cos(a) * rr, Math.cos(t) * .42, Math.sin(a) * rr); K.push(j / row, a); }
    for (let j = 0; j < row; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i; I.push(a, a + 1, a + seg + 1, a + 1, a + seg + 2, a + seg + 1); }
    for (let q = 0; q < 7; q++) { const a = q / 7 * 6.2832 + .3, R = q % 2 ? .34 : .2, w = .022 + .02 * (q % 2 ? 0 : 1), b = P.length / 3, L = q % 2 ? .9 : 1.25; for (let j = 0; j <= 8; j++) for (const s of [-1, 1]) { P.push(Math.cos(a) * R - Math.sin(a) * w * s * (1 - j / 11), -.02 - j / 8 * L, Math.sin(a) * R + Math.cos(a) * w * s * (1 - j / 11)); K.push(1 + j / 8, a); } for (let j = 0; j < 8; j++) { const o = b + j * 2; I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 2)); g.setIndex(I); g.instanceCount = n;
    this.iP = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.iC = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2); g.setAttribute('iP', this.iP); g.setAttribute('iC', this.iC);
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uTime: U.uTime },
      vertexShader: `attribute vec2 aK,iC; attribute vec4 iP; varying float vK,vH,vF,vA; uniform float uTime;
        void main(){ float ph=uTime*1.5+iC.y*6.3, pu=sin(ph); vec3 p=position; float bell=1.-step(1.001,aK.x); p.xz*=mix(1.+.10*sin(ph-aK.x*1.5),1.+.15*pu*bell+.12*pu*bell*aK.x,bell); p.y*=mix(1.,1.-.10*pu,bell);
          float t=max(0.,aK.x-1.); p.x+=sin(uTime*1.1+t*4.+aK.y+iC.y*9.)*.13*t; p.z+=cos(uTime*.9+t*3.5+aK.y*2.)*.13*t; vK=aK.x; vH=iC.x; vA=min(1.,iP.w*1.4);
          vec3 w=iP.xyz+p*iP.w; vec3 n=normalize(vec3(position.x,position.y*1.3+.05,position.z)); vF=1.-abs(dot(n,normalize(cameraPosition-w))); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
      fragmentShader: `varying float vK,vH,vF,vA; uniform float uTime; void main(){ vec3 a=mix(vec3(.10,.75,1.),vec3(.95,.32,.85),vH), hot=mix(vec3(.75,1.,.95),vec3(1.,.82,.7),vH); float bell=1.-step(1.001,vK);
          float core=smoothstep(.55,0.,vK)*.9, rim=pow(vF,2.2)*1.25, edge=smoothstep(.82,1.,vK)*bell; float t=max(0.,vK-1.); vec3 c=bell>.5?a*(.20+rim+edge*.9)+hot*core:mix(hot,a,t)*(1.-t)*1.05; c*=1.25*vA; gl_FragColor=vec4(c,(bell>.5?.24+.3*rim:.2*(1.-t))*vA); }` }));
    this.m.frustumCulled = false; this.m.renderOrder = 14; this.m.visible = false; scene.add(this.m);
    this.L = Array.from({ length: n }, () => { const a = r() * 6.28, d = 2 + Math.sqrt(r()) * 17, wet = r() < .7; return { hx: POND.x + Math.cos(a) * d, hz: POND.z + Math.sin(a) * d, s: .45 + r() * .75, c: r() < .72 ? r() * .22 : .7 + r() * .3, f: r(), hi: .9 + r() * 2.6, up: 0, vx: 0, vz: 0, x: 0, z: 0, y: 0 }; });
    this.L.forEach((o, i) => { o.x = o.hx; o.z = o.hz; this.iC.setXY(i, o.c, o.f); }); this.iC.needsUpdate = true;
  }
  update(dt, t, folk) {
    const D = WORLDNOW.dark; this.near = 1e9; if (D < .02 && !this.m.visible) return; let any = false;
    this.L.forEach((o, i) => {
      const want = D > .35 + o.f * .55 ? 1 : 0; o.up += clamp(want - o.up, -dt * .12, dt * .12); if (o.up <= .001) { o.x = o.hx; o.z = o.hz; this.iP.setXYZW(i, o.x, -50, o.z, 0); return; } any = true;
      let ax = (o.hx + Math.sin(t * .05 + o.f * 40) * 7 - o.x) * .06, az = (o.hz + Math.cos(t * .043 + o.f * 70) * 7 - o.z) * .06, shy = 0; for (const u of folk) { const dx = o.x - u.pos.x, dz = o.z - u.pos.z, d = Math.hypot(dx, dz) || .01; if (d < this.near) this.near = d; const run = u.speed > 2.6 ? 9 : 5.5; if (d < run) { const k = 1 - d / run; shy = Math.max(shy, k); ax += dx / d * k * 5; az += dz / d * k * 5; } }
      o.shy = (o.shy || 0) + (shy - (o.shy || 0)) * (1 - Math.exp(-dt * 2)); o.vx += (ax - o.vx * .9) * dt; o.vz += (az - o.vz * .9) * dt; o.x += o.vx * dt; o.z += o.vz * dt; const g = Math.max(heightAt(o.x, o.z), POND.level), y = g + o.up * (o.hi + o.s * 1.2) + o.shy * 2.2 + Math.sin(t * .6 + o.f * 20) * .22 - (1 - o.up) * .8; o.y += o.y ? (y - o.y) * (1 - Math.exp(-dt * 1.4)) : y; this.iP.setXYZW(i, o.x, o.y, o.z, o.s * sstep(0, .35, o.up));
    }); this.iP.needsUpdate = true; this.m.visible = any;
  }
}
