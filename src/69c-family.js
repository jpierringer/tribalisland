/* ===== Family: Hero asks Peng to marry him once there is a second hut for the two of them; then children are born and grow up =====
   Children come by themselves some time after the wedding, unless the two choose to wait. A baby takes three days, three months for each. After that a child has a birthday every morning: one year a day. */
const TERM = 3 * 24, FIRST = 36, BROOD = 3, YEAR = 24, GROWN = 14, HOMEROOM = 4;
const GIRLS = ['Lani', 'Mika', 'Sela', 'Tui', 'Noa', 'Ava', 'Kalia', 'Rua', 'Ily', 'Moana'], BOYS = ['Tavi', 'Koa', 'Rahu', 'Manu', 'Ari', 'Teo', 'Loto', 'Keo', 'Niko', 'Tane'];
const years = n => n < 1 ? 'a newborn' : n < 2 ? 'one year old' : `${Math.floor(n)} years old`;
function babyGeo() { // swaddled in soft hide, only the face showing
  const G = new Geo(), n = 14, P = [[-.17, .02], [-.15, .055], [-.06, .078], [.04, .074], [.10, .062], [.15, .066], [.19, .05], [.215, .015]]; G.tube(P.map(p => V3(0, p[0], 0)), P.map(p => p[1]), n, i => HIDE(1.25 - .12 * (i % 2)).lerp(RGB(.62, .48, .32), .35), () => 0, i => .7 + .3 * Math.min(1, i / 3));
  G.add(new THREE.SphereGeometry(.047, 14, 10), new THREE.Matrix4().makeTranslation(0, .145, -.032), RGB(.40, .21, .12), 0, 1); for (const s of [-1, 1]) G.add(new THREE.SphereGeometry(.0065, 6, 5), new THREE.Matrix4().makeTranslation(s * .017, .150, -.077), RGB(.02, .012, .01), 0, 1); G.add(new THREE.SphereGeometry(.007, 6, 5), new THREE.Matrix4().makeTranslation(0, .139, -.080), RGB(.36, .18, .10), 0, 1);
  for (let k = 0; k < 3; k++) { const y = -.10 + k * .07, R = .079, L = Array.from({ length: 13 }, (_, i) => V3(Math.sin(i / 12 * 6.2832 + .2) * R, y + .012 * Math.sin(i / 12 * 6.2832), Math.cos(i / 12 * 6.2832 + .2) * R)); G.tube(L, L.map(() => .006), 4, () => RGB(.45, .13, .06)); } return G.build();
}
/* a plain smock with short sleeves, grown out of the body underneath: straight, loose, from the neck to below the belt. All children wear one */
const SMOCK = {}, smockMat = girl => SMOCK[girl] ??= softLight(new THREE.MeshStandardMaterial({ roughness: .93, side: THREE.DoubleSide, color: girl ? '#2f7f79' : '#b06a2c' }), {
  key: 'smock', wrap: [.2, .17, .12], rim: .08, spec: .3, vpars: 'varying vec3 vRest;', nvert: 'objectNormal=normalize(mix(objectNormal,normalize(vec3(position.x,.05,position.z-.02)),.75*smoothstep(1.44,1.34,position.y)));',
  vert: `vRest=position; { float k=smoothstep(1.44,1.36,position.y)*(1.-smoothstep(.185,.205,abs(position.x))); vec2 q=(position.xz-vec2(0.,.022))/vec2(.182+.03*smoothstep(1.15,.88,position.y),.142); float l=max(length(q),1e-3); vec2 e=q/l*max(1.,min(l,1.12)); transformed.xz=mix(position.xz+normal.xz*.018,e*vec2(.182+.03*smoothstep(1.15,.88,position.y),.142)+vec2(0.,.022),k); transformed.y+=normal.y*.014*(1.-k); }`,
  pars: 'varying vec3 vRest;', frag: `{ vec3 r=vRest; float ax=abs(r.x), arm=dot(vec2(ax-.20,r.y-1.38),vec2(.667,-.745)); if(r.y<.875||r.y>1.462-.10*max(0.,.075-ax)/.075||(ax>.19&&(arm>.12||r.y<1.17))) discard;
    vec3 c=diffuseColor.rgb*(.80+.35*texture2D(uNoise,vRest.xy*3.).r)*(.92+.08*sin(r.y*900.)); float hem=min(abs(r.y-.905),ax>.19?abs(arm-.10):9.); c=mix(c,vec3(.62,.50,.32),smoothstep(.014,.009,hem)); c=mix(c,vec3(.10,.05,.03),smoothstep(.005,.003,abs(hem-.017))); if(!gl_FrontFacing) c*=.45; diffuseColor.rgb=c; }` });
