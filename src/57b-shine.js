/* ===== A soft glow on whatever can be picked up, within a short walk of the one you lead =====
   One draw call: a halo for each thing, facing the camera and nudged towards it, so grass can't bury it but trees and hills still hide it. */
const SHINE = 15, SHINEMAX = 64, SHINES = { stick: [1.05, 1], flint: [.8, .9], stone: [.8, .8], clay: [.95, .7], mud: [1, .7], reed: [1.1, .45, .4], grass: [1, .4, .25], berry: [1.35, .5, .45], tuber: [1.1, .55, .25], seaweed: [1, .7], coco: [.95, .8], obsid: [.95, 1], ore: [.95, 1], banana: [1.5, .45, 1], egg: [.85, .9] }; // size, strength, height
const uPick = { value: new THREE.Vector4(0, 0, 0, SHINE) }; // where the leader stands, how strong, how far
class Shine {
  constructor(scene) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.a = new THREE.InstancedBufferAttribute(new Float32Array(SHINEMAX * 4), 4).setUsage(THREE.DynamicDrawUsage); this.b = new THREE.InstancedBufferAttribute(new Float32Array(SHINEMAX), 1).setUsage(THREE.DynamicDrawUsage); g.setAttribute('iP', this.a); g.setAttribute('iS', this.b); g.instanceCount = 0;
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uTime: U.uTime },
      vertexShader: 'attribute vec4 iP; attribute float iS; varying vec2 vQ; varying float vS; uniform float uTime; void main(){ vQ=position.xy; vS=iS*(.88+.12*sin(uTime*2.2+iP.x*3.+iP.z)); vec4 m=viewMatrix*vec4(iP.xyz,1.); m.xy+=position.xy*iP.w*vec2(1.,.72); gl_Position=projectionMatrix*m; /* only its depth comes forward, not its size or place */ vec4 f=projectionMatrix*vec4(m.xyz*(1.-min(.5,1.6/length(m.xyz))),1.); gl_Position.z=f.z/f.w*gl_Position.w; }',
      fragmentShader: 'varying vec2 vQ; varying float vS; void main(){ float r=dot(vQ,vQ); if(r>1.) discard; float a=(exp(-r*3.6)-.0273)*(.06+.94*smoothstep(.0,.34,r))*vS; gl_FragColor=vec4(vec3(1.,.56,.10)*a*.52,0.); }' }));
    this.m.frustumCulled = false; this.m.renderOrder = 13; this.m.visible = false; scene.add(this.m); this.n = 0; this.kinds = [];
  }
  put(k, x, y, z, size, s) { if (this.n >= SHINEMAX || s < .01) return; this.a.setXYZW(this.n, x, y, z, size); this.b.setX(this.n++, s); this.kinds.push(k); }
  update(p, nodes, hunt, on) {
    this.n = 0; this.kinds.length = 0; const dim = 1 - .5 * WORLDNOW.dark, near = (x, z) => on ? 1 - sstep(SHINE - 3, SHINE + .5, Math.hypot(x - p.x, z - p.z)) : 0; uPick.value.set(p.x, p.z, on ? dim : 0, SHINE);
    for (const b of hunt.kids) { const v = b.root.visible && !b.held ? near(b.pos.x, b.pos.z) : 0; b.uShine.value = v * dim; if (v) this.put('piglet', b.pos.x, b.pos.y + .22, b.pos.z, .9, v * dim); }
    if (hunt.state === 'down') { const b = hunt.prey.pos; this.put('meat', b.x, b.y + .35, b.z, 1.5, near(b.x, b.z) * dim * .7); } if (hunt.where === 'ground' && hunt.lie) this.put('spear', hunt.lie.x, heightAt(hunt.lie.x, hunt.lie.z) + .15, hunt.lie.z, 1.1, near(hunt.lie.x, hunt.lie.z) * dim);
    if (on) for (const n of nodes.list) if (n.ready && Math.abs(n.x - p.x) < SHINE + 1 && Math.abs(n.z - p.z) < SHINE + 1) { const s = SHINES[n.k]; this.put(n.k, n.x, n.y + (s[2] || .08), n.z, s[0], near(n.x, n.z) * s[1] * dim); }
    this.m.geometry.instanceCount = this.n; this.m.visible = this.n > 0; this.a.needsUpdate = this.b.needsUpdate = true;
  }
}
