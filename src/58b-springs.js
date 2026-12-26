/* ===== Fresh water on the other islands: a spring in a ring of stones. And a place to work away from home ===== */
function springGeo(seed) { // stones in a ring, a tall one the water runs from, and reeds that like wet feet
  const G = new Geo(), r = mulberry(seed), rock = (x, y, z, s, k) => { const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const f = 1 + .24 * perlin(p.getX(i) * 1.5 + x * 5, p.getY(i) * 1.5 + p.getZ(i) * 1.2 + z * 4); p.setXYZ(i, p.getX(i) * f, p.getY(i) * f, p.getZ(i) * f); } g.computeVertexNormals(); G.add(g, new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * .6, r() * 6, r() * .6)), V3(s, s * .75, s)), RGB(.24 * k, .235 * k, .20 * k), 0, .95); };
  for (let i = 0; i < 17; i++) { const a = i / 17 * 6.2832 + .2, q = 1.18 + r() * .10; if (Math.abs(wrapA(a - 3.14)) < .35) continue; rock(Math.sin(a) * q, .06, Math.cos(a) * q, .21 + r() * .13, .8 + r() * .5); } rock(-.05, .34, -1.32, .58, 1); rock(.52, .2, -1.30, .40, .85); rock(-.62, .16, -1.22, .38, 1.1); rock(.06, .80, -1.42, .34, .95);
  for (let i = 0; i < 34; i++) { const a = r() * 6.28, q = 1.35 + r() * .5; if (Math.cos(a) > .55) continue; const x = Math.sin(a) * q, z = Math.cos(a) * q, h = .45 + r() * .55, l = (r() - .5) * .35, m = (r() - .5) * .35; G.tube([V3(x, 0, z), V3(x + l * .3, h * .6, z + m * .3), V3(x + l, h, z + m)], [.011, .009, .002], 4, k => RGB(.12, .30, .07).multiplyScalar(.7 + .3 * k + r() * .2)); }
  return G.build();
}
class Springs {
  constructor(o) { Object.assign(this, o); this.L = new Map(); this.t = 0; }
  /* found the same way every time, so nothing has to be saved. A short walk in from where the boat usually lands */
  at(T) {
    if (!T || T === HOME) return null; if (this.L.has(T)) return this.L.get(T); const P = landingNear(T, { x: 0, z: 0 }); let b = null; if (P) for (let i = 0; i < 420; i++) { const a = i * 2.39996, d = 7 + Math.sqrt(i) * 2.6, x = P.inland[0] + Math.cos(a) * d, z = P.inland[1] + Math.sin(a) * d, h = heightAt(x, z); if (tileAt(x, z) !== T || h < 1.0 || slopeAt(x, z) > .3 || waterDepth(x, z) > -.3 || (this.taken?.(x, z))) continue; let ok = true; for (const c of COLLIDERS) if (Math.hypot(c.x - x, c.z - z) < c.r + 2.3) { ok = false; break; } if (!ok) continue; const s = Math.abs(d - 24) + slopeAt(x, z) * 20; if (b && s >= b.s) continue; if (!canReach({ x: P.stand[0], z: P.stand[1] }, { x, z })) continue; b = { s, x, z, T }; if (s < 3) break; }
    if (b) { b.y = heightAt(b.x, b.z); b.yaw = Math.atan2(P.inland[0] - b.x, P.inland[1] - b.z); this.build(b); } this.L.set(T, b); return b;
  }
  build(b) {
    const g = b.g = new THREE.Group(), m = new THREE.Mesh(springGeo(b.T.id.length * 31 + 7), this.mat); m.castShadow = m.receiveShadow = true; const w = b.w = new THREE.Mesh(new THREE.CircleGeometry(1.2, 36).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, uniforms: { ...U }, vertexShader: 'varying vec2 vP; void main(){ vP=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 vP; uniform float uTime; uniform vec3 uAmb; void main(){ vec2 s=vP-vec2(0.,-.75); float r=length(vP),d=length(s),w=sin(d*17.-uTime*4.2)*exp(-d*1.5),v=sin(vP.x*9.+uTime*1.3)*sin(vP.y*8.-uTime*1.1); vec3 c=mix(vec3(.10,.46,.48),vec3(.02,.17,.22),smoothstep(1.05,.2,r)); c+=vec3(.55,.75,.72)*(smoothstep(.45,.95,w)*.5+smoothstep(.72,1.,v)*.22); c=mix(c,vec3(.85,.95,.93),smoothstep(.22,.05,d)*.6); gl_FragColor=vec4(c*uAmb*1.25,.93); }' })); w.position.y = .13; w.renderOrder = 3;
    const G = new Geo(); G.tube([V3(.02, .92, -1.12), V3(.02, .86, -.98), V3(.02, .62, -.85), V3(.02, .13, -.76)], [.05, .055, .045, .07], 7, () => RGB(.62, .86, .88)); const f = new THREE.Mesh(G.build(), new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: .62, roughness: .1 })); f.renderOrder = 4; g.add(m, w, f); g.position.set(b.x, b.y, b.z); g.rotation.y = b.yaw; g.scale.setScalar(1.15); this.scene.add(g); this.flora.clear(b.x, b.z, 2.1); bareGround(b.x, b.z, 1.9, 1.9, true); setSolid({ x: b.x, z: b.z, r: 1.45 }, true);
  }
  /* the spring of the island somebody stands on */
  of(p) { return this.at(tileAt(p.x, p.z)); }
  near(p, d = 6.5) { const T = tileAt(p.x, p.z), b = T && T !== HOME && this.L.get(T); return b && Math.hypot(p.x - b.x, p.z - b.z) < d ? b : null; }
  go(u) { const b = this.of(u.pos); if (!b) return; let e = null; for (let i = 0; i < 12; i++) { const a = b.yaw + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .5, x = b.x + Math.sin(a) * 2.5, z = b.z + Math.cos(a) * 2.5; if (walkable(x, z)) { e = [x, z]; break; } } if (e) u.goTo(...e); }
  update(dt) {
    if ((this.t -= dt) > 0) return; this.t = .5; for (const u of this.people()) { if (u.deck != null) continue; const T = tileAt(u.pos.x, u.pos.z); if (T && T !== HOME && !this.L.has(T)) this.at(T); }
    for (const b of this.L.values()) if (b) { b.g.visible = Math.hypot(this.f.x - b.x, this.f.z - b.z) < 170; const L = this.people().filter(u => u.deck == null && Math.hypot(u.pos.x - b.x, u.pos.z - b.z) < 6.5); if (L.length && !b.told) { b.told = true; this.say(this.canteens() ? 'Cold, clear water. Everyone drinks, and the canteens are full again.' : 'Cold, clear water. With canteens they could take some along.'); } else if (!L.length) b.told = false; }
  }
}
/* away from home the bags and the boat are the store. It looks like the store to whoever works with it */
const pooled = sources => new Proxy({}, {
  get: (_, k) => { if (typeof k !== 'string') return undefined; let n = 0; for (const S of sources()) n += S[k] || 0; return n || undefined; },
  has: (_, k) => sources().some(S => S[k] > 0),
  set: (_, k, v) => { const L = sources(); let d = v - L.reduce((a, S) => a + (S[k] || 0), 0); if (d > 0 && L.length) L[0][k] = (L[0][k] || 0) + d; else for (const S of L) { if (d >= 0) break; const t = Math.min(S[k] || 0, -d); if (!t) continue; d += t; if (!(S[k] -= t)) delete S[k]; } return true; },
  deleteProperty: (_, k) => { for (const S of sources()) delete S[k]; return true; },
  ownKeys: () => [...new Set(sources().flatMap(S => Object.keys(S)))], getOwnPropertyDescriptor: (_, k) => ({ enumerable: true, configurable: true, value: sources().reduce((a, S) => a + (S[k] || 0), 0) }),
});
