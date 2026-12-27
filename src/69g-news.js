/* ===== Messages. One place, under the goal, never over the action. One at a time: the next waits until this one can have been read, and all of them can be read again later ===== */
class News {
  /* held(): something lies over the messages, so they wait */
  constructor({ store, held, when, words }) {
    Object.assign(this, { store, held, when, words }); this.q = []; this.now = null; this.act = -1e9; try { this.log = JSON.parse(store.get('news')) || []; } catch { this.log = []; } this.unread = 0;
    for (const e of ['pointerdown', 'pointerup', 'click', 'keydown']) addEventListener(e, () => { this.act = performance.now(); }, true);
    $('btnLog').addEventListener('click', e => { this.open($('newslog').hidden); e.currentTarget.blur(); }); for (const id of ['toast', 'banner']) $(id).addEventListener('click', () => this.next());
    addEventListener('pointerdown', e => { if (!$('newslog').hidden && !$('newslog').contains(e.target) && !$('btnLog').contains(e.target)) { this.open(false); if (e.target.id === 'c' || e.target.tagName === 'CANVAS') { e.stopPropagation(); e.preventDefault(); } } }, true); setInterval(() => this.tick(), 120);
  }
  /* an answer to what the player just did comes at once and is not kept. News is kept and waits for its turn; alarms (they end with !) go first */
  say(b) { b = this.words(b); const answer = performance.now() - this.act < 60; this.put({ b, answer, first: answer || /!$/.test(b) }); }
  banner(a, b) { this.put({ a: this.words(a), b: this.words(b) }); }
  /* this changes everything: warnings from before no longer matter */
  top(a, b) { this.q = this.q.filter(o => o.a); if (this.now && !this.now.a) this.now = null; this.put({ a: this.words(a), b: this.words(b), first: true }); }
  put(m) {
    const same = o => o && o.a === m.a && o.b === m.b; if (same(this.now)) { this.now.t = performance.now(); return; } if (this.q.some(same)) return;
    if (!m.answer) { this.log.unshift([this.when(), m.a || '', m.b]); this.log.length = Math.min(this.log.length, 40); this.store.set('news', JSON.stringify(this.log)); if ($('newslog').hidden) this.unread++; else this.fill(); this.mark(); }
    if (m.first) { const o = this.now; if (o && !o.answer && this.left > 700) this.q.unshift(o); this.show(m); return; } this.q.push(m); /* a long queue would only bring old news */ if (this.q.length > 4) this.q.splice(this.q.findIndex(o => !o.a), 1); if (!this.now && !this.held()) this.next();
  }
  get left() { const m = this.now; return m ? m.ms - (performance.now() - m.t) : 0; }
  show(m) { this.now = m; if (m) { m.t = performance.now(); m.ms = m.answer ? 1500 + m.b.length * 30 : clamp(2000 + ((m.a || '').length + m.b.length) * 55, 3200, 8500); const e = $(m.a ? 'banner' : 'toast'); if (m.a) { const h = document.createElement('h2'), p = document.createElement('p'); h.textContent = m.a; p.textContent = m.b; e.replaceChildren(h, p); } else e.textContent = m.b; this.place(); } $('toast').classList.toggle('on', !!m && !m.a); $('banner').classList.toggle('on', !!m && !!m.a); }
  next() { this.show(this.held() ? null : this.q.shift() || null); }
  tick() { if (this.now) { if (this.now.answer) { if (this.left < 0) this.next(); } else if (this.held()) { this.q.unshift(this.now); this.show(null); } else if (this.left < 0) this.next(); this.place(); } else if (this.q.length && !this.held()) this.next(); }
  /* just below whatever is at the top left: the goal, or how to fish */
  place() { const b = !$('bench').hidden, L = ['goal', 'fishing', 'where'].map(i => $(i)).filter(e => !e.hidden && e.offsetHeight).map(e => e.getBoundingClientRect()).filter(r => r.top < innerHeight * .4 && r.left < innerWidth * .4), y = Math.round(Math.max(0, ...L.map(r => r.bottom)) + 12), x = Math.round(Math.min(...L.map(r => r.left), 22)); for (const id of ['toast', 'banner']) { const s = $(id).style; s.top = b ? 'auto' : y + 'px'; s.bottom = b ? 'calc(20px + env(safe-area-inset-bottom))' : 'auto'; s.left = x + 'px'; } }
  mark() { $('btnLog').dataset.n = this.unread > 9 ? '9+' : this.unread || ''; $('btnLog').hidden = !this.log.length; $('btnLog').setAttribute('aria-label', this.unread ? `Messages, ${this.unread} new` : 'Messages'); }
  open(v) { $('newslog').hidden = !v; $('btnLog').setAttribute('aria-expanded', v); if (v) { this.fill(this.unread); this.unread = 0; this.q = []; this.show(null); this.mark(); } }
  fill(n = 0) { $('newsall').replaceChildren(...this.log.map(([t, a, b], i) => { const l = document.createElement('li'), s = document.createElement('small'), h = document.createElement('b'), p = document.createElement('span'); s.textContent = t; h.textContent = a; p.textContent = b; l.append(s); if (a) l.append(h); l.append(p); if (i < n) l.className = 'new'; return l; })); }
  reset() { this.log = []; this.q = []; this.unread = 0; this.show(null); this.mark(); this.open(false); this.store.set('news', null); }
}
