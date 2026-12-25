/* ===== Water: ocean, creek + pond, waterfall, mist ===== */
const SKY_GLSL = `uniform vec3 uZen; vec3 skyCol(vec3 d){ float y=max(d.y,0.); vec3 c=mix(uHorizon,uZen,pow(smoothstep(0.,.75,y),.65)); return c+uSunC*pow(max(dot(d,uSun),0.),24.)*.35; }`;
function waterMaterial(inland) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: inland ? THREE.DoubleSide : THREE.FrontSide,
    uniforms: { ...U }, defines: inland ? { INLAND: 1 } : {},
    vertexShader: `varying vec3 vWP; varying vec2 vF; varying float vD;
      #ifdef INLAND
      attribute vec2 flow;
      #endif
      void main(){ vec4 w=modelMatrix*vec4(position,1.); vWP=w.xyz; vF=vec2(0.);
      #ifdef INLAND
        vF=flow;
      #endif
      vec4 m=viewMatrix*w; vD=-m.z; gl_Position=projectionMatrix*m; }`,
    fragmentShader: `varying vec3 vWP; varying vec2 vF; varying float vD; ${GLSL_WORLD}
      uniform vec3 uSun,uSunC,uHorizon,uFall; ${SKY_GLSL}
      float edgeOut(vec2 p){ vec2 a=abs(p); float m=max(a.x,a.y); return m>${HALF.toFixed(1)}?0.:smoothstep(${(HALF - 12).toFixed(1)},${(HALF - 1).toFixed(1)},m); }
      void main(){
        vec2 p=vWP.xz; vec3 V=normalize(cameraPosition-vWP); float calm=smoothstep(900.,60.,vD);
        vec4 T=ht(p); float foam=0.,depth; vec2 sl;
        #ifdef INLAND
          depth=vWP.y-T.r; float sp=length(vF);
          float f0=fract(uTime*.45),f1=fract(uTime*.45+.5),wm=abs(f0*2.-1.); vec2 fl=vF*1.5;
          vec4 a=mix(texture2D(uNoise,p*.13-fl*f0*.13),texture2D(uNoise,p*.13+.37-fl*f1*.13),wm);
          vec4 b=mix(texture2D(uNoise,p*.37-fl*f0*.37),texture2D(uNoise,p*.37+.71-fl*f1*.37),wm);
          vec4 c=texture2D(uNoise,p*.09+uTime*vec2(.006,.004));
          sl=((a.rg-.5)*.5+(b.gr-.5)*.45)*(.25+sp*.9)+(c.rg-.5)*.16;
          float turb=a.r*.55+b.g*.45;
          foam=smoothstep(.66,.80,turb+sp*.08)*smoothstep(.25,.9,sp)*.55;
          foam+=smoothstep(.16,.02,depth+(b.r-.5)*.22)*(.25+.6*sp);
          float fd=length((p-uFall.xz)*vec2(.62,1.)); foam+=smoothstep(5.2,.6,fd+(a.g-.5)*5.+(b.r-.5)*3.)*1.1*step(vWP.y,uFall.y+.5);
          foam+=smoothstep(.5,.8,sin(fd*2.6-uTime*3.2)*.5+.5)*smoothstep(11.,3.,fd)*.18*step(vWP.y,uFall.y+.5)*b.g*2.;
          vec3 shallow=vec3(.13,.42,.36),mid=vec3(.035,.28,.28),deep=vec3(.012,.15,.18); float dens=1.05;
        #else
          float e=edgeOut(p); depth=mix(.05*sin(uTime*.55+T.r*2.)+.04-T.r+(vWP.y),9.,e); if(depth<0.) discard;
          vec4 a=texture2D(uNoise,p*.013+uTime*vec2(.0045,.0025)),b=texture2D(uNoise,p*.041-uTime*vec2(.006,.004)),c=texture2D(uNoise,p*.16+uTime*vec2(.012,-.017));
          sl=((a.rg-.5)*.30+(b.gr-.5)*.24+(c.rg-.5)*.16*smoothstep(260.,20.,vD))*mix(.45,1.,smoothstep(0.,3.,depth));
          float ph=fract(depth*.40+uTime*.075+a.r*.55); float lace=smoothstep(.34,.62,c.b*.6+b.r*.5);
          foam=smoothstep(.74,.97,ph)*smoothstep(1.,.985,ph)*smoothstep(3.1,.3,depth)*(1.-lace*.75)*1.1;
          foam+=smoothstep(.42,.05,depth+(c.r-.5)*.36+(b.g-.5)*.3)*.85*(1.-lace*.45);
          vec3 shallow=vec3(.13,.50,.45),mid=vec3(.018,.27,.33),deep=vec3(.006,.085,.19); float dens=.62;
        #endif
        // rings around a wading hero
        float hd=length(p-uHero.xz); if(hd<3.2&&uHero.w>.02&&abs(vWP.y-uHero.y-uHero.w)<1.){ float rg=sin(hd*8.-uTime*7.)*exp(-hd*1.3); sl+=normalize(p-uHero.xz+1e-4)*rg*.35*min(1.,uHero.w*3.); foam+=smoothstep(.55,.9,rg*1.6)*.5*min(1.,uHero.w*4.)+smoothstep(.42,.25,abs(hd-.3)+.2)*.35; }
        vec3 n=normalize(vec3(-sl.x,1.,-sl.y)); float cs=cloudShade(p);
        float fr=.03+.97*pow(1.-max(dot(n,V),0.),5.); vec3 R=reflect(-V,n); R.y=abs(R.y);
        float dd=1.-exp(-depth*dens); vec3 body=mix(shallow,mid,smoothstep(0.,.65,dd)); body=mix(body,deep,smoothstep(.6,1.,dd));
        body*=(.55+.75*cs*max(uSun.y,0.)); body+=shallow*max(0.,sl.x*uSun.x+sl.y*uSun.z)*.8*cs; body*=uAmb; body+=(shallow*.5+.02)*glowAt(vWP);
        /* the sun only glitters on the water: a wide white glare hid the fish and hurt the eyes */ vec3 sky=mix(uHorizon,uZen,pow(smoothstep(0.,.75,R.y),.65))+uSunC*pow(max(dot(R,uSun),0.),24.)*.03; vec3 H_=normalize(uSun+V); float sn=pow(max(dot(n,H_),0.),420.)*.5+pow(max(dot(n,H_),0.),60.)*.010; sn=.16*(1.-exp(-sn*6.));
        vec3 col=mix(body,sky,fr*.8)+uSunC*sn*cs; float al=clamp(max(dd*1.15,fr*.75)+sn,0.,1.);
        al*=smoothstep(0.,.07,depth);
        foam=clamp(foam,0.,1.); col=mix(col,vec3(.93,.97,.96)*(.5+.62*cs)*uAmb,foam); al=max(al,foam*.95*smoothstep(0.,.04,depth));
        col=mix(col,uHorizon,smoothstep(320.,1500.,vD)*.96);
        gl_FragColor=vec4(col,al); }`,
  });
}
function makeOcean() {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(3600, 3600).rotateX(-Math.PI / 2), waterMaterial(false)); m.renderOrder = 10; m.name = 'ocean'; m.frustumCulled = false; return m;
}
function makeInlandWater() {
  const id = new Int32Array(N * N).fill(-1), P = [], F = [], I = [];
  const v = k => { if (id[k] < 0) { id[k] = P.length / 3; P.push((k % N) * CELL - HALF, WL[k], (k / N | 0) * CELL - HALF); F.push(FLOW[k * 2], FLOW[k * 2 + 1]); } return id[k]; };
  for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) {
    const a = j * N + i, q = [a, a + 1, a + N, a + N + 1];
    if (q.some(k => !WL[k]) || Math.max(...q.map(k => WL[k])) - Math.min(...q.map(k => WL[k])) > 2 || !q.some(k => H[k] < WL[k] + .02)) continue;
    I.push(v(a), v(a + N), v(a + 1), v(a + 1), v(a + N), v(a + N + 1));
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('flow', new THREE.Float32BufferAttribute(F, 2)); g.setIndex(I);
  const m = new THREE.Mesh(g, waterMaterial(true)); m.renderOrder = 11; m.name = 'creek'; return m;
}
function makeWaterfall() {
  const g = new THREE.Group(); g.name = 'waterfall'; const z0 = FALL.lipZ + .5, drop = FALL.top - FALL.pool;
  U.uFall.value.set(FALL.x, FALL.pool, z0 + 5.2);
  const sheet = (w0, w1, reach, lift, seed) => {
    const P = [], Q = [], I = [], nu = 18, nv = 40;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu * 2 - 1, v = j / nv, t = v, w = lerp(w0, w1, t);
      const roll = Math.max(0, .12 - v) / .12, y = FALL.top + .06 + lift - drop * Math.max(0, t - .06) ** 1.55 * 1.1;
      P.push(FALL.x + u * w + .25 * Math.sin(v * 5 + seed) * v, Math.max(y, FALL.pool - .2), z0 - 1.4 * roll + reach * Math.pow(t, .8) + .35 * Math.cos(u * 5 + seed) * t - .5 * u * u); Q.push(u * .5 + .5, v);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i; I.push(a, a + nu + 1, a + 1, a + 1, a + nu + 1, a + nu + 2); }
    const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); b.setAttribute('uv', new THREE.Float32BufferAttribute(Q, 2)); b.setIndex(I); b.computeVertexNormals();
    const m = new THREE.Mesh(b, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...U, uSeed: { value: seed } },
      vertexShader: 'varying vec2 vU; varying vec3 vWP; varying float vD; void main(){ vU=uv; vec4 w=modelMatrix*vec4(position,1.); vWP=w.xyz; vec4 m=viewMatrix*w; vD=-m.z; gl_Position=projectionMatrix*m; }',
      fragmentShader: `varying vec2 vU; varying vec3 vWP; varying float vD; uniform float uSeed; uniform vec3 uHorizon; ${GLSL_WORLD}
        void main(){ float t=uTime, v=pow(vU.y,.72);
          float a=texture2D(uNoise,vec2(vU.x*.55+uSeed,v*.55-t*.40)).r, b=texture2D(uNoise,vec2(vU.x*1.5+uSeed,v*.7-t*.62)).g, c=texture2D(uNoise,vec2(vU.x*4.,v*1.1-t*.9)).a;
          float s=a*.45+b*.35+c*.2; float e=1.-pow(abs(vU.x*2.-1.),3.); e*=smoothstep(.12,.5,e+(b-.5)*.9);
          float bright=smoothstep(.36,.66,s+vU.y*.12);
          vec3 col=mix(vec3(.18,.46,.52),vec3(.93,.98,1.),bright)*(.62+.5*cloudShade(vWP.xz))*uAmb;
          float al=e*mix(.72,.97,bright)*smoothstep(1.,.93,vU.y+(c-.5)*.1)*smoothstep(0.,.05,vU.y);
          col=mix(col,uHorizon,smoothstep(170.,900.,vD)*.8); gl_FragColor=vec4(col,al); }`,
    })); m.renderOrder = 12 + seed; return m;
  };
  g.add(sheet(2.5, 3.1, 4.2, 0, 0), sheet(1.7, 2.4, 5.0, .08, 1));
  // mist: soft camera-facing puffs
  const n = 46, ig = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1)), r = mulberry(8); ig.instanceCount = n;
  ig.setAttribute('aS', new THREE.InstancedBufferAttribute(Float32Array.from({ length: n * 4 }, () => r()), 4));
  const mist = new THREE.Mesh(ig, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { ...U },
    vertexShader: `attribute vec4 aS; varying vec2 vU; varying float vA; uniform float uTime; uniform vec3 uFall;
      void main(){ vU=uv; float l=fract(aS.w+uTime*(.09+.08*aS.x)); vec3 c=uFall+vec3((aS.x-.5)*5.2,.2+l*(2.+4.*aS.y),(aS.z-.1)*4.5+l*3.); vA=sin(l*3.1416)*.17;
      vec4 m=viewMatrix*vec4(c,1.); float s=1.6+3.8*l; m.xy+=(uv-.5)*s; gl_Position=projectionMatrix*m; }`,
    fragmentShader: `varying vec2 vU; varying float vA; uniform vec3 uAmb; void main(){ float d=length(vU-.5)*2.; gl_FragColor=vec4(vec3(.92,.97,1.)*uAmb,vA*pow(max(0.,1.-d),1.5)); }`,
  })); mist.frustumCulled = false; mist.renderOrder = 15; g.add(mist); return g;
}
