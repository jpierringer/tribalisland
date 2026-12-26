/* ===== Core: constants, noise, shared uniforms ===== */
const WORLD = 480, N = 641, CELL = WORLD / (N - 1), HALF = WORLD / 2;
/* the other islands. Each has a square of ground of its own, 240 m wide, far out in the same sea. ax, az: its place in the one picture that holds all heights */
const ISLES = [
  { id: 'ring', name: 'The Pearl Ring', x: 240, z: 540, hint: 'Where the sea turns pale', rumor: 'South, where the sea turns as pale as milk. I saw palms standing in the water.', seen: 'A ring of white sand, with a quiet lagoon inside. Coconuts lie under the palms.' },
  { id: 'fire', name: 'Ember Mountain', x: 510, z: -210, hint: 'Where the smoke rises', rumor: 'East. Smoke by day, and a red light by night. I never dared to land.', seen: 'A mountain that breathes smoke. Its black glass is sharper than any flint.' },
  { id: 'face', name: 'The Isle of Faces', x: -540, z: 150, hint: 'Where someone lived before', rumor: 'West. From far off I saw people standing among the trees. They never moved.', seen: 'Great stone faces, green with moss. Who made them, and where did they go?' },
  { id: 'bird', name: 'Wing Rock', x: -210, z: -540, hint: 'Where the birds go home', rumor: 'North. Every evening the sea birds fly that way, more than I can count.', seen: 'High cliffs, white with birds. There are eggs in the grass.' },
  /* nobody speaks of this one until all the others are found */
  { id: 'iron', name: 'The Iron Isle', x: 550, z: 270, late: true, hint: 'Where the night glows red', rumor: 'East, past the pale sea. I turned back when I saw the wall. And something flew over it that was no bird.', seen: 'A wall of tree trunks, sharpened at the top. Whoever built it is afraid of something.' },
]; ISLES.forEach((q, i) => Object.assign(q, { half: 120, n: 321, ax: 641 + 321 * (i > 3 ? 2 : i % 2), az: 321 * (i > 3 ? i - 4 : i >> 1) }));
const HTW = 1604, HTH = 642;
const SUN = new THREE.Vector3(-.58, .74, .5).normalize();
const SUN_COLOR = new THREE.Color('#ffe0ae'), HORIZON = new THREE.Color('#bfe0ea');
const { clamp, lerp, smoothstep } = THREE.MathUtils;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const PERM = (() => { const r = mulberry(1337), p = Uint8Array.from({ length: 256 }, (_, i) => i); for (let i = 255; i > 0; i--) { const j = r() * (i + 1) | 0;[p[i], p[j]] = [p[j], p[i]]; } const o = new Uint8Array(512); for (let i = 0; i < 512; i++) o[i] = p[i & 255]; return o; })();
const GX = Float32Array.from({ length: 256 }, (_, i) => Math.cos(i / 256 * Math.PI * 2)), GY = Float32Array.from({ length: 256 }, (_, i) => Math.sin(i / 256 * Math.PI * 2));
/* gradient noise, about -1..1; `per` makes it tile */
function perlin(x, y, per = 256, seed = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, m = (a) => ((a % per) + per) % per;
  const h = (a, b) => PERM[PERM[(m(a) + seed) & 255] + (m(b) & 255)];
  const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10), v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
  const g = (k, a, b) => GX[k] * a + GY[k] * b;
  const a = g(h(xi, yi), xf, yf), b = g(h(xi + 1, yi), xf - 1, yf), c = g(h(xi, yi + 1), xf, yf - 1), d = g(h(xi + 1, yi + 1), xf - 1, yf - 1);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 1.5;
}
function fbm(x, y, oct = 4, seed = 0) { let s = 0, a = .5; for (let i = 0; i < oct; i++) { s += a * perlin(x, y, 256, seed + i * 17); x *= 2.03; y *= 2.03; a *= .5; } return s; }

/* 256px tiling noise: R soft fbm, G second fbm, B cells, A fine grain */
function makeNoiseTexture() {
  const S = 256, d = new Uint8Array(S * S * 4), r = mulberry(5), C = 14, pts = Array.from({ length: C * C }, () => [r(), r()]);
  const F = (x, y, f, o, s) => { let v = 0, a = .5; for (let i = 0; i < o; i++) { v += a * perlin(x * f, y * f, f, s + i * 31); f *= 2; a *= .5; } return v; };
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const u = i / S, v = j / S, k = (j * S + i) * 4;
    let m1 = 9, m2 = 9; const cx = Math.floor(u * C), cy = Math.floor(v * C);
    for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const q = pts[((cy + b + C) % C) * C + (cx + a + C) % C], e = Math.hypot(cx + a + q[0] - u * C, cy + b + q[1] - v * C); if (e < m1) { m2 = m1; m1 = e; } else if (e < m2) m2 = e; }
    d[k] = clamp(128 + 190 * F(u, v, 4, 5, 3), 0, 255); d[k + 1] = clamp(128 + 190 * F(u, v, 6, 5, 91), 0, 255);
    d[k + 2] = clamp((m2 - m1) * 255, 0, 255); d[k + 3] = clamp(128 + 200 * F(u, v, 32, 3, 47), 0, 255);
  }
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

