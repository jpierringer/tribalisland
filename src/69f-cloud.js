/* ===== Accounts and cloud saves. The game always runs from the local save; this keeps it and the server's copy in step ===== */
const CLOUD = { url: 'https://sjwarllnehssyphoormc.supabase.co', key: 'sb_publishable_eGv0iwOKZ1DP6JixaXZnrQ_vI6nax4S', schema: 'tribal', every: 25e3, idle: 45e3 };
const GAMEKEYS = ['camp', 'hunt', 'tribe', 'stuff', 'slots'];
/* What to do with the two shelves of games. local: {played}; base: where they last agreed {rev, played}; server: {rev}.
     only here -> upload;  only there -> download;  same revision -> upload what is new;  server moved on -> download, and if there is something new here too, join them game by game */
function syncPlan(local, base, server) {
  if (!server) return local ? 'upload' : 'none'; if (!local) return 'download';
  const fresh = !base?.rev || local.played > (base.played || 0); if (base?.rev === server.rev) return fresh ? 'upload' : 'same';
  return fresh ? 'join' : 'download';
}
const verNum = v => { const [a, b] = String(v || '0').split('.').map(Number); return (a || 0) * 1000 + (b || 0); };
const ago = ms => { const m = ms / 60000; return m < 1.5 ? 'just now' : m < 60 ? Math.round(m) + ' minutes ago' : m < 90 ? 'an hour ago' : m < 1440 ? Math.round(m / 60) + ' hours ago' : m < 2880 ? 'yesterday' : Math.round(m / 1440) + ' days ago'; };
const SAYS = {
  offline: 'No connection right now. Your game is safe on this device and will be saved online later.', setup: 'Online saves are not switched on yet. Your game is safe on this device.', bad_pin: 'A PIN is 4 to 8 digits.', bad_email: 'That email does not look right.', email_taken: 'There is already an account with this email. Sign in with its PIN, or reset the PIN.', wrong: 'The email or the PIN is not right. If you have no account yet, choose Create account.', taken: 'You already have an account with this email, but this is not its PIN. Try another, or reset it.', locked: 'Too many wrong PINs.', too_many: 'Too many accounts were made on this device.', signed_out: 'You were signed out. Sign in again.', no_account: 'There is no account with this email yet. Create one.', not_proven: 'That code is no longer fresh. Ask for a new one.', code: 'That code is not right, or it is too old.', slow: 'Too many emails for now. Wait a few minutes and try again.', big: 'This game is too big to save online.', other: 'Something went wrong. Try again in a moment.',
};
class Cloud {
  constructor() {
    const read = k => { try { return JSON.parse(store.get(k)); } catch { return null; } }; this.auth = read('auth'); this.me = read('me'); this.base = read('sync'); this.off = read('clock') || 0; this.state = this.me ? 'wait' : 'out'; this.last = 0; this.busy = null; this.pushT = 0; this.hold = false; this.tidy(); this.ver = document.getElementById('ver2')?.textContent.match(/[\d.]+/)?.[0] || '0'; this.listen = () => {};
    const input = () => this.touched(); for (const e of ['pointerdown', 'keydown', 'wheel']) addEventListener(e, input, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => { if (document.hidden) { this.flush?.(); this.push(true); } else this.wake(); }); addEventListener('pagehide', () => { this.flush?.(); this.push(true); }); addEventListener('online', () => this.wake()); addEventListener('pageshow', e => { if (e.persisted) this.wake(); });
  }
  put(k, v) { store.set(k, v == null ? null : JSON.stringify(v)); }
  now() { return Date.now() + this.off; }
  /* ---- the game on this device ---- */
  get played() { return +store.get('played') || 0; }
  touched() { const n = Date.now(), slept = n - this.last > CLOUD.idle && this.last; this.last = n; if (this.hold || this.checking) return; if (slept && this.me) { this.wake(); return; } if (store.get('camp') && n - (this.wrote || 0) > 3000) { this.wrote = n; store.set('played', String(Math.round(this.now()))); } }
  local() { if (!store.get('camp') && !store.get('slots')) return null; let g = store.get('game'); if (!g) { g = newId(); store.set('game', g); } return { game: g, played: this.played }; }
  shelf() { const L = this.local(); return openShelf(this.shot(), L?.game, L?.played); }
  lay(s) { for (const k of GAMEKEYS) store.set(k, typeof s[k] === 'string' ? s[k] : null); }
  /* a save from before there were slots gets them */
  tidy() { if (!store.world && store.get('camp') && !store.get('slots')) this.lay(closeShelf(this.shelf())); }
  shot() { const s = {}; for (const k of GAMEKEYS) { const v = store.get(k); if (v != null) s[k] = v; } return s; }
  info(s = this.shot()) { try { const d = JSON.parse(s.stuff || '{}'); return { kind: kindOf(d), slot: +(readJson(s.slots).at?.[1] || 1), day: Math.floor((d.day ?? 8) / 24) + 1, people: d.heads || 1 + (s.tribe === '2') + (d.tools?.kai && s.tribe === '2' ? 1 : 0) + (d.tools?.nalu && s.tribe === '2' ? 1 : 0) + (d.folk?.who || []).filter(w => (PERSON[w[0]]?.age ?? 0) + ((d.day ?? 8) - w[4]) / YEAR >= GROWN).length, pigs: d.village?.pigs?.length || 0 }; } catch { return { day: 1, people: 1, pigs: 0 }; } }
  write(state, game, rev, played) { store.frozen = false; this.lay(state); store.set('game', game); store.set('played', String(Math.round(played))); this.tidy(); this.agree(rev, played); }
  agree(rev, played) { this.base = { rev, played }; this.put('sync', this.base); }
  /* ---- talking to Supabase ---- */
  async call(path, body, token, keep) {
    let r; const c = new AbortController(), t = setTimeout(() => c.abort(), 12e3); try { r = await fetch(CLOUD.url + path, { method: 'POST', keepalive: !!keep, signal: c.signal, headers: { apikey: CLOUD.key, 'Content-Type': 'application/json', 'Content-Profile': CLOUD.schema, ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: JSON.stringify(body || {}) }); } catch { throw Object.assign(new Error('offline'), { code: 'offline' }); } finally { clearTimeout(t); }
    let d = null; try { d = await r.json(); } catch { /* no body */ } if (r.ok) return d; if (r.status === 401 && this.auth && token === this.auth.a) { this.auth.x = 0; throw Object.assign(new Error('expired'), { code: 'offline' }); } const m = String(d?.message || d?.msg || d?.error_description || d?.error || ''); throw Object.assign(new Error(m), { status: r.status, code: SAYS[m] ? m : /PGRST106|PGRST202/.test(d?.code) || r.status === 404 ? 'setup' : r.status === 429 || /rate_limit/.test(d?.error_code) ? 'slow' : /saves_state_check|backups_state_check/.test(m) ? 'big' : r.status >= 500 ? 'offline' : 'other' });
  }
  take(d) { this.auth = { a: d.access_token, r: d.refresh_token, x: Date.now() + (d.expires_in || 3600) * 1000 }; this.put('auth', this.auth); return this.auth.a; }
  async token(make) {
    if (this.auth && this.auth.x - Date.now() > 60e3) return this.auth.a; if (this.getting) return this.getting;
    return this.getting = (async () => {
      try { const o = JSON.parse(store.get('auth')); if (o && o.x - Date.now() > 60e3) { this.auth = o; return o.a; } if (o) this.auth = o; } catch { /* none stored */ } // another tab may have renewed it
      if (this.auth) try { return this.take(await this.call('/auth/v1/token?grant_type=refresh_token', { refresh_token: this.auth.r })); } catch (e) { if (e.code === 'offline' || e.code === 'slow') throw e; this.auth = null; this.put('auth', null); }
      if (!make) throw Object.assign(new Error('signed_out'), { code: 'signed_out' }); return this.take(await this.call('/auth/v1/signup', { data: {} }));
    })().finally(() => { this.getting = null; });
  }
  async rpc(fn, args, { make, keep } = {}) { const d = await this.call('/rest/v1/rpc/' + fn, args, await this.token(make), keep); if (d?.now) { this.off = Math.round(d.now - Date.now()); this.put('clock', this.off); } if (d?.player) { this.me = d.player; this.put('me', d.player); } return d; }
  label() { const u = navigator.userAgent, t = navigator.maxTouchPoints > 1; return /iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) || /Macintosh/.test(u) && t ? 'iPad' : /Android/.test(u) ? /Mobile/.test(u) ? 'Android phone' : 'Android tablet' : /Macintosh/.test(u) ? 'Mac' : /Windows/.test(u) ? 'Windows PC' : /Linux|CrOS/.test(u) ? 'computer' : 'another device'; }
  set(s) { if (this.state !== s) { this.state = s; } this.listen(s); }
  fail(e) { if (e.code === 'signed_out') { this.me = null; this.put('me', null); this.set('out'); } else this.set(e.code === 'setup' || e.code === 'big' ? e.code : 'offline'); return e; }
  /* ---- keeping in step ---- */
  one(f) { const p = (this.busy || Promise.resolve()).catch(() => {}).then(f); this.busy = p; return p; }
  /* before the game reads its save. It never waits long: without an answer the game starts from what is here */
  async begin() { if (!this.me) return; this.checking = true; try { await Promise.race([this.step('boot'), new Promise(r => { this.late = setTimeout(r, 7000); this.stopLate = () => clearTimeout(this.late); })]); } catch { /* offline: carry on */ } finally { this.checking = false; this.booted = true; } }
  wake() { if (!this.me || this.checking || this.hold || !this.booted) return; this.checking = true; this.step('wake').catch(() => {}).finally(() => { this.checking = false; this.last = Date.now(); }); }
  step(when, d) {
    return this.one(async () => {
      try { d ??= await this.rpc('status'); } catch (e) { throw this.fail(e); } if (!d.player) { this.me = null; this.put('me', null); this.set('out'); return; } const S = d.save; this.save = S;
      if (S && verNum(S.ver) > verNum(this.ver)) { this.set('old'); this.stopLate?.(); return; } const L = this.local(), plan = syncPlan(L, this.base, S); this.plan = plan;
      if (plan === 'none' || plan === 'same') { this.set('ok'); return; } if (plan === 'upload') { await this.send(S); return; }
      if (!L && (when === 'wake' || when === 'push')) { this.set('ok'); return; } /* nothing begun here yet: do not pull him away from it */
      if (plan === 'join') await this.join(S, L, when); else { this.stopLate?.(); await this.load(S, when); }
    });
  }
  /* both sides have something new. The game being played goes on, unless it went further elsewhere */
  async join(S, L, when) {
    let d; try { d = await this.rpc('get_save'); } catch (e) { throw this.fail(e); } if (!d.state) return; S = d.save; this.flush?.(); L = this.local(); const A = openShelf(this.shot(), L.game, L.played), B = openShelf(d.state, S.game, S.played_at), mine = A.games[A.at], theirs = Object.values(B.games).find(g => g.id === A.id), dead = (B.gone[A.id] || 0) >= (mine?.played || 0) && !!B.gone[A.id], over = dead || !!theirs && theirs.played > (mine?.played || 0);
    this.stopLate?.(); if (over && when === 'push' && theirs) { this.pause(); await this.ask('moved', { there: { ...S, info: this.info({ stuff: JSON.stringify(theirs.stuff), tribe: theirs.tribe }), played_at: theirs.played } }); this.resume(); }
    const { L: J, lost } = joinShelves(A, B, dead ? B.id : A.id), has = g => Object.values(J.games).some(q => q.id === g.id && q.played === g.played); if (over && mine || lost.some(g => Object.values(A.games).includes(g))) await this.copy(L);
    const played = Math.max(L.played, S.played_at), again = this.booted && (over || J.id !== A.id); /* the moment of this game's last move stays its own */ store.frozen = false; this.lay(closeShelf(J)); store.set('game', S.game); store.set('played', String(Math.round(J.games[J.at]?.played || played))); this.glory?.(J.glory); this.base = null; const hold = this.flush; if (again) this.flush = null;
    try { await this.send(S, Object.values(B.games).some(g => !has(g))); } catch (e) { /* joined here, and sent the next time */ if (!again) { this.flush = hold; throw e; } } if (again) { store.frozen = true; this.restart({ ...S, info: this.info() }); } else { this.flush = hold; if (when === 'in') this.note?.('Your saved games are together now'); }
  }
  pause() { this.hold = true; store.frozen = true; } resume() { this.hold = false; store.frozen = false; }
  async copy(L) { try { const s = this.shot(); await this.rpc('keep_copy', { p_game: L.game, p_state: s, p_info: this.info(s), p_ver: this.ver, p_played_at: L.played || this.now() }); } catch (e) { if (e.code !== 'big') throw this.fail(e); } }
  async load(S, when) { let d; try { d = await this.rpc('get_save'); } catch (e) { throw this.fail(e); } if (!d.state) return; this.write(d.state, d.save.game, d.save.rev, d.save.played_at); this.save = d.save; this.set('ok'); if (when !== 'boot' || this.booted) this.restart(d.save); }
  /* the running game cannot swallow another save, so the page starts again with it */
  restart(S) { store.frozen = true; this.hold = true; this.note?.(`Continuing ${S?.label && !S.mine ? 'from your ' + S.label : 'your game'}: day ${S?.info?.day || 1}`); setTimeout(() => location.reload(), 900); }
  async send(S, backup, keep) {
    this.flush?.(); backup ||= !!store.get('stash'); const L = this.local(); if (!L) return; const s = this.shot(), played = L.played || Math.round(this.now()); if (!L.played) store.set('played', String(played)); this.set('busy');
    try { const d = await this.rpc('put_save', { p_base: S?.rev || 0, p_game: L.game, p_state: s, p_info: this.info(s), p_ver: this.ver, p_played_at: played, p_backup: !!backup }, { keep }); this.save = d.save; this.pushT = Date.now(); if (d.conflict) return 'conflict'; store.set('stash', null); this.agree(d.save.rev, played); this.set('ok'); } catch (e) { throw this.fail(e); }
  }
  get dirty() { const L = this.local(); return !!L && L.played > (this.base?.played || 0); }
  /* only what somebody really played is sent: a laptop left open on the table must not overwrite the tablet */
  push(leaving) { if (!this.me || !this.booted || this.hold || this.checking || this.state === 'old' || !this.dirty) return; if (leaving) { const n = JSON.stringify(this.shot()).length; return this.one(() => this.dirty && this.send(this.base, false, n < 5e4)).catch(() => {}); } return this.one(() => this.send(this.base)).then(r => { if (r === 'conflict') return this.step('push', { player: this.me, save: this.save }); }).catch(() => {}); }
  tick() { const n = Date.now(); if (this.me && !this.hold && !document.hidden && n - this.pushT > (this.state === 'offline' ? 60e3 : CLOUD.every)) { this.pushT = n; this.push(); } }
  /* ---- the account ---- */
  async enter(fn, email, pin) { const d = await this.rpc(fn, { p_email: email, p_pin: pin, p_label: this.label() }, { make: true }); if (d.error) throw Object.assign(new Error(d.error), { code: d.error, minutes: d.minutes, left: d.left }); if (store.get('owner') !== d.player.email) { this.base = null; this.put('sync', null); store.set('owner', d.player.email); } this.set('busy'); return d; }
  async leave(wipe, all) { this.flush?.(); if (this.dirty) try { await this.one(() => this.send(this.base)); } catch { if (wipe) throw Object.assign(new Error('offline'), { code: 'offline' }); } try { await this.rpc('sign_out', { p_all: !!all }); } catch (e) { if (all) throw e; } this.me = this.auth = this.base = null; for (const k of ['me', 'auth', 'sync', 'owner']) store.set(k, null); if (wipe) { for (const k of [...GAMEKEYS, 'game', 'played']) store.set(k, null); store.frozen = true; this.hold = true; location.reload(); } this.set('out'); }
  mail(email) { return this.call('/auth/v1/otp?redirect_to=' + encodeURIComponent(location.origin + location.pathname), { email, create_user: true, data: {} }); }
  /* the code proves the mailbox. Its session is used once, for this, and never kept */
  async code(email, token, pin) { let s; try { s = await this.call('/auth/v1/verify', { type: 'email', email, token }); } catch (e) { throw e.code === 'other' ? Object.assign(e, { code: 'code' }) : e; } try { await this.call('/rest/v1/rpc/recover', { p_pin: pin || null }, s.access_token); } finally { this.call('/auth/v1/logout?scope=local', {}, s.access_token).catch(() => {}); } }
}

