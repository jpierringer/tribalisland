/* ===== Hero: rigged human (MakeHuman CC0 body, CMU motion capture) ===== */
/* Characters and animals live in assets/*.pack: gzip of [manifest length][manifest json][arrays]. The single-file build has them inside the page instead. */
const ASSETS = {};
async function fetchAssets(onProgress) {
  const list = JSON.parse(document.getElementById('assets').textContent), got = {}; let total = 0; for (const k in list) total += list[k].size;
  await Promise.all(Object.entries(list).map(async ([id, a]) => {
    let packed; if (a.data) { const raw = atob(a.data); packed = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) packed[i] = raw.charCodeAt(i); }
    else for (let n = 0; !packed; n++) try {
      const r = await fetch(a.url, n ? { cache: 'reload' } : {}); if (!r.ok) throw new Error(a.url + ' ' + r.status); const parts = [], rd = r.body.getReader(); got[id] = 0; for (let c; !(c = await rd.read()).done;) { parts.push(c.value); got[id] += c.value.length; onProgress(Math.min(1, Object.values(got).reduce((x, y) => x + y, 0) / total)); } packed = new Uint8Array(await new Blob(parts).arrayBuffer());
    } catch (e) { packed = null; if (n >= 2) throw e; await new Promise(q => setTimeout(q, 700 * (n + 1))); }
    if (packed[0] === 0x1f && packed[1] === 0x8b) packed = new Uint8Array(await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    const n = new DataView(packed.buffer).getUint32(0, true); ASSETS[id] = { man: JSON.parse(new TextDecoder().decode(packed.subarray(4, 4 + n))), buf: packed.slice(4 + n).buffer };
  }));
}
function loadAsset(id) {
  const { man, buf } = ASSETS[id], T = { int16: Int16Array, uint16: Uint16Array, uint8: Uint8Array, int8: Int8Array, float32: Float32Array };
  return { man, get: ([o, n, t]) => new T[t](buf, o, n) };
}

const HERO_SHADERS = {
  noise: `float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
    float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
                 mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}`,
};

