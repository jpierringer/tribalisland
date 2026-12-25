/* ===== Screen controls for any size: speed dial, tribe directory, slide-out actions, and fingers ===== */
/* TOUCH turns on with the first finger. Texts written for a keyboard are reworded on the way to the screen */
const SCREEN = { touch: false, compact: false }, KEYWORD = { K: 'Craft', J: 'Gather', N: 'Eat', M: 'Rest', Y: 'Plant', O: 'Tent', L: 'Fish', Z: 'Sneak', T: 'the button that lights up', U: 'Weapon', V: 'Dodge', P: 'Drop', I: 'the chest', G: 'Follow', B: 'Campfire', C: 'Camp', X: 'the fire button', 1: 'Hero', 2: 'Peng', 3: 'Kai', 4: 'Nalu' };
const touchy = s0 => { const s = named(s0); return !SCREEN.touch || !s ? s : touched(s); }, touched = s => s.replace(/ with ([1-3])\b/g, '').replace(/\b([Pp])ress ([A-Z0-9])\b/g, (_, p, k) => (p === 'P' ? 'Tap ' : 'tap ') + (KEYWORD[k] || k)).replace(/ \([A-Z0-9]\)/g, '').replace(/\bPress\b/g, 'Tap').replace(/\bpress\b/g, 'tap').replace(/\bHold the button to\b/g, 'Hold to').replace(/\bClick\b/g, 'Tap').replace(/\bclick\b/g, 'tap').replace(/\bScroll, or drag with the right button, to turn it/g, 'Twist with two fingers to turn it').replace(/\bScroll to turn\b/g, 'Twist with two fingers to turn');