/* ===== The window behind the person button ===== */
class Account {
  constructor(cloud) {
    this.c = cloud; this.d = $('account'); this.b = $('btnUser'); this.b.addEventListener('click', () => { this.open(); this.b.blur(); }); this.d.addEventListener('cancel', e => { if (this.must) e.preventDefault(); }); this.d.addEventListener('close', () => { this.view = ''; }); this.d.addEventListener('pointerdown', e => { if (e.target === this.d && !this.must) this.d.close(); }); cloud.ask = (k, a) => this.ask(k, a); cloud.listen = s => this.light(s); this.light(cloud.state);
  }
  light(s) { this.b.dataset.s = s; const t = { out: 'Sign in to play on all your devices', ok: 'Your game is saved online', busy: 'Saving', wait: 'Connecting', offline: 'Not connected', setup: 'Online saves are not switched on', big: 'This game is too big to save online', old: 'A newer version of the game is needed' }[s]; this.b.title = t; this.b.setAttribute('aria-label', 'Account. ' + t); if (this.view === 'me' && this.line) this.line.textContent = this.where(); }
  open() { this.show(this.c.me ? 'me' : 'in'); }
  el(tag, text, at) { const e = document.createElement(tag); if (text != null) e.textContent = text; Object.assign(e, at); return e; }
  show(view, a = {}) {
    this.view = view; const D = this.d; D.replaceChildren(); this.err = this.el('p', '', { className: 'err' }); this.err.setAttribute('role', 'alert'); this.err.hidden = true; this.must = view === 'moved'; if (!this.must) { const x = this.el('button', '', { className: 'x', type: 'button', onclick: () => D.close() }); x.setAttribute('aria-label', 'Close'); x.innerHTML = '<svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="m5 5 10 10M15 5 5 15"/></svg>'; D.append(x); } this[view + 'View'](D, a); if (!D.open) D.showModal();
  }
  fail(e) { this.err.hidden = false; this.err.textContent = (SAYS[e.code] || SAYS.other) + (e.code === 'locked' && e.minutes ? ` Try again in ${e.minutes > 90 ? Math.ceil(e.minutes / 60) + ' hours' : e.minutes + ' minutes'}, or reset the PIN.` : (e.code === 'wrong' || e.code === 'taken') && e.left != null && e.left < 3 ? e.left ? ` ${e.left} more ${e.left === 1 ? 'try' : 'tries'}.` : ' The account now rests for a while.' : ''); if (!SAYS[e.code]) console.error(e); }
  async run(b, f) { const D = this.d, all = [...D.querySelectorAll('button')]; this.err.hidden = true; all.forEach(x => x.disabled = true); b?.classList.add('busy'); try { return await f(); } catch (e) { this.fail(e); } finally { all.forEach(x => x.disabled = false); b?.classList.remove('busy'); } }
  field(label, at) { const l = this.el('label'), i = this.el('input', null, at); i.setAttribute('aria-label', label); if (at.mode) i.inputMode = at.mode; if (at.auto) i.autocomplete = at.auto; i.spellcheck = false; i.autocapitalize = 'off'; l.append(this.el('span', label), i); return [l, i]; }
  mailField(v) { return this.field('Email', { type: 'email', auto: 'username', name: 'email', maxLength: 254, value: v || this.mail || '', required: true }); }
  pinField(label = 'PIN, 4 to 8 digits', auto = 'current-password') { const r = this.field(label, { type: 'password', mode: 'numeric', auto, name: 'pin', maxLength: 8, minLength: 4, pattern: '[0-9]{4,8}', required: true }); r[1].addEventListener('input', () => { r[1].value = r[1].value.replace(/\D/g, ''); }); return r; }
  btn(text, f, cls = '') { return this.el('button', text, { type: 'button', className: cls, onclick: f }); }
  form(D, ...kids) { const f = this.el('form'); f.noValidate = true; f.append(...kids); D.append(f); return f; }
  check(mail, pin) { const v = mail?.value.trim(); if (mail && !/^\S+@\S+\.\S+$/.test(v)) { this.fail({ code: 'bad_email' }); mail.focus(); return false; } if (pin && !/^\d{4,8}$/.test(pin.value)) { this.fail({ code: 'bad_pin' }); pin.focus(); return false; } if (mail) this.mail = v; return true; }
  /* signed out: one form with two tabs and a single button, so Return on the keyboard can only do what the button says.
     It opens on "Create account" where a game is already going and nobody has signed in before */
  inView(D, a) {
    const up = (a.tab || (!store.get('known') && this.c.local() ? 'up' : 'in')) === 'up', [ml, m] = this.mailField(), [pl, p] = this.pinField(up ? 'Choose a PIN, 4 to 8 digits' : 'PIN', up ? 'new-password' : 'current-password'); if (a.pin) p.value = a.pin;
    const swap = (tab, err) => { this.mail = m.value.trim(); this.show('in', { tab, pin: p.value, err }); }, tab = (t, name, on) => { const b = this.btn(name, () => { if (!on) swap(t); }); b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', on); return b; }, tabs = this.el('div', null, { className: 'tabs' }); tabs.setAttribute('role', 'tablist'); tabs.append(tab('up', 'Create account', up), tab('in', 'Sign in', !up));
    const go = this.el('button', up ? 'Create account' : 'Sign in', { type: 'submit', className: 'main' });
    const f = this.form(D, this.el('h2', 'Play on all your devices'), tabs, this.el('p', up ? 'Your game is saved online, and you carry on with it on your phone, tablet or computer.' : 'Welcome back. Carry on where you stopped.'), ml, pl, this.err, this.row(go), ...(up ? [] : [this.btn('I forgot my PIN', () => { this.mail = m.value.trim(); this.show('forgot'); }, 'link')]));
    f.onsubmit = e => { e.preventDefault(); if (!this.check(m, p)) return; this.run(go, async () => {
      let d, made = up; try { d = await this.c.enter(up ? 'sign_up' : 'sign_in', this.mail, p.value); } catch (e) { if (e.code !== 'email_taken') throw e; made = false; /* there is one already: if the PIN fits, he is simply signed in */ try { d = await this.c.enter('sign_in', this.mail, p.value); } catch (x) { if (x.code !== 'wrong') throw x; p.value = ''; swap('in', { ...x, code: 'taken' }); return; } }
      store.set('known', '1'); if (made) this.show('welcome'); else this.d.close(); this.c.checking = true; try { await this.c.step('in', d); } catch { /* shown on the button */ } finally { this.c.checking = false; } if (this.view === 'welcome' || this.view === 'me') this.line && (this.line.textContent = this.where()); else if (!this.c.hold) this.c.note?.('Signed in. Your game is saved online.');
    }); }; if (a.err) this.fail(a.err);
  }
  row(...b) { const r = this.el('div', null, { className: 'row' }); r.append(...b); return r; }
  welcomeView(D) { const [nl, n] = this.field('Your name, if you like', { type: 'text', auto: 'nickname', name: 'nick', maxLength: 24 }), b = this.el('button', 'Back to the island', { type: 'submit', className: 'main' }); this.line = this.el('p', this.where()); const f = this.form(D, this.el('h2', 'Your account is ready'), this.line, nl, this.err, this.row(b, this.btn('Test account recovery', () => this.show('forgot', { test: true })))); f.onsubmit = e => { e.preventDefault(); if (!n.value.trim()) { this.d.close(); return; } this.run(b, async () => { await this.c.rpc('set_name', { p_name: n.value }); this.d.close(); }); }; }
  where() { const c = this.c, s = c.save, i = s?.info; if (c.state === 'offline') return SAYS.offline; if (c.state === 'setup' || c.state === 'big') return SAYS[c.state]; if (c.state === 'old') return 'Your online game comes from a newer version. Reload the page to get it.'; if (c.state === 'busy' || c.state === 'wait') return 'Saving your game…'; if (!s) return 'Your game is saved online as soon as you have a camp.'; return `Saved online ${ago(c.now() - s.saved_at)}: ${KINDS[i?.kind] || 'Campaign'}, day ${i?.day || 1}, ${i?.people || 1} in your tribe.`; }
  meView(D) {
    const c = this.c, [nl, n] = this.field('Name', { type: 'text', auto: 'nickname', name: 'nick', maxLength: 24, value: c.me.name || '' }); this.line = this.el('p', this.where()); const save = async () => { if (n.value.trim() !== (c.me.name || '')) await this.run(null, () => c.rpc('set_name', { p_name: n.value })); }; n.onchange = save; const now = this.btn('Save now', () => this.run(now, async () => { c.touched(); if (c.state === 'old') { location.reload(); return; } c.checking = true; try { await c.step('me'); } finally { c.checking = false; } this.line.textContent = this.where(); }));
    const f = this.form(D, this.el('h2', c.me.name || 'Your account'), this.el('p', c.me.email, { className: 'mail' }), this.line, nl, this.err, this.list(now, this.btn('Saved games', () => { this.d.close(); $('btnSurv').click(); }), this.btn('Earlier saves', () => this.show('old')), this.btn('Change PIN', () => this.show('pin')), this.btn(c.me.recovery_ok ? 'Test account recovery again' : 'Test account recovery', () => this.show('forgot', { test: true })), this.btn('Sign out', () => this.show('leave')))); if (c.me.recovery_ok) f.lastChild.before(this.el('p', 'Recovery works: a code reached your email.', { className: 'ok' })); f.onsubmit = e => { e.preventDefault(); n.blur(); };
  }
  list(...b) { const r = this.el('div', null, { className: 'list' }); r.append(...b); return r; }
  pinView(D) { const [pl, p] = this.pinField('New PIN, 4 to 8 digits', 'new-password'), b = this.el('button', 'Set the new PIN', { type: 'submit', className: 'main' }); const u = this.el('input', null, { type: 'email', value: this.c.me.email, hidden: true, readOnly: true }); u.autocomplete = 'username'; const f = this.form(D, this.el('h2', 'Change PIN'), this.el('p', 'You are signed in, so you do not need the old one.'), u, pl, this.err, this.row(b, this.btn('Back', () => this.show('me')))); f.onsubmit = e => { e.preventDefault(); if (this.check(null, p)) this.run(b, async () => { await this.c.rpc('set_pin', { p_pin: p.value }); this.show('done', { h: 'New PIN set', p: 'Use it the next time you sign in.' }); }); }; }
  doneView(D, a) { const b = this.btn('Back to the island', () => this.d.close(), 'main'); this.form(D, this.el('h2', a.h), this.el('p', a.p), this.row(b)); }
  /* forgotten PIN, and trying that out while you still know it */
  forgotView(D, a) { const [ml, m] = this.mailField(a.test ? this.c.me.email : ''), b = this.el('button', 'Email me a code', { type: 'submit', className: 'main' }); if (a.test) m.readOnly = true; const f = this.form(D, this.el('h2', a.test ? 'Test account recovery' : 'Forgot your PIN?'), this.el('p', a.test ? 'We email you a code, just as if you had forgotten your PIN. Your PIN stays as it is.' : 'We email you a code. With it you choose a new PIN.'), ml, this.err, this.row(b, this.btn('Back', () => this.show(a.test ? 'me' : 'in')))); f.onsubmit = e => { e.preventDefault(); if (this.check(m)) this.run(b, async () => { await this.c.mail(this.mail); this.show('code', a); }); }; }
  codeView(D, a) {
    const [cl, k] = this.field('Code from the email', { type: 'text', mode: 'numeric', auto: 'one-time-code', name: 'code', maxLength: 10 }), [pl, p] = this.pinField('New PIN, 4 to 8 digits', 'new-password'), b = this.el('button', a.test ? 'Check the code' : 'Set the new PIN', { type: 'submit', className: 'main' }); k.addEventListener('input', () => { k.value = k.value.replace(/\D/g, ''); });
    const f = this.form(D, this.el('h2', 'Check your email'), this.el('p', `If ${this.mail} can be reached, a code is on its way. It may take a minute, and it may land in spam.`), cl, ...(a.test ? [] : [pl]), this.err, this.row(b, this.btn('Send it again', () => this.show('forgot', a)))); f.onsubmit = e => { e.preventDefault(); if (k.value.length < 6) { this.fail({ code: 'code' }); return; } if (!a.test && !this.check(null, p)) return; this.run(b, async () => { await this.c.code(this.mail, k.value, a.test ? null : p.value); if (a.test) { this.c.me.recovery_ok = true; this.c.put('me', this.c.me); this.show('done', { h: 'Recovery works', p: 'The code reached you. If you ever forget your PIN, this is how you get back in.' }); return; } const d = await this.c.enter('sign_in', this.mail, p.value); store.set('known', '1'); this.d.close(); this.c.checking = true; try { await this.c.step('in', d); } finally { this.c.checking = false; } }); };
  }
  leaveView(D) { const go = (b, w, all) => this.run(b, async () => { await this.c.leave(w, all); this.d.close(); }), a = this.btn('Sign out, keep the game here', () => go(a), 'main'), b = this.btn('Sign out and clear this device', () => go(b, true)), c = this.btn('Sign out on all devices', () => go(c, false, true)); this.form(D, this.el('h2', 'Sign out'), this.el('p', 'Your online game stays where it is. You can sign in again at any time.'), this.err, this.list(a, b, c, this.btn('Back', () => this.show('me')))); }
  /* what a newer save replaced. Each copy holds a whole shelf, so the games in it are listed one by one */
  async oldView(D) {
    const c = this.c, w = this.el('div', null, { className: 'list' }), p = this.el('p', 'Looking…'); this.form(D, this.el('h2', 'Earlier saves'), p, w, this.err, this.row(this.btn('Back', () => this.show('me'))));
    await this.run(null, async () => {
      const now = Object.values(c.shelf().games), L = []; for (const s of await c.rpc('list_backups')) { const g = await c.rpc('get_backup', { p_id: s.id }); if (!g?.state || verNum(g.ver) > verNum(c.ver)) continue; for (const q of Object.values(openShelf(g.state, g.game, s.played_at).games)) { const i = c.info({ stuff: JSON.stringify(q.stuff), tribe: q.tribe }), same = x => x.id === q.id && x.day === i.day; if (L.some(same) || now.some(n => n.id === q.id && c.info({ stuff: JSON.stringify(n.stuff), tribe: n.tribe }).day === i.day)) continue; L.push({ id: q.id, day: i.day, q, s: { info: i, label: s.label, played_at: q.played } }); } }
      p.textContent = L.length ? 'Games that were deleted, started over or replaced. One that you bring back goes into a free slot, so it never overwrites another game.' : 'Nothing here yet. When a game is deleted, started over or replaced, it is kept here.';
      for (const { q, s } of L.slice(0, 12)) { const b = this.btn('', () => { if (b.dataset.done) return; if (!b.dataset.sure) { b.dataset.sure = 1; b.append(this.el('em', 'Tap again to bring this one back')); return; } const k = this.bring(q), e = b.querySelector('em'); e.textContent = k ? `It is back: ${KINDS[k[0]]}, slot ${k[1]}. Open Saved games to play it.` : `All three ${KINDS[kindOf(q.stuff)].toLowerCase()} slots are full. Delete one under Saved games first.`; if (k) b.dataset.done = 1; }); b.append(...this.face(s)); w.append(b); }
    });
  }
  face(s) { const i = s.info || {}; return [this.el('b', `${KINDS[i.kind] || 'Campaign'}, day ${i.day || 1}`), this.el('span', `${i.people || 1} in the tribe${i.pigs ? `, ${i.pigs} pig${i.pigs === 1 ? '' : 's'}` : ''}`), this.el('small', `${s.label ? 'On your ' + s.label + ', ' : ''}${s.played_at ? ago(this.c.now() - s.played_at) : 'earlier'}`)]; }
  /* the questions sync may have. They wait for an answer */
  ask(kind, a) { return new Promise(r => { this.answer = v => { this.must = false; this.d.close(); r(v); }; this.show(kind, a); }); }
  card(s, title, v, main) { const b = this.btn('', () => this.answer(v), 'save' + (main ? ' main2' : '')); b.append(this.el('i', title), ...this.face(s)); return b; }
  movedView(D, a) { this.form(D, this.el('h2', 'Your game went on'), this.el('p', `You played further${a.there.label ? ' on your ' + a.there.label : ' on another device'}.`), this.list(this.card(a.there, 'Continue here', true, true))); }
}
