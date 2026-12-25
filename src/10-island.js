const ROCK_GLSL = `vec3 rockCol(vec3 p,vec3 n,out float hgt){
        vec3 w=pow(abs(n),vec3(3.)); w/=w.x+w.y+w.z;
        vec4 a=texture2D(uNoise,p.zy*vec2(.055,.10))*w.x+texture2D(uNoise,p.xz*.07)*w.y+texture2D(uNoise,p.xy*vec2(.055,.10))*w.z;
        #ifdef LIGHT
        vec4 b=texture2D(uNoise,(w.x>w.y&&w.x>w.z?p.zy:w.y>w.z?p.xz:p.xy)*.23);  // fine grain from one side only
        #else
        vec4 b=texture2D(uNoise,p.zy*.23)*w.x+texture2D(uNoise,p.xz*.23)*w.y+texture2D(uNoise,p.xy*.23)*w.z;
        #endif
        float crack=smoothstep(.0,.22,a.b*.7+b.r*.3-.05); float strata=.5+.5*sin(p.y*1.9+a.r*7.);
        hgt=a.r*.5+b.g*.4+crack*.5;
        vec3 c=mix(vec3(.17,.145,.125),vec3(.42,.36,.29),smoothstep(.25,.75,a.r*.55+b.r*.45)); c=mix(c,vec3(.36,.27,.19),strata*.4); return c*(.5+.5*crack)*(.82+.36*b.g); }`;
/* ===== Island: heightfield, water levels, terrain mesh ===== */
const FALL = { x: 10, lipZ: -62, top: 23.4, pool: 5.4 };
const POND = { x: 30, z: 22, r: 17, level: 2.9 };
const CLEARING = { x: -42, z: 34, r: 40 };               // open meadow kept free for a future village
const path3 = p => new THREE.CatmullRomCurve3(p.map(a => new THREE.Vector3(a[0], a[1], a[2])), false, 'centripetal').getSpacedPoints(120);
/* x, water level, z */
const TOP_RIVER = path3([[-22, 24.6, -112], [-12, 24.3, -100], [2, 24, -90], [6, 23.7, -76], [FALL.x, FALL.top, FALL.lipZ + .4]]);
/* level shelf beside the plunge pool: where the first camp goes */
const CAMP = { x: 24, z: -43, r: 11 };
const CREEK = path3([[FALL.x, FALL.pool, -53], [8, 5.3, -45], [-3, 5.0, -36], [-9, 4.6, -26], [-2, 4.2, -15], [10, 3.8, -8], [15, 3.4, 1], [20, 3.05, 9], [POND.x - 4, POND.level, 15]]);
function nearestOn(P, x, z) {
  let best = 1e9, bi = 0, bt = 0;
  for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], dx = b.x - a.x, dz = b.z - a.z, t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz), 0, 1), d = (x - a.x - dx * t) ** 2 + (z - a.z - dz * t) ** 2; if (d < best) { best = d; bi = i; bt = t; } }
  const a = P[bi], b = P[bi + 1]; return { d: Math.sqrt(best), y: a.y + (b.y - a.y) * bt, tx: b.x - a.x, tz: b.z - a.z, t: (bi + bt) / (P.length - 1) };
}

const H = new Float32Array(N * N), WL = new Float32Array(N * N), GRASS = new Float32Array(N * N), SAND = new Float32Array(N * N), FLOW = new Float32Array(N * N * 2);

/* The stream winds. It began as a nearly straight one, and everything on the island was laid out around that, so the island is still built on the old line first;
   then the stream is bent and its banks move with it (48-bend.js). That way all that grows elsewhere, and every saved camp, stays where it was */