class Family {
  constructor(o) { Object.assign(this, o); this.kids = []; this.wed = 0; this.homeId = null; this.hope = 0; this.due = 0; this.pause = 0; this.big = 0; this.scene2 = null; this.open = null; this.baby = new THREE.Mesh(babyGeo(), this.mat); this.baby.visible = false; this.baby.castShadow = true; this.baby.frustumCulled = false; this.baby.renderOrder = 2; this.models.girl.bones.sp3.add(this.baby); }
  get huts() { return this.village.all('hut'); }
  get people() { return this.village.members().length + this.kids.length + (this.settlers?.count || 0); }
  /* how big the tribe is: everyone old enough to do their part. Children and animals don't count */
  get grown() { return this.village.members().length + this.kids.filter(k => this.age(k) >= GROWN).length + (this.settlers?.list.filter(m => this.settlers.works(m)).length || 0); }
  get room() { return this.huts.length * HOMEROOM - this.people - (this.due ? 1 : 0) - (this.settlers?.due || 0) - (this.settlers?.surv?.on && this.settlers.surv.s.unborn ? 1 : 0); }
  get home() { return this.village.sites[this.homeId]; }
  age(k) { return Math.max(0, (this.day.h - k.born) / YEAR); }
  save() { return { wed: this.wed, home: this.homeId, hope: this.hope, pause: this.pause, term: 3, due: +this.due.toFixed(2), kids: this.kids.map(k => [k.name, k.girl ? 1 : 0, +k.born.toFixed(2), +k.fed.toFixed(0), k.of || 0, k.line || 0, k.back || 0]) }; }
  load(d) { if (!d) return; this.wed = d.wed || 0; this.homeId = d.home; this.hope = d.hope || 0; this.due = d.due || 0; this.pause = d.pause || 0; this.old = !d.term; for (const [name, g, born, fed, of, line, back] of d.kids || []) this.add({ name, girl: !!g, born, fed, of: of || undefined, line: line || undefined, back: back || undefined }); }
  reset() { for (const k of this.kids) k.h && this.scene.remove(k.h.root); this.kids = []; this.wed = this.hope = this.due = this.pause = 0; this.show(0); this.homeId = this.open = this.scene2 = null; this.baby.visible = false; this.tribe.line = ''; }
  /* ---- the question ---- */
  get canAsk() { return !this.over?.() && this.tribe.joined && !this.wed && !this.scene2 && this.village.done('hut') && !this.hero.lock && !this.hero.carry && !this.tribe.u.carry && !this.hunt.threat && !this.hunt.blocksFire && this.tribe.dist < 25 && !this.busy(); }
  ask() { if (!this.canAsk) return; const u = this.tribe.u, h = this.hero, d = this.tribe.dist || 1; this.tribe.rise(); this.village.stop(u); this.village.stop(h); u.stop(); this.free(); this.tribe.mode = 'stay'; h.sneak = false; if (d > 1.7) h.goTo(u.pos.x + (h.pos.x - u.pos.x) / d * 1.35, u.pos.z + (h.pos.z - u.pos.z) / d * 1.35); this.scene2 = { ph: 'walk', t: 0 }; this.rts.follow = true; this.rts.td = Math.min(this.rts.td, 7); this.dirty(); }
  play(dt) {
    const S = this.scene2, h = this.hero, u = this.tribe.u; if (!S) return; S.t += dt; const end = () => { h.work = 0; h.lock = u.lock = false; h.pose = u.pose = null; this.tribe.line = ''; this.tribe.mode = 'camp'; this.tribe.tm = 0; this.scene2 = null; this.dirty(); };
    if (this.hunt.threat || h.poseT >= 0) return end(); this.tribe.face(u, h.pos, dt);
    if (S.ph === 'walk') { if (!h.path.length) { if (this.tribe.dist < 2.4) { S.ph = 'kneel'; S.t = 0; S.yes = this.huts.length >= 2; h.stop(); h.lock = u.lock = true; } else return end(); } else if (S.t > 20) return end(); return; }
    this.tribe.face(h, u.pos, dt); h.work = S.ph === 'kneel' ? 1 : 0;
    if (S.ph === 'kneel') { this.tribe.line = S.t > 3 ? S.yes ? '“Yes. This will be our home.”' : '“Build us a hut of our own, Hero. Then ask me again.”' : ''; if (S.t > (S.yes ? 5.2 : 6.6)) { S.ph = 'after'; S.t = 0; } return; }
    if (!S.yes) { this.asked = true; return end(); } this.tribe.line = ''; h.pose = u.pose = S.t < 2.4 ? 'wave' : null;
    if (S.t > 2.6) { this.wed = this.day.h; this.homeId = this.huts[1].id; end(); this.keep(); this.banner('Hero and Peng are married', 'The second hut is their home. Perhaps there will be a child before long.'); }
  }
  /* ---- children ---- */
  get own() { return this.kids.filter(k => !k.of); }
  /* the first comes soon after the wedding, the next when the youngest is three. After the third, only if they ask for one */
  get hoping() { if (this.over?.() || this.pause || this.due || !this.wed) return false; if (this.hope) return true; const L = this.own; return L.length < BROOD && L.every(k => this.age(k) >= 3); }
  get ripe() { return this.hoping && (this.hope ? this.day.h > this.hope : this.own.length > 0 || this.day.h - this.wed > FIRST); }
  /* her belly grows a little every few hours */
  show(k) { k = Math.round(k * 24) / 24; if (k === this.big) return; this.big = k; expect(this.tribe.u.h, k); }
  add(d) { const k = { fed: 80, wait: Math.random() * 4, help: 0, ...d }; k.born = Math.round(d.born * 100) / 100; /* it is part of who they are, also after the game was closed */ this.kids.push(k); return k; }
  async body(k) { // a child has the frame of a grown-up, made small, with a bigger head
    k.making = true; const from = this.models.boy, h = await createHero('hero-asset', { from }), w = new THREE.SkinnedMesh(from.parts.skin.geometry, smockMat(k.girl)); w.receiveShadow = true; w.frustumCulled = false; h.root.add(w); w.bind(h.parts.skin.skeleton, h.parts.skin.bindMatrix); h.parts.smock = w; if (!this.kids.includes(k)) return; const base = h.animate; h.animate = (dt, v, o) => base(dt, v / k.s, o); h.spear?.mesh.removeFromParent(); this.scene.add(h.root); Object.values(h.parts).forEach(m => m.renderOrder = 2); const p = this.door(); k.u = new HeroController(h, p[0], p[1]); k.u.main = false; k.u.run = false; k.h = h; k.making = false; this.grow(k);
  }
  grow(k) { const a = this.age(k), t = clamp((a - 1) / (GROWN + 1), 0, 1); k.s = lerp(.43, k.girl ? .97 : 1, Math.pow(t, .82)); k.h.root.scale.set(k.s * lerp(.95, 1, t), k.s, k.s * lerp(.95, 1, t)); const b = k.h.bones; b.head.scale.setScalar(lerp(1.62, 1, Math.pow(t, .7))); }
  door() { const q = this.home || this.huts[0], c = this.camp.home; if (!q) return this.tribe.spotNear(3, 6); const x = q.x + Math.sin(q.yaw) * 3, z = q.z + Math.cos(q.yaw) * 3; return walkable(x, z) ? [x, z] : this.village.stand(q, { pos: { x: c[0], z: c[1] } }); }
  born() {
    this.due = 0; this.late = false; const girl = Math.random() < .5, L = (girl ? GIRLS : BOYS).filter(n => !this.kids.some(k => k.name === n)), name = L.length ? L[Math.random() * L.length | 0] : (girl ? 'Little Peng' : 'Little Hero'), k = this.add({ name, girl, born: this.day.h }); this.keep(); this.dirty(); this.banner(girl ? 'It’s a girl!' : 'It’s a boy!', 'Peng carries the baby on her back until the first birthday.'); this.naming?.(k);
  }
  rename(k, n) { n = n.replace(/\s+/g, ' ').trim().slice(0, 16); if (n) k.name = n; this.keep(); this.dirty(); }
  update(dt, hours, t) {
    this.play(dt); if (!this.wed && !this.kids.length) return; const now = this.day.h, H = this.day.hour;
    if (this.old) { this.old = false; if (this.due > now) this.due = now + (this.due - now) / 3; }
    if (this.ripe && H >= 6 && H < 12 && this.day.asleep == null && !this.scene2 && !this.hunt.threat) { if (this.room > 0) { this.due = now + TERM; this.hope = 0; this.keep(); this.dirty(); this.banner('Peng is expecting a child', 'The baby will be here in three days.'); } else { this.hope = 0; if (!this.full) { this.full = true; this.say('Hero and Peng would like a child, but every bed is taken. Another hut would make room.'); } } }
    this.show(this.due ? sstep(.08, 1, 1 - (this.due - now) / TERM) : 0); if (this.due && !this.late && this.due - now < 24) { this.late = true; this.say('Peng’s baby will be here within a day'); }
    if (this.due && now >= this.due && this.day.asleep == null && !this.hunt.threat) this.born();
    const small = this.kids.find(k => this.age(k) < 1 && this.carried(k)); this.baby.visible = !!small; if (small) { const f = this.tools.carry === 'basket'; this.baby.position.set(0, .02, f ? .19 : -.185); this.baby.rotation.set(f ? .12 : -.12, f ? Math.PI : 0, 0); }
    const night = H >= 19.3 || H < 6.2, c = this.home ? this.camp.near(this.home) : this.camp.home;
    for (const k of this.kids) {
      if (k.lost && k.u) { k.fed = Math.max(k.fed, 40); continue; } const a = this.age(k); k.fed = Math.max(0, k.fed - hours * HUNGER * (this.day.asleep != null ? .3 : 1) * (.25 + .75 * Math.min(1, a / GROWN))); if (k.fed <= MEALTIME && a >= 1) { if (this.meals.serve(k)) { k.told = false; this.dirty(); } else if (k.fed < HUNGRY && !k.told) { k.told = true; this.say(k.name + ' is hungry, and the store is empty'); } } if (a < 1) { k.fed = 80; continue; }
      if (!k.h) { if (!k.making) { this.body(k); if (now - k.born < YEAR * 1.5) this.say(`${k.name} is one year old and takes the first steps`); } continue; }
      const u = k.u, yr = Math.floor(a); if (yr !== k.yr) { if (k.yr != null && yr === 5) this.say(`${k.name} is five and wants to help`); if (k.yr != null && yr === GROWN) this.banner(k.name + ' has grown up', 'Tall and strong, and still at home by the fire.'); k.yr = yr; } this.grow(k);
      // bedtime: they run home and sleep inside
      if (night) { if (!k.in) { if (!k.bed) { k.bed = true; k.bt = 0; u.pose = null; u.lock = false; u.run = a > 3; u.goTo(...this.door()); } k.bt += dt; if (!u.path.length || k.bt > 25 || this.day.asleep != null) { k.in = true; k.h.root.visible = false; u.stop(); } } } else if (k.in || k.bed) { k.in = k.bed = false; const p = this.door(); u.pos.set(p[0], heightAt(...p), p[1]); k.h.root.visible = true; k.wait = 1; }
      if (k.in) continue; if (!night) this.roam(k, u, a, c, dt); u.update(dt, KIDWISH.set(0, 0), false);
      if (a >= 5 && !night && (k.help += hours) > 5) { k.help = 0; const w = ['stick', 'reed', 'berry', 'grass'].filter(g => !KIND[g].food || this.village.room >= 3)[Math.random() * (this.village.room >= 3 ? 4 : 3) | 0], n = a > 9 ? 4 : 2; this.stock[w] = (this.stock[w] || 0) + n; this.say(`${k.name} brought home ${n} ${KIND[w].name.toLowerCase()}`); this.keep(); this.dirty(); }
    }
  }
  /* play: run about, follow a parent, chase each other, sit by the fire, wave */
  roam(k, u, a, c, dt) {
    k.wait -= dt; if (k.chase) { k.ct -= dt; const o = k.chase.u; if (!o || k.ct < 0 || k.chase.in) { k.chase = null; u.stop(); } else if ((k.re = (k.re || 0) - dt) < 0) { k.re = .6; u.goTo(o.pos.x, o.pos.z); if (Math.hypot(o.pos.x - u.pos.x, o.pos.z - u.pos.z) < 1) { const r = k.chase; k.chase = null; k.wait = 2; if (Math.random() < .7) { r.chase = k; r.ct = 7; r.wait = 9; } } } return; }
    if (u.path.length) return; if (k.sit) { this.tribe.face(u, { x: c[0], z: c[1] }, dt); if (Math.hypot(u.pos.x - c[0], u.pos.z - c[1]) < 3.4) { u.pose = 'sit'; u.lock = true; } if (k.wait > 0) return; k.sit = false; u.pose = null; u.lock = false; k.wait = .5; return; } if (k.wait > 0) return; u.pose = null;
    const r = Math.random(), mate = this.kids.filter(o => o !== k && o.u && !o.in && !o.sit && !o.chase); k.wait = 2 + Math.random() * 5; u.run = a > 2.5 && Math.random() < .6;
    if (mate.length && r < .3) { k.chase = mate[Math.random() * mate.length | 0]; k.ct = 9; u.run = true; } else if (r < .48) { k.sit = true; k.wait = 12 + Math.random() * 12; u.goTo(...this.tribe.spotNear(1.8, 2.6, u.pos, c)); }
    else { const p = r < .68 ? [this.tribe.u, this.hero].find(v => Math.hypot(v.pos.x - c[0], v.pos.z - c[1]) < 16) : null; if (p) { u.goTo(p.pos.x + Math.random() * 2 - 1, p.pos.z + Math.random() * 2 - 1); if (Math.hypot(p.pos.x - u.pos.x, p.pos.z - u.pos.z) < 3) { u.pose = 'wave'; k.wait = 1.8; } } else u.goTo(...this.tribe.spotNear(3, 11, null, c)); }
  }
  hit(o, d) { for (const k of this.kids) if (k.u && !k.in) { const v = k.u.pos.clone().add(V3(0, .5 * k.s, 0)).sub(o); if (v.sub(d.clone().multiplyScalar(v.dot(d))).length() < .5 + this.rts.d * .006) return k; } return null; }
  /* a baby Peng has on her back. The others stay in a hut, with their mother */
  carried(k) { return !k.of || !!k.back && this.tribe.joined; }
  /* Hero or the first Peng is gone: the names have to stay with the right people */
  get parted() { const S = this.settlers?.surv, T = S?.on ? S.s : null; return !!T && !!(T.heir.hero || T.heir.peng || T.gone.peng); }
  /* ---- the cards ---- */
  hutCard(q) {
    if (this.parted) {
      if (!this.wed || q.id !== this.homeId) return null; const S = this.settlers.surv, L = S.line, U = L.union, s = L.spouse, first = this.tribe.joined && !S.s.heir.peng, me = L.leader.name, K = this.kids.filter(k => k.line || !k.of).map(k => `${k.name} (${this.age(k) < 1 ? 'baby' : 'age ' + Math.floor(this.age(k))})`).join(', ');
      return { h: first && U?.who !== 'peng' ? `Home of ${own('Peng')}` : s ? `Home of ${me} and ${s.name}` : `Home of ${me}`, p: (K ? `Children: ${K}. ` : '') + (this.due ? `Peng is expecting. The baby comes ${span(this.due - this.day.h)}.` : S.s.unborn ? `A child of ${S.s.unborn.of} comes ${span(S.s.unborn.due - this.day.h)}.` : K ? '' : 'Quiet, for now.'), a: [] };
    }
    if (!this.wed) return this.tribe.joined && this.huts[1]?.id === q.id ? { h: 'A hut for two', p: 'Room for a family of its own. Hero could ask Peng to marry him now.', a: [['Ask Peng', this.canAsk, () => { this.village.open = null; this.ask(); }]] } : null; if (q.id !== this.homeId) return null;
    const names = this.kids.filter(k => !k.of).map(k => `${k.name} (${this.age(k) < 1 ? 'baby' : 'age ' + Math.floor(this.age(k))})`).join(', '), p = (names ? `Children: ${names}. ` : '') + (this.due ? `Peng is expecting. The baby comes ${span(this.due - this.day.h)}.` : this.room <= 0 ? 'Every bed is taken. Another hut would make room for more children.' : this.hoping ? names ? 'They hope for another child.' : 'They hope for a child.' : names ? '' : 'Quiet, for now.');
    return { h: 'Home of Hero and Peng', p, a: this.due ? [] : this.hoping && this.room > 0 ? [['Wait a while', true, () => { this.hope = 0; this.pause = 1; this.keep(); this.dirty(); }]] : [[names ? 'Ready for another child' : 'Ready for a child', this.room > 0, () => { this.hope = this.day.h; this.pause = 0; this.keep(); this.dirty(); this.say('They hope for good news in the morning'); }]] };
  }
  info() { const k = this.open; if (!k || !this.kids.includes(k)) return null; const a = this.age(k); return { h: k.name, p: `${k.girl ? 'Daughter' : 'Son'} of ${k.of || 'Hero and Peng'}, ${years(a)}. ` + (a < 5 ? 'Plays around the camp and sleeps at home.' : a < GROWN ? 'Helps by bringing home sticks, reeds, grass and berries.' : 'All grown up, and a help around the camp.'), a: [['Change the name', true, () => this.naming?.(k)]] }; }
}
const KIDWISH = new THREE.Vector2();