/* one finger taps and drags, two fingers pinch, twist and tilt. H says what each of them means */
function touchInput(canvas, H) {
  const P = new Map(); let one = null, two = null, hold = 0, lastTap = 0;
  const pair = () => { const [a, b] = [...P.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, a: Math.atan2(b.y - a.y, b.x - a.x), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }, turn = v => Math.atan2(Math.sin(v), Math.cos(v));
  const on = (n, f) => canvas.addEventListener(n, e => { if (e.pointerType !== 'touch') return; e.stopImmediatePropagation(); if (e.cancelable) e.preventDefault(); f(e); }, true);
  on('pointerdown', e => {
    H.wake(); try { canvas.setPointerCapture(e.pointerId); } catch { /* the finger is already gone */ } P.set(e.pointerId, { x: e.clientX, y: e.clientY }); clearTimeout(hold); const x = e.clientX, y = e.clientY;
    if (P.size === 1) { one = { x, y, ox: x, oy: y, fish: H.fishing(), ghost: H.grab(x, y) }; const me = one; if (one.fish) { H.point(x, y); if (H.fishNow()) { me.live = true; H.fishDown(x, y); } else me.soon = setTimeout(() => { me.soon = 0; me.live = true; H.fishDown(me.x, me.y); }, 90); /* a second finger may be on its way: then this is the camera, not a cast */ } else if (!one.ghost && H.onHero(x, y)) { me.soon = setTimeout(() => { me.soon = 0; if (H.sling(x, y)) me.sling = true; }, 110); } else if (!one.ghost) hold = setTimeout(() => { if (one && !one.moved) { one.long = true; H.look(x, y); } }, 430); }
    else if (P.size === 2) { if (one?.soon) clearTimeout(one.soon); if (one?.fish) H.fishOff(); if (one?.sling) H.slingUp(false); one = null; two = { ...pair(), mode: null }; two.s = { ...two }; }
  });
  on('pointermove', e => {
    const q = P.get(e.pointerId); if (!q) return; q.x = e.clientX; q.y = e.clientY;
    if (two && P.size === 2) { const n = pair(), s = two.s; if (!two.mode) { const dz = Math.abs(n.d - s.d), da = Math.abs(turn(n.a - s.a)) * s.d / 2, dy = Math.abs(n.y - s.y); if (Math.max(dz, da, dy) < 9) return; two.mode = dy > 1.6 * Math.max(dz, da) ? 'tilt' : 'turn'; Object.assign(two, n); return; } if (two.mode === 'tilt') H.tilt(n.y - two.y); else { H.zoom(two.d / n.d); H.turn(turn(n.a - two.a)); } Object.assign(two, n); return; }
    if (!one) return; const dx = e.clientX - one.x, dy = e.clientY - one.y; if (one.sling) return; if (one.fish) { one.x = e.clientX; one.y = e.clientY; H.point(e.clientX, e.clientY); return; } if (one.ghost) { one.x = e.clientX; one.y = e.clientY; one.moved = true; H.drag(one.x, one.y); return; } if (one.long) return; if (!one.moved && Math.hypot(e.clientX - one.ox, e.clientY - one.oy) < 9) return; if (!one.moved) clearTimeout(hold); one.moved = true; one.x = e.clientX; one.y = e.clientY; H.pan(dx, dy);
  });
  const end = up => e => {
    if (!P.delete(e.pointerId)) return; clearTimeout(hold); if (two) { two = null; const r = [...P.values()][0]; one = r ? { x: r.x, y: r.y, ox: r.x, oy: r.y, moved: true } : null; return; } const o = one; one = null; if (!o) return; if (o.soon) { clearTimeout(o.soon); if (o.fish && up) { o.live = true; H.fishDown(o.x, o.y); } } if (o.sling) { H.slingUp(up); return; } if (o.fish) { up ? H.fishUp() : H.fishOff(); return; } if (up && !o.moved && !o.long) { const n = performance.now(); H.tap(o.x, o.y, n - lastTap < 320); lastTap = n; } if (!o.long) H.point(null);
  };
  on('pointerup', end(true)); on('pointercancel', end(false)); for (const g of ['gesturestart', 'gesturechange']) document.addEventListener(g, e => e.preventDefault()); // Safari must not zoom the page
}

/* what each person can do. `btn` is the button that does it and knows its picture and its words */
const ACTION = {
  weapon: ['btnWeapon', 'There is nothing to change to yet'], sneak: ['btnSneak', 'Not with full arms'], run: ['gait', ''], craft: ['btnCraft', 'Crafting happens at camp'], follow: ['btnFollow', 'There is nobody to call yet'], forage: ['btnForage', 'Peng gathers by herself once there is a hut'], fish: ['btnFish', 'Stand by the pond or the sea to fish'], eat: ['btnEat', 'Not hungry, or nothing to eat here'], rest: ['btnSleep', 'Rest by the fire at camp once it is dark'], tent: ['btnTent', 'For a tent, walk a little way out from camp'], plant: ['btnPlant', 'Peng can dig up a glowbell at night. Then she can plant it.'], ask: ['btnAsk', 'Bring Hero close to Peng first'], fire: ['btnFire', 'Stand by the campfire to move it'], snare: ['btnSnare', 'Hens don’t come this close to the fire'], torch: ['btnTorch', 'After dark, light the torch at a fire'], camp: ['campCard', 'You are at camp'], drop: ['btnDrop', 'There is nothing to put down'],
};
const CANDO = { hero: ['weapon', 'sneak', 'run', 'craft', 'follow', 'fish', 'eat', 'rest', 'tent', 'plant', 'ask', 'fire', 'snare', 'torch', 'camp', 'drop'], peng: ['forage', 'follow', 'plant', 'fish', 'eat', 'craft', 'camp', 'drop'], kai: ['fish', 'follow', 'eat', 'craft', 'snare', 'camp', 'drop'], nalu: ['follow', 'eat', 'craft', 'camp', 'drop'] };
const FAVS = { hero: ['craft', 'sneak'], peng: ['forage', 'follow'], kai: ['fish', 'follow'], nalu: ['follow', 'eat'] };

const attr = (e, k, v) => { v = String(v); if (e.getAttribute(k) !== v) e.setAttribute(k, v); };
class Screen {
  constructor(o) {
    Object.assign(this, o); let f = {}; try { f = JSON.parse(this.store.get('favs')) || {}; } catch { /* start with the usual ones */ } this.favs = { ...structuredClone(FAVS), ...f }; this.third = this.store.get('slot3') || 'kai'; this.edit = false; this.faces = {}; this.states = {}; this.goalOpen = this.store.get('goal') === 'open'; this.spot = null;
    const tap = (id, f) => $(id).addEventListener('click', e => { f(e); e.currentTarget.blur(); });
    for (const n of [1, 2, 3]) tap('s' + n, () => { const m = this.slots()[n - 1]; if (m) this.choose(m); }); tap('btnTribe', () => this.dir($('tribe').hidden)); tap('qmore', () => this.tray($('tray').hidden)); tap('trayedit', () => { this.edit = !this.edit; this.fill(); }); for (const n of [0, 1]) tap('q' + n, () => this.run(this.fav()[n]));
    tap('uact', () => $('btnAct').click()); tap('udodge', () => $('btnDodge').click()); tap('goaltop', () => { this.goalOpen = !this.goalOpen; this.store.set('goal', this.goalOpen ? 'open' : null); this.goal(); }); tap('cyes', () => this.place(0)); tap('cno', () => this.place(2)); this.goal();
    // a tap anywhere else closes what is open, and does nothing more
    addEventListener('pointerdown', e => { let shut = false; const out = (id, ...by) => !$(id).hidden && ![id, ...by].some(i => $(i).contains(e.target)); if (out('tray', 'quick')) { this.tray(false); shut = true; } if (out('tribe', 'btnTribe')) { this.dir(false); shut = true; } if (SCREEN.compact && out('stock', 'btnInv')) { this.closeInv(); shut = true; } if (shut && e.target === this.canvas) { e.stopPropagation(); e.preventDefault(); } }, true);
    addEventListener('keydown', e => { if (e.code === 'Escape' && !($('tray').hidden && $('tribe').hidden)) { e.stopImmediatePropagation(); this.tray(false); this.dir(false); } }, true);
  }
  size() { const w = innerWidth, h = innerHeight, b = document.body.classList; SCREEN.compact = w <= 900 || h <= 520; b.toggle('compact', SCREEN.compact); b.toggle('touch', SCREEN.touch); b.toggle('pocket', SCREEN.touch || SCREEN.compact); b.toggle('tall', w < h); if (!(SCREEN.touch || SCREEN.compact)) this.tray(false); }
  goal() { $('goalmore').hidden = !this.goalOpen; $('goaltop').setAttribute('aria-expanded', this.goalOpen); }
  /* ---- people ---- */
  who(id) { return this.folk().find(m => m.id === id); }
  slots() { const L = this.folk(), two = L.find(m => m.id === 'peng'); return [L[0], two, L.find(m => m.id === this.third && m !== two && m !== L[0]) || L.find(m => m !== two && m !== L[0])]; }
  choose(m) { if (m.u && !m.kid && this.sel() === m.u) { this.center(); return; } const S = this.slots(); if (!S.includes(m)) { this.third = m.id; this.store.set('slot3', m.id); } if (m.kid) this.visit(m.kid); else this.pick(m.u); this.dir(false); this.update(); }
  dir(v) { $('tribe').hidden = !v; $('btnTribe').setAttribute('aria-expanded', v); if (v) { this.closeCards(); this.tray(false); this.list(); } }
  list() { $('skills').innerHTML = this.skills?.() || ''; const L = this.folk(), key = L.map(m => m.id + m.name + (m.face || '').length + (m.u && !m.kid && this.sel() === m.u)).join(); if (key !== this.lkey) { this.lkey = key; $('members').replaceChildren(...L.map(m => { const b = document.createElement('button'), n = document.createElement('span'), a = document.createElement('b'), s = document.createElement('small'); b.append(this.face(m), n); n.append(a, s); a.textContent = m.name; b.setAttribute('aria-pressed', !m.kid && this.sel() === m.u); b.onclick = () => { const q = this.who(m.id); if (q) this.choose(q); this.dir(false); }; return b; })); } [...$('members').children].forEach((b, i) => { const s = b.querySelector('small'); if (L[i] && s.textContent !== L[i].state) s.textContent = L[i].state; }); }
  face(m) { if (m.face) { const i = new Image(); i.alt = ''; i.src = m.face; return i; } const e = document.createElement('i'); e.className = 'noface'; e.textContent = m.name[0]; return e; }
  /* ---- actions ---- */
  me() { return this.folk().find(m => m.u === this.sel())?.id || 'hero'; }
  fav() { return this.favs[this.me()] || FAVS.hero; }
  can(k) { return k === 'run' || k === 'sneak' && !!this.canSneak() || !$(ACTION[k][0]).hidden; }
  label(k) { const b = $(ACTION[k][0]), l = b.querySelector('.lab') || b.querySelector('span'); return k === 'camp' ? 'Go to camp' : l.textContent; }
  run(k) { if (!this.can(k)) { this.say(ACTION[k][1]); return; } this.tray(false); $(ACTION[k][0]).click(); this.update(); }
  tray(v) { if (!v) this.edit = false; $('tray').hidden = !v; $('qmore').setAttribute('aria-expanded', !!v); if (v) { this.closeCards(); this.dir(false); this.tkey = ''; this.fill(); } }
  icon(k) { const s = $(ACTION[k][0]).querySelectorAll('svg'), i = k === 'weapon' ? { spear: 0, knife: 1, axe: 2 }[$('btnWeapon').dataset.w] || 0 : 0; const c = s[i].cloneNode(true); c.removeAttribute('class'); return c; }
  dress(b, k) { const ok = this.can(k), l = this.label(k), p = $(ACTION[k][0]).getAttribute('aria-pressed') === 'true' && k !== 'run', key = k + (k === 'weapon' ? $('btnWeapon').dataset.w : ''); if (b.dataset.k !== key) { b.dataset.k = key; b.querySelector('svg')?.remove(); b.prepend(this.icon(k)); } if (b.getAttribute('aria-label') !== l) b.setAttribute('aria-label', l); b.dataset.off = !ok; b.setAttribute('aria-pressed', p); return l; }
  fill() {
    const me = this.me(), F = this.fav(), L = CANDO[me].filter(k => this.edit || this.can(k) && !F.includes(k)), key = me + this.edit + L.join() + F.join(); $('trayedit').textContent = this.edit ? 'Done' : 'Choose favorites'; $('trayh').textContent = this.edit ? `Two favorites for ${this.who(me).name}` : ''; $('trayh').hidden = !this.edit;
    if (key !== this.tkey) { this.tkey = key; $('traygrid').replaceChildren(...L.map(k => { const b = document.createElement('button'), s = document.createElement('span'); b.dataset.a = k; b.append(s); b.onclick = () => { if (!this.edit) { this.run(k); return; } let f = [...this.fav()]; if (f.includes(k)) return; f = [f[1], k]; this.favs[this.me()] = f; this.store.set('favs', JSON.stringify(this.favs)); this.fill(); this.update(); }; return b; })); }
    for (const b of $('traygrid').children) { const k = b.dataset.a, l = this.dress(b, k), s = b.querySelector('span'); if (s.textContent !== l) s.textContent = l; b.classList.toggle('star', this.edit && F.includes(k)); if (this.edit) b.dataset.off = false; } $('trayempty').hidden = L.length > 0;
  }
  /* ---- placing with a finger: the preview waits in the middle, follows a drag, and is set down with the check mark ---- */
  touchPlace(on) { const act = on && SCREEN.touch; if (!!act !== !!this.spot) { this.spot = act ? this.start?.() || this.ground(innerWidth / 2, innerHeight * .46) : null; $('confirm').hidden = !this.spot; document.body.classList.toggle('placing', !!this.spot); if (act) { this.tray(false); this.dir(false); } } if (!this.spot) return null; return this.screen(this.spot); }
  move(x, y) { const g = this.ground(x, y); if (g) this.spot = g; }
  place(b) { if (!this.spot) return; const p = this.screen(this.spot); this.order([p[0] / innerWidth * 2 - 1, 1 - p[1] / innerHeight * 2], false, b); }
  /* ---- a few times a second ---- */
  update() {
    const S = this.slots(), sel = this.sel(); if (sel && !S.some(m => m?.u === sel)) { const m = this.folk().find(m => m.u === sel); if (m) { this.third = m.id; this.store.set('slot3', m.id); return this.update(); } }
    [1, 2, 3].forEach((n, i) => { const m = S[i], b = $('s' + n); if (b.hidden !== !m) b.hidden = !m; if (!m) return; const q = s => b.querySelector(s); if (b.dataset.id !== m.id || b.dataset.f !== '' + (m.face || '').length) { b.dataset.id = m.id; b.dataset.f = (m.face || '').length; q('.pic').replaceChildren(this.face(m)); b.style.setProperty('--ring', m.ring); } if (q('.name').textContent !== m.name) q('.name').textContent = m.name; if (q('.sub').textContent !== m.state) q('.sub').textContent = m.state; attr(b, 'aria-label', `${m.name}, ${m.state}`); attr(b, 'aria-pressed', !m.kid && m.u === sel);
      const hp = m.hp == null ? null : Math.round(m.hp), fed = m.fed == null ? null : Math.round(m.fed), wet = m.wet == null || m.wet > 60 ? null : Math.round(m.wet), k = [hp, fed, wet].join(); if (b.dataset.v !== k) { b.dataset.v = k; const c = hp > 55 ? '#8fc04a' : hp > 25 ? '#ffb13d' : '#ff5a36', w = fed <= HUNGRY ? '#ff5a36' : '#e0a14a'; for (const [c1, v, col] of [['.hp', hp, c], ['.fed', fed, w], ['.wet', wet, '#59b4e8']]) { const e = q(c1); e.hidden = v == null; e.firstElementChild.style.width = v + '%'; e.firstElementChild.style.background = col; } b.style.setProperty('--r1', hp == null ? 0 : hp); b.style.setProperty('--c1', c); b.style.setProperty('--r2', fed ?? 0); b.style.setProperty('--c2', w); b.classList.toggle('dry', wet != null); } });
    $('btnTribe').hidden = this.folk().length < 3; if (!$('tribe').hidden) this.list();
    if (!document.body.classList.contains('pocket')) return; const F = this.fav(); this.dress($('q0'), F[0]); this.dress($('q1'), F[1]); if (!$('tray').hidden) this.fill();
    const a = !$('btnAct').hidden, d = !$('btnDodge').hidden; $('uact').hidden = !a; if (a) { if ($('uact').textContent !== $('actlabel').textContent) $('uact').textContent = $('actlabel').textContent; $('uact').dataset.on = $('btnAct').dataset.on; } $('udodge').hidden = !d; { const f = $('btnFire').dataset.s; $('qmore').dataset.on = !F.includes('craft') && $('btnCraft').dataset.on === 'true' && this.can('craft'); const v = f === 'ready' || f === 'walking' || f === 'building'; $('ufire').hidden = !v; if (v && $('ufire').textContent !== $('firelabel').textContent) $('ufire').textContent = $('firelabel').textContent; }
  }
}
