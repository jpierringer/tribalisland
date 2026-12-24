/* ===== Everyone eats: about three meals a day, from the store when they are at camp ===== */
const HUNGER = 6, MEALTIME = 65, HUNGRY = 35; // points of 100 lost each hour, when they sit down to eat, and when it starts to hurt
class Meals {
  constructor(o) { Object.assign(this, o); this.warn = new Map(); }
  get need() { return this.members().length * HUNGER * 24; }
  /* how long the store lasts, in days. Two small fish are kept back as bait once there is a fisherman */
  spare(k) { return Math.max(0, (this.stock[k] || 0) - (k === 'fish' && this.tools.hooks ? 2 : 0)); }
  get days() { return Object.keys(MEAL).reduce((a, k) => a + this.spare(k) * MEAL[k][0], 0) / this.need; }
  /* takes the food there is most of, and does not open a big fish for a small hunger */
  serve(u) {
    const ate = {}; let n = 0; while (u.fed < 90) { const miss = 104 - u.fed, L = Object.keys(MEAL).filter(k => this.spare(k) > 0); if (!L.length) break; const fit = L.filter(k => MEAL[k][0] <= miss), k = (fit.length ? fit : L).sort((a, b) => this.spare(b) * MEAL[b][0] - this.spare(a) * MEAL[a][0])[0]; if (!fit.length && n) break; if (!--this.stock[k]) delete this.stock[k]; ate[k] = (ate[k] || 0) + 1; n++; u.fed = Math.min(100, u.fed + MEAL[k][0]); }
    return n ? ate : null;
  }
  update(dt, slow = 1) {
    if (!this.on()) return; const c = this.camp.home, who = [], sum = {};
    for (const u of this.members()) {
      u.fed ??= 75; u.fed = Math.max(0, u.fed - dt / HOUR * HUNGER * slow); u.noRun = u.fed <= 0; const w = this.warn.get(u) || 0, near = Math.hypot(u.pos.x - c[0], u.pos.z - c[1]) < 14;
      if (u.fed <= MEALTIME && near && !this.busy(u)) { const a = this.serve(u); if (a) { who.push(this.name(u)); for (const k in a) sum[k] = (sum[k] || 0) + a[k]; this.warn.delete(u); continue; } }
      const lv = u.fed <= 0 ? 2 : u.fed <= HUNGRY ? 1 : 0; if (lv > w) { this.warn.set(u, lv); this.say(this.name(u) + (lv > 1 ? ' is starving and can’t run any more' : near ? ' is hungry, and the store is empty' : ' is hungry. There is food at camp.')); } else if (!lv && w) this.warn.delete(u);
    }
    if (who.length) { this.say((who.length > 1 ? who.slice(0, -1).join(', ') + ' and ' + who.at(-1) + ' eat ' : who[0] + ' eats ') + Object.keys(sum).map(k => KIND[k].name.toLowerCase()).join(', ').replace(/, ([^,]*)$/, ' and $1')); this.ate(); }
  }
}