function assetGeo(m, get) {
    const S = 2 / 32767, g = new THREE.BufferGeometry(), p = get(m.p), f = new Float32Array(p.length);
    for (let i = 0; i < p.length; i++) f[i] = p[i] * S;
    g.setAttribute('position', new THREE.BufferAttribute(f, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(get(m.n), 4, true));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(get(m.i), 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(get(m.w), 4, true));
    if (m.u) g.setAttribute('uv', new THREE.BufferAttribute(get(m.u), 2));
    if (m.a) g.setAttribute('aAO', new THREE.BufferAttribute(get(m.a), 1, true));
    if (m.l) g.setAttribute('aLocal', new THREE.BufferAttribute(get(m.l), 3));
    if (m.c) {
      const c = get(m.c), n = c.length / 4, rgb = new Float32Array(n * 3), r = new Float32Array(n), col = new THREE.Color();
      for (let i = 0; i < n; i++) { col.setRGB(c[i * 4] / 255, c[i * 4 + 1] / 255, c[i * 4 + 2] / 255, THREE.SRGBColorSpace); col.toArray(rgb, i * 3); r[i] = c[i * 4 + 3] / 255; }
      g.setAttribute('color', new THREE.BufferAttribute(rgb, 3)); g.setAttribute('aRough', new THREE.BufferAttribute(r, 1));
    }
    g.setIndex(new THREE.BufferAttribute(get(m.t), 1));
    return g;
  }

async function createHero(id = 'hero-asset', look = {}) {
  const { man, get } = loadAsset(id);
  const bones = man.bones.map(([name, , x, y, z]) => { const b = new THREE.Bone(); b.name = name; b.position.set(x, y, z); return b; });
  man.bones.forEach(([, p], i) => { if (p >= 0) bones[p].add(bones[i]); });
  const root = new THREE.Group(); root.name = 'hero'; root.add(bones[0]); root.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(bones);

  /* `from`: share the skin, clothes and meshes of someone who is already on the island (their children) */
  const tex = look.from ? null : await new Promise((ok, no) => {
    const url = URL.createObjectURL(new Blob([get(man.skin)], { type: 'image/jpeg' })), im = new Image();
    im.onload = () => { if (look.paint) { const t = paintSkin(im, look.paint); URL.revokeObjectURL(url); ok(t); return; } const t = new THREE.Texture(im); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true; URL.revokeObjectURL(url); ok(t); };
    im.onerror = no; im.src = url;
  });

  const M = THREE.MeshStandardMaterial, rp = 'varying vec3 vRest;', rv = 'vRest=position;';
  const mats = look.from ? look.from.mats : {
    skin: softLight(new M({ map: tex, roughness: .56 }), {
      wrap: [.42, .2, .13], rim: .22, vertAO: true, key: 'skin', spec: .55, vpars: rp, vert: rv, pars: rp + HERO_SHADERS.noise,
      frag: 'float pore=vn(vRest*420.)*.5+vn(vRest*900.)*.5; diffuseColor.rgb*=.95+.1*pore;',
    }),
    eyes: softLight(new M({ roughness: .12 }), {
      vertAO: true, key: 'eyes', vpars: 'attribute vec3 aLocal; varying vec3 vL;', vert: 'vL=aLocal;', pars: 'varying vec3 vL;',
      frag: `float r=length(vL.xy)*step(0.,vL.z)+(1.-step(0.,vL.z))*2.; float a=atan(vL.y,vL.x);
        vec3 iris=mix(vec3(.07,.028,.012),vec3(.2,.09,.035),smoothstep(.16,.36,r)*(.75+.25*sin(a*23.)*sin(a*9.+1.)));
        vec3 c=mix(iris,vec3(.80,.755,.70),smoothstep(.40,.46,r)); c=mix(c,vec3(.02),smoothstep(.05,.0,abs(r-.42))*.6);
        c=mix(vec3(.004),c,smoothstep(.15,.19,r)); c+=vec3(.9)*smoothstep(.055,.03,length(vL.xy-vec2(.17,.2)))*step(0.,vL.z);
        diffuseColor.rgb=c*(.6+.4*smoothstep(.75,.2,vL.y));`,
    }),
    gear: softLight(new M({ vertexColors: true, roughness: 1 }), {
      rim: .22, wrap: [.12, .1, .08], vertAO: true, key: 'gear', vpars: 'attribute float aRough; varying float vR;' + rp, vert: 'vR=aRough;' + rv, pars: 'varying float vR;' + rp + HERO_SHADERS.noise,
      frag: 'float gn=vn(vRest*90.)*.55+vn(vRest*260.)*.45; diffuseColor.rgb*=.78+.44*gn;',
    }),
    hair: softLight(new M({ vertexColors: true, roughness: .42 }), {
      rim: .1, wrap: [.2, .16, .12], vertAO: true, key: 'hair', vpars: 'varying vec2 vH;', vert: 'vH=uv;', pars: 'varying vec2 vH;' + HERO_SHADERS.noise,
      frag: 'float st=vn(vec3(vH.x*34.,vH.y*2.,1.)); diffuseColor.rgb*=.5+1.0*st;',
    }),
    kilt: softLight(new M({ roughness: .86, side: THREE.DoubleSide }), {
      rim: .2, wrap: [.16, .12, .08], vertAO: true, key: 'kilt' + (look.key || ''), vpars: 'varying vec2 vK;' + rp, vert: 'vK=uv;' + rv, pars: 'varying vec2 vK;' + rp + HERO_SHADERS.noise,
      frag: `float ku=vK.x*1.05,kv=vK.y; float w=vn(vRest*70.);
        vec3 c=mix(vec3(.42,.27,.13),vec3(.52,.36,.19),w);
        vec3 red=${look.a || 'vec3(.33,.055,.028)'},teal=${look.b || 'vec3(.035,.2,.19)'},bone=vec3(.68,.58,.42),dk=vec3(.06,.035,.02);
        float tri=abs(fract(ku*22.)-.5)*2.;
        if(kv>.62){ float b=(kv-.62)/.38; c=red;
          if(b>.12&&b<.52){ float z=(b-.12)/.4; c=z>tri?bone:red; if(z<tri*.55) c=teal; }
          if(abs(b-.12)<.03||abs(b-.52)<.03) c=dk;
          if(b>.60&&b<.72) c=step(.5,fract(ku*44.))>.5?bone:dk;
          if(b>.80) c=teal; if(b>.94) c=dk; }
        if(kv>.3&&kv<.34) c=red;
        float weave=.86+.14*sin(ku*900.)*sin(kv*520.);
        diffuseColor.rgb=c*weave*(.8+.35*w); if(!gl_FrontFacing) diffuseColor.rgb*=.35;`,
    }),
  };
  if (look.skin) mats.skin.color.set(look.skin); if (look.gear) mats.gear.color.set(look.gear);
  const parts = {}, form = k => { const g = assetGeo(man.meshes[k], get); if (k === 'hair') look.hair?.(g); if (look.shape && k !== 'eyes') reshape(g, look.shape); return g; };
  for (const k in mats) {
    const m = new THREE.SkinnedMesh(look.from ? look.from.parts[k].geometry : form(k), mats[k]); m.name = 'hero-' + k; m.castShadow = k !== 'eyes'; m.receiveShadow = true; m.frustumCulled = false;
    root.add(m); m.bind(skeleton, new THREE.Matrix4()); parts[k] = m;
  }

  // the spear is its own object: on his back, in his hand, or thrown
  let spear = null; if (man.mount && !look.from) {
  const sm = new THREE.Mesh(assetGeo(man.meshes.spear, get), mats.gear); sm.castShadow = sm.receiveShadow = true; sm.matrixAutoUpdate = false; sm.frustumCulled = false; sm.renderOrder = 2;
  const bone = n => bones.find(b => b.name === n), mnt = ([p, q]) => new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion(...q), new THREE.Vector3(1, 1, 1));
  spear = { mesh: sm, k: 1, from: new THREE.Matrix4(), back: { bone: bone('sp3'), m: mnt(man.mount.back) }, hand: { bone: bone('handR'), m: mnt(man.mount.hand) } };
  }

  // animation clips
  const mixer = new THREE.AnimationMixer(root), rest = bones[0].position.clone(), actions = {};
  for (const c of man.clips) {
    const q = get(c.q), nb = bones.length, n = c.nf, times = Float32Array.from({ length: n + 1 }, (_, i) => i / n * c.dur), tracks = [];
    for (let b = 0; b < nb; b++) {
      const v = new Float32Array((n + 1) * 4);
      for (let f = 0; f <= n; f++) for (let k = 0; k < 4; k++) v[f * 4 + k] = q[((f % n) * nb + b) * 4 + k] / 32767;
      for (let f = 1; f <= n; f++) { let d = 0; for (let k = 0; k < 4; k++) d += v[f * 4 + k] * v[f * 4 - 4 + k]; if (d < 0) for (let k = 0; k < 4; k++) v[f * 4 + k] *= -1; }
      tracks.push(new THREE.QuaternionKeyframeTrack(bones[b].name + '.quaternion', times, v));
    }
    const pv = new Float32Array((n + 1) * 3);
    for (let f = 0; f <= n; f++) for (let k = 0; k < 3; k++) pv[f * 3 + k] = c.pos[(f % n) * 3 + k] + rest.getComponent(k);
    tracks.push(new THREE.VectorKeyframeTrack('root.position', times, pv));
    const a = mixer.clipAction(new THREE.AnimationClip(c.name, c.dur, tracks));
    a.play(); a.weight = c.name === 'idle' ? 1 : 0; a.userSpeed = c.speed; actions[c.name] = a;
  }
  
  const carryClip = man.clips.find(c => c.name === 'carry'), cq = get(carryClip.q), over = bones.map((b, i) => [b, new THREE.Quaternion(cq[i * 4], cq[i * 4 + 1], cq[i * 4 + 2], cq[i * 4 + 3]).normalize(), /^(clav|arm|fore|hand)/.test(b.name) ? 1 : /^(sp\d|neck|head)$/.test(b.name) ? .75 : 0]).filter(o => o[2]);
  const SLOW = ['build', 'sit', 'wave', 'rod', 'haul', 'poise']; const POSE = ['build', 'throw', 'dodge', 'knock', 'stab', 'chop', 'sit', 'wave', 'rod', 'haul', 'cast', 'poise', 'jab'].filter(k => actions[k]); const spd = { walk: man.clips[0].speed, run: man.clips[1].speed };

  /* speed in m/s -> blended, phase-locked gait */
  const mix = { m: 0, r: 0, s: 0, c: 0 }, pw = Object.fromEntries(POSE.map(k => [k, 0]));
  function animate(dt, speed, { work = 0, pose = null, poseT = -1, sneak = 0, carry = 0, throwT = -1 } = {}) {
    const k = 1 - Math.exp(-dt * 9), k5 = 1 - Math.exp(-dt * 5), m = Math.min(1, speed / (sneak ? .5 : .9)), r = THREE.MathUtils.smoothstep(speed, 1.9, 3.3);
    mix.m += (m - mix.m) * k; mix.r += (r - mix.r) * k; mix.s += ((sneak ? 1 : 0) - mix.s) * (1 - Math.exp(-dt * 6)); mix.c += ((carry ? 1 : 0) - mix.c) * k5;
    // one full-body pose at a time: either looping (pose) or scrubbed by the game (poseT / throwT, 0..1)
    const want = throwT >= 0 ? (throwT < .9 ? 'throw' : null) : pose || (work ? 'build' : null), once = throwT >= 0 ? throwT : poseT; let sum = 0;
    for (const p of POSE) { const fast = !SLOW.includes(p); pw[p] += ((p === want && !(fast && once > .93) ? 1 : 0) - pw[p]) * (1 - Math.exp(-dt * (fast ? 14 : 4.5))); sum += pw[p]; }
    const { idle, walk, run, sneak: sn, crouch } = actions, u = 1 - Math.min(1, sum), n = u * (1 - mix.s), s = u * mix.s;
    for (const p of POSE) { const a = actions[p]; a.weight = pw[p] / Math.max(1, sum); if (p === want && once >= 0) { a.timeScale = 0; a.time = Math.min(.999, once) * a.getClip().duration; } else if (SLOW.includes(p)) a.timeScale = 1; else a.timeScale = 0; }
    idle.weight = (1 - mix.m) * n; walk.weight = mix.m * (1 - mix.r) * n; run.weight = mix.m * mix.r * n; sn.weight = mix.m * s; crouch.weight = (1 - mix.m) * s;
    const dw = walk.getClip().duration, dr = run.getClip().duration;
    const cad = THREE.MathUtils.lerp(Math.max(.55, speed / spd.walk) / dw, Math.max(.7, speed / spd.run) / dr, mix.r);
    walk.timeScale = cad * dw; run.timeScale = cad * dr; sn.timeScale = Math.max(.3, speed / sn.userSpeed);
    run.time = (walk.time / dw * dr) % dr;
    mixer.update(dt); if (mix.c > .002) for (const [b, q, w] of over) b.quaternion.slerp(q, mix.c * w);
  }
  const made = { root, spear, mount: man.mount, bones: Object.fromEntries(bones.map(b => [b.name, b])), parts, mats, actions, mixer, animate, spd }; look.dress?.(made); return made;
}