/* uniforms shared (by reference) with every material in the world */
const U = {
  uTime: { value: 0 }, uNoise: { value: null }, uHT: { value: null }, uHero: { value: new THREE.Vector4(0, -99, 0, 0) },
  uSun: { value: SUN }, uSunC: { value: SUN_COLOR }, uHorizon: { value: HORIZON }, uFocus: { value: new THREE.Vector2() }, uCamDist: { value: 30 },
  uLook: { value: new THREE.Vector3() }, uCamp: { value: new THREE.Vector4(0, 0, 0, 0) },
  uFall: { value: new THREE.Vector3() }, uZen: { value: new THREE.Color(.16, .42, .74) }, uAmb: { value: new THREE.Color(1, 1, 1) }, uMoon: { value: new THREE.Vector3(0, -1, 0) }, uMoon2: { value: new THREE.Vector3(0, -1, 0) }, uStar: { value: 0 }, uGlowT: { value: null }, uFar: { value: new THREE.Vector4(0, 0, 0, 11) }, uTorch: { value: new THREE.Vector4(0, 0, 0, 10) }, uTorchC: { value: new THREE.Color(1.1, .5, .16) }, uBloom: { value: 0 },
};
const WORLDNOW = { dark: 0 }; // 0 by day, 1 in the middle of the night
const GLSL_WORLD = `
uniform float uTime,uCamDist,uBloom; uniform sampler2D uNoise,uHT,uGlowT; uniform vec4 uHero,uCamp; uniform vec3 uLook,uAmb; uniform vec2 uFocus;
vec4 ht(vec2 p){ vec2 a=abs(p); if(max(a.x,a.y)<=${HALF.toFixed(1)}) return texture2D(uHT,((p+${HALF.toFixed(1)})/${CELL}+.5)/vec2(${HTW}.,${HTH}.));
  ${ISLES.map(q => `a=p-vec2(${q.x.toFixed(1)},${q.z.toFixed(1)}); if(max(abs(a.x),abs(a.y))<120.) return texture2D(uHT,((a+120.)/${CELL}+.5+vec2(${q.ax}.,${q.az}.))/vec2(${HTW}.,${HTH}.));`).join(' ')} return vec4(-9.,0.,0.,0.); }   // height, grass, water level, sand
float cloudShade(vec2 p){ float c=texture2D(uNoise,p*.0017+uTime*vec2(.0011,.0006)).r*.65+texture2D(uNoise,p*.0043+uTime*vec2(.0016,.0002)).g*.35; return mix(1.,.5,smoothstep(.52,.68,c)); }
uniform vec4 uFar,uTorch; uniform vec3 uTorchC; vec3 glowAt(vec3 w){ if(uBloom<.01) return vec3(0.); vec3 hand=vec3(0.); if(uTorch.z>.01){ float q=min(.70,1.-length(vec3(w.xz-uTorch.xy,(w.y-uHero.y-1.2)*.8))/uTorch.w); q=max(0.,q); hand=uTorchC*uTorch.z*uBloom*q*q*(.5+1.6*q); } if(max(abs(w.x),abs(w.z))>240.){ float k=max(0.,1.-distance(w.xz,uFar.xy)/uFar.w); return hand+vec3(1.05,.46,.15)*uFar.z*uBloom*k*k*(.4+1.5*k*k); } vec4 g=texture2D(uGlowT,(w.xz+240.)/480.); return hand+g.rgb*uBloom*exp(-max(0.,abs(w.y-g.a)-.9)*.5); }   // light of the glowbells
float campMask(vec2 p){ return uCamp.z<.01?0.:1.-smoothstep(uCamp.z*.55,uCamp.z,length(p-uCamp.xy)+(texture2D(uNoise,p*.17).g-.5)*.9); }
vec3 grassColor(vec2 p){
  float a=texture2D(uNoise,p*.0061).r, b=texture2D(uNoise,p*.027+.3).g, c=texture2D(uNoise,p*.11).r;
  vec3 g=mix(vec3(.060,.150,.026),vec3(.155,.275,.040),smoothstep(.3,.7,a*.6+b*.4));
  g=mix(g,vec3(.300,.330,.070),smoothstep(.56,.8,b)*.6); return g*(.78+.44*c);
}`;
