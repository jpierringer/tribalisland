/* ===== Sky, lights and the post pipeline (soft AO, bloom, filmic grade) ===== */
function makeSky() {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { ...U },
    vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.); }',
    fragmentShader: `varying vec3 vP; uniform vec3 uSun,uSunC,uHorizon; uniform sampler2D uNoise; uniform float uTime; ${SKY_GLSL}
      uniform vec3 uAmb,uMoon,uMoon2; uniform float uStar;
      float h1(vec3 p){ return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453); }
      vec3 moon(vec3 c,vec3 d,vec3 m,float r,vec3 col){ float a=acos(clamp(dot(d,m),-1.,1.))/r; if(m.y<-.1||a>9.) return c; float n=texture2D(uNoise,(d.xz+d.yy)*(.03/r)).r; c+=col*exp(-a*.62)*.10*uStar; return mix(c,col*(.72+.55*n)*(1.-.35*a*a),smoothstep(1.,.93,a)*clamp(uStar*1.4+.12,0.,1.)); }
      void main(){ vec3 d=normalize(vP); vec3 c=skyCol(d);
        if(uStar>.01&&d.y>0.){ for(int k=0;k<2;k++){ vec3 q=d*(k==0?95.:210.),id=floor(q); float r=h1(id+float(k)*7.); float s=step(k==0?.988:.985,r)*smoothstep(.42,.05,length(fract(q)-.5)); c+=mix(vec3(.6,.75,1.),vec3(1.,.85,.65),h1(id+3.))*s*(k==0?1.1:.5)*uStar*(.7+.3*sin(uTime*2.+r*900.))*smoothstep(0.,.15,d.y); } }
        c=moon(c,d,uMoon,.062,vec3(1.25,1.18,1.0)); c=moon(c,d,uMoon2,.026,vec3(.55,1.05,1.0)); if(d.y>.01){ vec2 p=d.xz/(d.y+.12); float n=texture2D(uNoise,p*.05+uTime*.0012).r*.6+texture2D(uNoise,p*.13+uTime*.002).g*.3+texture2D(uNoise,p*.4).a*.1; float k=smoothstep(.50,.68,n)*smoothstep(.01,.22,d.y); c=mix(c,mix(vec3(.80,.87,.93),vec3(1.12,1.05,.96),smoothstep(.5,.75,n))*uAmb,k*mix(.85,.45,uStar)); } gl_FragColor=vec4(c,1.); }`,
  })); m.frustumCulled = false; m.renderOrder = -5; return m;
}
/* the sky as a light source: call it again whenever the sky has changed */
function makeEnvironment(renderer) {
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 v; void main(){ v=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', uniforms: { ...U }, fragmentShader: `varying vec3 v; uniform vec3 uSun,uSunC,uHorizon,uAmb; ${SKY_GLSL} void main(){ vec3 d=normalize(v); vec3 c=skyCol(d); c+=uSunC*smoothstep(.95,1.,dot(d,uSun))*3.; c=mix(c,vec3(.20,.21,.11)*uAmb,smoothstep(.04,-.12,d.y)); gl_FragColor=vec4(c,1.); }` })));
  const p = new THREE.PMREMGenerator(renderer); let rt = null; return () => { const n = p.fromScene(s, .02); rt?.dispose(); rt = n; return n.texture; };
}

class Pipeline {
  constructor(renderer) {
    this.r = renderer; this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene.add(this.quad); this.ao = true; this.bloom = true; this.samples = 4;
    const vs = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', M = (u, f) => new THREE.ShaderMaterial({ uniforms: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])), vertexShader: vs, fragmentShader: f, depthTest: false, depthWrite: false, toneMapped: false });
    const V2 = () => new THREE.Vector2();
    this.mAO = M({ tD: null, uP: new THREE.Vector4(), uN: V2(), uS: V2() }, `varying vec2 vUv; uniform sampler2D tD; uniform vec4 uP; uniform vec2 uN,uS;
      float lin(vec2 u){ float z=texture2D(tD,u).x*2.-1.; return 2.*uN.x*uN.y/(uN.y+uN.x-z*(uN.y-uN.x)); }
      vec3 vp(vec2 u){ float d=lin(u); return vec3((u*2.-1.)*uP.xy*d,-d); }
      void main(){ vec3 p=vp(vUv); if(-p.z>240.){ gl_FragColor=vec4(1.); return; }
        vec3 r=vp(vUv+vec2(uS.x,0.))-p,l=p-vp(vUv-vec2(uS.x,0.)),t=vp(vUv+vec2(0.,uS.y))-p,b=p-vp(vUv-vec2(0.,uS.y));
        vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(t.z)<abs(b.z)?t:b));
        float a=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832,o=0.; float R=clamp(-p.z*.045,.28,1.6); vec2 k=R/(-p.z)/uP.xy*.5;
        for(int i=0;i<12;i++){ float f=(float(i)+.5)/12.,w=a+float(i)*2.39996; vec3 q=vp(vUv+vec2(cos(w),sin(w))*sqrt(f)*k)-p; float d=length(q)+1e-4; o+=max(0.,dot(q,n)/d-.12)*smoothstep(R*1.6,R*.2,d); }
        gl_FragColor=vec4(clamp(1.-o/12.*2.1,0.,1.)); }`);
    this.mDown = M({ t: null, uS: V2(), uT: 0 }, `varying vec2 vUv; uniform sampler2D t; uniform vec2 uS; uniform float uT;
      vec3 g(vec2 o){ vec3 c=min(texture2D(t,vUv+o*uS).rgb,vec3(12.)); if(uT>0.){ float b=max(c.r,max(c.g,c.b)); c*=max(0.,b-uT)/max(b,1e-3); } return c; }
      void main(){ vec3 c=g(vec2(0.))*.25; c+=(g(vec2(1,1))+g(vec2(-1,1))+g(vec2(1,-1))+g(vec2(-1,-1)))*.125; c+=(g(vec2(2,0))+g(vec2(-2,0))+g(vec2(0,2))+g(vec2(0,-2)))*.0625; gl_FragColor=vec4(c,1.); }`);
    this.mUp = M({ t: null, uS: V2() }, `varying vec2 vUv; uniform sampler2D t; uniform vec2 uS; void main(){ vec3 c=vec3(0.); for(int y=-1;y<2;y++)for(int x=-1;x<2;x++) c+=texture2D(t,vUv+vec2(x,y)*uS*1.3).rgb*(x==0?2.:1.)*(y==0?2.:1.)/16.; gl_FragColor=vec4(c,1.); }`); this.mUp.blending = THREE.AdditiveBlending; this.mUp.transparent = true;
    this.mOut = M({ tC: null, tA: null, tB: null, uS: V2(), uAO: 1, uBl: .1, uT: 0, toneMappingExposure: 1.38 }, `#include <tonemapping_pars_fragment>
      varying vec2 vUv; uniform sampler2D tC,tA,tB; uniform vec2 uS; uniform float uAO,uBl,uT;
      void main(){ vec3 c=texture2D(tC,vUv).rgb; if(uAO>0.){ float a=0.; for(int y=-2;y<2;y++)for(int x=-2;x<2;x++) a+=texture2D(tA,vUv+(vec2(x,y)+.5)*uS).r; a/=16.; float l=dot(c,vec3(.3,.6,.1)); a=mix(a,1.,smoothstep(.9,2.5,l)); c*=mix(vec3(1.),mix(vec3(.20,.13,.17),vec3(1.),a),uAO); }
        c+=texture2D(tB,vUv).rgb*uBl; c=AgXToneMapping(min(c,vec3(40.))); float l=dot(c,vec3(.2126,.7152,.0722)); c=max(mix(vec3(l),c,1.36),0.); c=mix(c,c*c*(3.-2.*c),.42); c=mix(c*vec3(.97,1.,1.05),c*vec3(1.035,1.005,.955),smoothstep(.1,.75,l));
        vec2 q=vUv-.5; c*=1.-dot(q,q)*.42; c=mix(c*12.92,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c));
        c+=(fract(sin(dot(gl_FragCoord.xy+uT,vec2(12.9898,78.233)))*43758.5453)-.5)/255.; gl_FragColor=vec4(c,1.); }`);
  }
  size(w, h) {
    this.w = w; this.h = h; const o = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    [this.rt, this.rA, ...(this.mips || [])].forEach(t => t && t.dispose()); if (this.rt?.depthTexture) this.rt.depthTexture.dispose();
    this.rt = new THREE.WebGLRenderTarget(w, h, { ...o, depthBuffer: true, samples: this.samples, ...(this.ao ? { depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) } : {}) });
    this.rA = new THREE.WebGLRenderTarget(w >> 1, h >> 1, { ...o, type: THREE.UnsignedByteType }); this.mips = []; for (let i = 1; i < 6; i++) this.mips.push(new THREE.WebGLRenderTarget(Math.max(2, w >> i), Math.max(2, h >> i), o));
  }
  pass(m, t, clear = true) { this.quad.material = m; this.r.setRenderTarget(t); const a = this.r.autoClear; this.r.autoClear = clear; this.r.render(this.scene, this.cam); this.r.autoClear = a; }
  render(scene, cam, time) {
    const r = this.r; if (this.half && cam === this.main) { r.shadowMap.autoUpdate = !(this.turn = !this.turn); } else this.turn = true; /* a phone redraws the shadows every other frame */ if (this.still) r.shadowMap.autoUpdate = false; 
    // the poses go to the chip before drawing starts: sent in the middle, they make a phone put the half-finished picture away and fetch it back
    const S = new Set(), idle = () => {}; scene.updateMatrixWorld(); cam.updateMatrixWorld(); const fr = this.fr ??= new THREE.Frustum(), sp = this.sp ??= new THREE.Sphere(); fr.setFromProjectionMatrix((this.pm ??= new THREE.Matrix4()).multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); scene.traverseVisible(o => { if (!o.isSkinnedMesh || S.has(o.skeleton)) return; if (o.boundingSphere) { sp.copy(o.boundingSphere).applyMatrix4(o.matrixWorld); sp.radius += 6; if (!fr.intersectsSphere(sp)) return; } S.add(o.skeleton); }); for (const k of S) { if (!k.boneTexture) k.computeBoneTexture(); k.update(); r.initTexture(k.boneTexture); k.update = idle; } scene.matrixWorldAutoUpdate = false;
    r.setRenderTarget(this.rt); try { r.render(scene, cam); } finally { scene.matrixWorldAutoUpdate = true; for (const k of S) delete k.update; } r.shadowMap.autoUpdate = false;
    if (this.ao) { const u = this.mAO.uniforms, t = Math.tan(cam.fov * Math.PI / 360); u.tD.value = this.rt.depthTexture; u.uP.value.set(t * cam.aspect, t, 0, 0); u.uN.value.set(cam.near, cam.far); u.uS.value.set(1 / this.w, 1 / this.h); this.pass(this.mAO, this.rA); }
    if (this.bloom) {
      let src = this.rt.texture, w = this.w, h = this.h; this.mips.forEach((m, i) => { const u = this.mDown.uniforms; u.t.value = src; u.uS.value.set(1 / w, 1 / h); u.uT.value = i ? 0 : .95; this.pass(this.mDown, m); src = m.texture; w = m.width; h = m.height; });
      for (let i = this.mips.length - 1; i > 0; i--) { const u = this.mUp.uniforms; u.t.value = this.mips[i].texture; u.uS.value.set(1 / this.mips[i].width, 1 / this.mips[i].height); this.pass(this.mUp, this.mips[i - 1], false); }
    }
    const u = this.mOut.uniforms; u.tC.value = this.rt.texture; u.tA.value = this.rA.texture; u.tB.value = this.mips[0].texture; u.uS.value.set(2 / this.w, 2 / this.h); u.uAO.value = this.ao ? 1 : 0; u.uBl.value = this.bloom ? .16 : 0; u.uT.value = time % 7; this.pass(this.mOut, null); r.setRenderTarget(null); r.shadowMap.autoUpdate = true;
  }
}
