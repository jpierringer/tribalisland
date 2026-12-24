/* ===== Keeping step with the graphics chip =====
   A phone keeps a copy of everything that is sent again while the chip still works on the old one. If the chip falls behind, the copies pile up and hold it back, and it stays slow until the app is put away.
   So: never let more than two pictures wait, and if it gets stuck all the same, let it empty itself */
class Steady {
  constructor(gl) { this.gl = gl; this.f = []; this.held = 0; this.until = 0; this.next = 0; this.gap = 20000; this.try = null; this.log = { rest: [0, 0], renew: [0, 0] }; this.off = false; }
  ready(now) {
    if (now < this.until) return false; const g = this.gl; while (this.f.length && g.getSyncParameter(this.f[0].s, g.SYNC_STATUS) === g.SIGNALED) g.deleteSync(this.f.shift().s);
    if (this.f.length < 2) return true; if (now - this.f[0].t > 250) { this.f.splice(0).forEach(q => g.deleteSync(q.s)); return true; } this.held++; return false;
  }
  mark(now) { const s = this.gl.fenceSync(this.gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (s) this.f.push({ s, t: now }); }
  rest(now, ms = 300) { this.until = now + ms; }
  /* called with the time per frame over the last hundred. True while a cure is being tried, so that nothing else reacts to the numbers */
  watch(m, now, renew) {
    if (this.off) return false; const go = kind => { this.try = { kind, m }; this.log[kind][0]++; if (kind === 'renew') renew(); this.rest(now); return true; };
    if (this.try) { const { kind, m: was } = this.try; this.try = null; if (m < was * .75) { this.log[kind][1]++; this.gap = 20000; this.next = now + this.gap; return true; } if (kind === 'rest') return go('renew'); this.gap = Math.min(6e5, this.gap * 2); this.next = now + this.gap; return false; }
    if (m > 22 && now > this.next) return go('rest'); return false;
  }
  report() { const { rest: a, renew: b } = this.log; return a[0] ? `rest ${a[1]} of ${a[0]}` + (b[0] ? `, new picture ${b[1]} of ${b[0]}` : '') : 'never'; }
}