const WINDING = path3([[FALL.x, FALL.pool, -53], [8.5, 5.32, -46], [2, 5.2, -40.5], [-7, 5.08, -40], [-15, 4.95, -35.5], [-17.5, 4.82, -27], [-11, 4.66, -20.5], [-1, 4.5, -21], [7, 4.34, -25.5], [15, 4.18, -23], [18, 4.02, -15], [12.5, 3.86, -9], [3, 3.72, -7.5], [-4.5, 3.58, -1.5], [-3.5, 3.42, 7.5], [4.5, 3.26, 11.5], [12, 3.1, 8.5], [19, 2.98, 7.5], [POND.x - 4.5, POND.level, 13.5]]);
let BENDS = null; // how tightly the stream turns along its way: it is wider there, with a deeper pool
function buildHeights(only) {
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    if (only && !only[j * N + i]) continue;
    const x = i * CELL - HALF, z = j * CELL - HALF, k = j * N + i;
    // coastline: a lumpy oval with bays
    const ang = Math.atan2(z, x), rr = Math.hypot(x * .96, z * 1.05);
    const R = 182 + 24 * perlin(Math.cos(ang) * 1.6 + 7, Math.sin(ang) * 1.6 + 3) + 14 * perlin(Math.cos(ang) * 4 + 1, Math.sin(ang) * 4 + 9) - 26 * Math.exp(-(((ang - 2.35) / .28) ** 2)) - 20 * Math.exp(-(((ang + .35) / .22) ** 2)) + 6 * fbm(x * .03, z * .03, 3, 5);
    const s = R - rr;
    let h = s < 0 ? Math.max(-9, s * .085 - .25 * sstep(0, -10, s)) : s * .062;
    const hills = fbm(x * .011, z * .011, 4, 11), inl = sstep(14, 60, s);
    h = lerp(h, 2.6 + inl * 1.4 + hills * 5.2 * inl + fbm(x * .05, z * .05, 3, 29) * .7, sstep(16, 48, s));
    // mountain: a broad dome with ridges, cut by a south-facing cliff
    const mx = x + 12, mz = z + 118, md = Math.hypot(mx * .8, mz * 1.0);
    const ridge = 1 - Math.abs(fbm(x * .018, z * .018, 4, 41)) * 2.2;
    let m = 50 * Math.exp(-((md / 44) ** 2)) * (.7 + .42 * ridge) + 13 * Math.exp(-(((x + 78) / 34) ** 2) - (((z + 88) / 36) ** 2)) * ridge + 11 * Math.exp(-(((x - 88) / 36) ** 2) - (((z + 78) / 34) ** 2)) * ridge;
    const cl = -61.5 - .006 * (x - FALL.x) ** 2 + 5.2 * perlin(x * .085, 2.2) + 2.4 * perlin(x * .24, 8.1), dN = cl - z;
    const side = sstep(86, 36, Math.abs(x + 2)), wall = sstep(-1.2, 3.4 + 1.5 * perlin(x * .15, 5), dN + 1.6 * perlin(x * .2, z * .3, 256, 9));
    const plat = wall * (19.2 + clamp(dN, 0, 60) * .05 + 1.6 * fbm(x * .06, z * .06, 3, 3)) * side;
    m = Math.max(m * sstep(-34, 10, dN + (1 - side) * 40), plat) + Math.min(m, plat) * .18;
    h += m * sstep(4, 40, s);
    // talus at the foot of the cliff
    h += 2.2 * side * sstep(-13, -1, dN) * (1 - wall) * (.5 + .8 * Math.max(0, perlin(x * .13, z * .13, 256, 77)));
    // ---- fresh water: banks blend to the water level, bed is carved below it ----
    let wl = 0, fx = 0, fz = 0;
    const t = nearestOn(TOP_RIVER, x, z), c = nearestOn(CREEK, x, z), wob = .55 * perlin(x * .33, z * .33, 256, 60);
    if (z < FALL.lipZ + 1.2 && t.d < 16) {
      const w = 2.5 + wob; h = lerp(t.y + .75, h, sstep(3.5, 15, t.d)); h = Math.min(h, lerp(t.y - .55, h, sstep(w - 1.2, w + 1.5, t.d)));
      if (t.d < 7) { wl = t.y; const q = Math.hypot(t.tx, t.tz) || 1; fx = t.tx / q * 1.3; fz = t.tz / q * 1.3; }
    }
    if (z > FALL.lipZ + 1.2) {
      const pd = Math.hypot(x - FALL.x, (z + 53.2) * 1.12) + wob * 1.3, bend = BENDS ? BENDS[Math.min(BENDS.length - 1, Math.round(c.t * (CREEK.length - 1)))] : 0, w = 2.1 + wob + 1.1 * sstep(.82, 1, c.t) + bend * .95;
      const nd = Math.hypot(x - POND.x, (z - POND.z) * 1.15) + 2.6 * perlin(x * .07, z * .07, 256, 50) * 1.6;
      h = lerp(POND.level + .55, h, sstep(POND.r - 1, POND.r + 16, nd));
      h = lerp(6.25 + .3 * fbm(x * .07, z * .07, 2, 12), h, sstep(8, 18, Math.hypot(x - CAMP.x, z - CAMP.z)));
      if (c.d < 18) h = lerp(c.y + .6, h, sstep(3, 17, c.d) * (dN > -4 ? sstep(-5.5, -1.5, dN) : 1));
      h = Math.min(h, lerp(c.y - .42 - bend * .3, h, sstep(w - 1.3, w + 1.4, c.d)), lerp(FALL.pool - 1.25, h, sstep(3.2, 8.2, pd)), lerp(POND.level - 1.7, h, sstep(POND.r * .35, POND.r + 2.2, nd)));
      if (c.d < 7 || pd < 11 || nd < POND.r + 5) {
        const pondy = sstep(POND.r + 4, POND.r - 4, nd), q = Math.hypot(c.tx, c.tz) || 1, sp = (1 - pondy) * sstep(6, 1.5, c.d);
        wl = lerp(c.y, POND.level, pondy); if (pd < 10 && c.t < .08) wl = FALL.pool; fx = c.tx / q * sp; fz = c.tz / q * sp;
      }
    }
    H[k] = h; WL[k] = wl; FLOW[k * 2] = fx; FLOW[k * 2 + 1] = fz;
    SAND[k] = sstep(30, 13, s + 7 * perlin(x * .04, z * .04, 256, 33)) * sstep(4.6, 2.6, h);
  }
  // grass where it is flat, dry and not beach
  for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) {
    const k = j * N + i; if (only && !only[k]) continue; const x = i * CELL - HALF, z = j * CELL - HALF, sl = Math.hypot(H[k + 1] - H[k - 1], H[k + N] - H[k - N]) / (2 * CELL);
    const dry = sstep(.08, .42, H[k] - WL[k]);
    GRASS[k] = clamp(sstep(.85, .5, sl) * (1 - sstep(.25, .6, SAND[k])) * dry * sstep(.4, 1.6, H[k]) * (.82 + .5 * fbm(x * .05, z * .05, 2, 8)), 0, 1);
  }
}
/* every square of ground: home first, then the other islands (11-isles.js). Between them there is only deep sea */
const TILES = [{ id: 'home', name: 'Home', x: 0, z: 0, half: HALF, n: N, ax: 0, az: 0, H, GRASS, SAND, WL }];
const tileAt = (x, z) => { for (const T of TILES) if (Math.abs(x - T.x) <= T.half && Math.abs(z - T.z) <= T.half) return T; return null; };
/* bilinear samplers used by gameplay */
function sample(T, A, x, z) {
  const n = T.n, u = clamp((x - T.x + T.half) / CELL, 0, n - 1.001), v = clamp((z - T.z + T.half) / CELL, 0, n - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * n + i;
  return (A[k] * (1 - a) + A[k + 1] * a) * (1 - b) + (A[k + n] * (1 - a) + A[k + n + 1] * a) * b;
}
const HOME = TILES[0], heightAt = (x, z) => { if (x >= -HALF && x <= HALF && z >= -HALF && z <= HALF) return sample(HOME, H, x, z); const T = tileAt(x, z); return T ? sample(T, T.H, x, z) : -9; };
const sandAt = (x, z) => { const T = tileAt(x, z); return T ? sample(T, T.SAND, x, z) : 0; };
const waterAt = (x, z) => { if (!(x >= -HALF && x <= HALF && z >= -HALF && z <= HALF)) return 0; const i = clamp((x + HALF) / CELL | 0, 0, N - 2), j = clamp((z + HALF) / CELL | 0, 0, N - 2), k = j * N + i; return Math.max(WL[k], WL[k + 1], WL[k + N], WL[k + N + 1]); };
const slopeAt = (x, z) => Math.hypot(heightAt(x + 1, z) - heightAt(x - 1, z), heightAt(x, z + 1) - heightAt(x, z - 1)) / 2;

function makeHeightTexture() {
  const d = new Uint16Array(HTW * HTH * 4), f = THREE.DataUtils.toHalfFloat; for (let k = 0; k < HTW * HTH; k++) d[k * 4] = f(-9);
  for (const T of TILES) for (let j = 0; j < T.n; j++) for (let i = 0; i < T.n; i++) { const k = j * T.n + i, o = ((j + T.az) * HTW + i + T.ax) * 4; d[o] = f(T.H[k]); d[o + 1] = f(T.GRASS[k]); d[o + 2] = f(T.WL ? T.WL[k] : 0); d[o + 3] = f(T.SAND[k]); }
  const t = new THREE.DataTexture(d, HTW, HTH, THREE.RGBAFormat, THREE.HalfFloatType); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
/* bare ground: no grass grows inside this ellipse, until it is given back */
function bareGround(x, z, rx, rz, bare) {
  const T = tileAt(x, z); if (!T) return; const X0 = T.x - T.half, Z0 = T.z - T.half, t = U.uHT.value, f = THREE.DataUtils.toHalfFloat, n = T.n; for (let j = Math.max(0, Math.floor((z - rz - Z0) / CELL) - 1); j <= Math.min(n - 1, (z + rz - Z0) / CELL + 1); j++) for (let i = Math.max(0, Math.floor((x - rx - X0) / CELL) - 1); i <= Math.min(n - 1, (x + rx - X0) / CELL + 1); i++) { const X = i * CELL + X0, Z = j * CELL + Z0; if (((X - x) / rx) ** 2 + ((Z - z) / rz) ** 2 < 1) t.image.data[((j + T.az) * HTW + i + T.ax) * 4 + 1] = f(bare ? 0 : T.GRASS[j * n + i]); } t.needsUpdate = true;
}

/* one square of ground: fine pieces for close by, and one simple shape for when it is only a coast on the horizon. `tone`: its own sand and rock */
function makeTerrain(light, T = HOME, tone = {}) {
  const mat = softLight(Object.assign(new THREE.MeshStandardMaterial({ roughness: .95 }), { defines: { STANDARD: '', ...(light ? { LIGHT: 1 } : {}) } }), {
    uniforms: { uS0: { value: new THREE.Vector3(...(tone.s0 || [.62, .47, .29])) }, uS1: { value: new THREE.Vector3(...(tone.s1 || [.80, .66, .45])) }, uRk: { value: new THREE.Vector3(...(tone.rock || [1, 1, 1])) } }, key: 'terrain' + (light ? 'l' : ''), wrap: [.12, .1, .06], rim: .03, spec: .3,
    pars: `uniform vec3 uS0,uS1,uRk; vec3 tGrad; float tWet; float tRock;
${ROCK_GLSL}`,
    frag: `
      vec4 T=ht(vWP.xz); vec3 wn=normalize(inverseTransformDirection(normalize(vNormal),viewMatrix));
      vec2 p=vWP.xz; vec4 n1=texture2D(uNoise,p*.031),n2=texture2D(uNoise,p*.17),n3=texture2D(uNoise,p*.9);
      float hgt=0.; bool rk=wn.y<.89; vec3 rock=vec3(0.); if(rk) rock=rockCol(vWP,wn,hgt)*uRk; /* flatter ground never shows its rock */
      vec3 grass=grassColor(p),moss=grass*.8; float gfar=smoothstep(26.,95.,length(vViewPosition)); grass*=mix(.62,1.05,gfar); grass*=.82+.36*n3.a;
      vec3 sand=mix(uS0,uS1,n1.r*.6+n2.g*.4)*(.93+.14*n3.a);
      vec3 dirt=mix(vec3(.17,.105,.055),vec3(.30,.20,.11),n2.r)*(.8+.4*n3.a);
      float gm=smoothstep(.22,.62,T.g+(n2.g-.5)*.55+(n1.g-.5)*.25)*(1.-campMask(p)*.92);
      vec3 c=mix(dirt,sand,smoothstep(.2,.55,T.a+(n2.r-.5)*.35)); c=mix(c,grass,gm);
      tRock=rk?smoothstep(.80,.66,wn.y+(n2.r-.5)*.16):0.; rock=mix(rock,moss,smoothstep(.55,.85,wn.y+(n2.g-.5)*.5)*.75);
      c=mix(c,rock,tRock);
      float d=T.b-vWP.y;                                   // depth under the local water level
      tWet=smoothstep(-.32,-.02,d+(n2.r-.5)*.12); c*=mix(1.,.55,tWet*(1.-smoothstep(.0,.5,d)*.3));
      if(d>0.){ float k1=texture2D(uNoise,p*.21+uTime*vec2(.017,.012)).b,k2=texture2D(uNoise,p*.21-uTime*vec2(.014,.018)+.37).b;
        float ca=pow(1.-min(k1,k2),9.); c+=vec3(.55,.62,.45)*ca*.7*smoothstep(0.,.35,d)*exp(-d*.55)*c*3.; c*=mix(vec3(1.),vec3(.45,.78,.80),smoothstep(0.,2.5,d)); }
      { float cd=length(p-uCamp.xy); c*=mix(1.,.22,step(.01,uCamp.z)*smoothstep(1.05,.35,cd+(n2.r-.5)*.4)); } diffuseColor.rgb=c;
      float e=.35; vec4 nx=texture2D(uNoise,(p+vec2(e,0.))*.17),nz=texture2D(uNoise,(p+vec2(0.,e))*.17);
      tGrad=vec3(nx.r-n2.r+(nx.a-n2.a)*.35,0.,nz.r-n2.r+(nz.a-n2.a)*.35)*mix(1.1,1.5,tRock);`,
    nfrag: `normal=normalize(normal-(viewMatrix*vec4(tGrad,0.)).xyz);
      if(tRock>.01){ vec3 dx=dFdx(vWP),dy=dFdy(vWP); float hs=texture2D(uNoise,vec2(vWP.x+vWP.z,vWP.y)*.09).r+texture2D(uNoise,vec2(vWP.x-vWP.z,vWP.y)*.21).g*.5; float hx=dFdx(hs),hy=dFdy(hs); vec3 vx=dFdx(-vViewPosition),vy=dFdy(-vViewPosition); vec3 r1=cross(vy,normal),r2=cross(normal,vx); float dt=dot(vx,r1); normal=normalize(abs(dt)*normal-sign(dt)*(hx*r1+hy*r2)*.55*tRock); }`,
    rfrag: 'roughnessFactor=mix(.95,.32,tWet);',
  });
  const group = new THREE.Group(); group.name = 'ground'; const n = T.n, h = T.H, Q = 64, C = (n - 1) / Q, V = Q + 1, X0 = T.x - T.half, Z0 = T.z - T.half;
  const weave = q => { const v = q + 1, idx = new Uint16Array(q * q * 6); let o = 0; for (let j = 0; j < q; j++) for (let i = 0; i < q; i++) { const a = j * v + i; if ((i + j) & 1) { idx.set([a, a + v, a + 1, a + 1, a + v, a + v + 1], o); } else { idx.set([a, a + v, a + v + 1, a, a + v + 1, a + 1], o); } o += 6; } return new THREE.BufferAttribute(idx, 1); };
  const piece = (i0, j0, q, st, index) => {
    const v = q + 1, P = new Float32Array(v * v * 3), NR = new Float32Array(v * v * 3); let mx = -99;
    for (let j = 0; j < v; j++) for (let i = 0; i < v; i++) {
      const gi = i0 + i * st, gj = j0 + j * st, k = gj * n + gi, o = (j * v + i) * 3;
      P[o] = gi * CELL + X0; P[o + 1] = h[k]; P[o + 2] = gj * CELL + Z0; mx = Math.max(mx, h[k]);
      const nx = h[gj * n + Math.max(0, gi - st)] - h[gj * n + Math.min(n - 1, gi + st)], nz = h[Math.max(0, gj - st) * n + gi] - h[Math.min(n - 1, gj + st) * n + gi], l = Math.hypot(nx, 2 * CELL * st, nz);
      NR[o] = nx / l; NR[o + 1] = 2 * CELL * st / l; NR[o + 2] = nz / l;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(NR, 3)); g.setIndex(index); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.receiveShadow = st === 1; m.castShadow = st === 1 && mx > 8; m.matrixAutoUpdate = false; m.userData.terrain = true; return [m, mx];
  };
  const index = weave(Q), near = new THREE.Group(); for (let cj = 0; cj < C; cj++) for (let ci = 0; ci < C; ci++) { const [m, mx] = piece(ci * Q, cj * Q, Q, 1, index); if (T === HOME || mx > -8.9) near.add(m); }
  const st = T === HOME ? 5 : 4, far = piece(0, 0, (n - 1) / st, st, weave((n - 1) / st))[0]; far.visible = false; group.add(near, far); group.userData = { T, near, far }; return group;
}
