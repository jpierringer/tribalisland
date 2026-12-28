/* ===== Everyone eats: about one good meal a day, from the store when they are at camp ===== */
const HUNGER = 1.2, THIRST = 2, MEALTIME = 65, HUNGRY = 35, SIPS = 4, PACK = 8; // points of 100 lost each hour, when they sit down to eat, and when it starts to hurt
class Meals {
  constructor(o) { Object.assign(this, o); this.warn = new Map(); this.dry = new Map(); }
  get need() { return ((this.eaters?.() ?? this.members().length) + (this.kids?.() || 0)) * HUNGER * 24; }
  /* how long the store lasts, in days. Two small fish are kept back as bait once there is a fisherman, and a catfish once there is a raft */
  spare(k) { return Math.max(0, (this.stock[k] || 0) - (k === 'fish' && this.tools.hooks ? 2 : k === 'bigfish' && this.tools.hooks && this.tools.sailed ? 1 : 0)); }
  get days() { return Object.keys(MEAL).reduce((a, k) => a + this.spare(k) * MEAL[k][0], 0) / this.need; }
  /* takes the food there is most of, and does not open a big fish for a small hunger */
  serve(u, from = this.stock, spare = k => this.spare(k)) {
    const ate = {}; let n = 0; while (u.fed < 90) { const miss = 104 - u.fed, L = Object.keys(MEAL).filter(k => spare(k) > 0); if (!L.length) break; const fit = L.filter(k => MEAL[k][0] <= miss), k = (fit.length ? fit : L).sort((a, b) => spare(b) * MEAL[b][0] - spare(a) * MEAL[a][0])[0]; if (!fit.length && n) break; if (!--from[k]) delete from[k]; ate[k] = (ate[k] || 0) + 1; n++; u.fed = Math.min(100, u.fed + MEAL[k][0]); if (k === 'coco') u.wet = Math.min(100, (u.wet ?? 100) + 35); }
    return n ? ate : null;
  }
  /* on the way: first the packed food, then what Peng picked and knows to be good. The others don't trust wild plants enough to eat them unasked */
  trail(u) { const q = this.gather(u), B = this.boat?.(u); return (B ? this.serve(u, B, k => B[k] || 0) : null) || this.serve(u, q.pack, k => q.pack[k] || 0) || (q.expert ? this.serve(u, q.bag, k => (q.bag[k] || 0) - (q.foul[k] || 0)) : null); }
  fresh(p) { return this.jars?.(p) || this.springs?.near(p) || Math.hypot(p.x - POND.x, p.z - POND.z) < POND.r + 3.5 || nearestOn(CREEK, p.x, p.z).d < 5; }
  /* thirst: water is free at camp, the creek and the pond. A canteen carries four drinks */
  drink(u, i, near, dt, slow) {
    u.wet = Math.max(0, (u.wet ?? 100) - dt / HOUR * THIRST * slow); const has = i < (this.tools.canteen || 0), w = this.dry.get(u) || 0; if (!has) u.sip = 0;
    if ((near || this.fresh(u.pos)) && (u.wet < 92 || has && u.sip < SIPS)) { u.wet = 100; if (has) u.sip = SIPS; this.dry.delete(u); return; }
    if (u.wet <= 45 && u.sip > 0) { u.sip--; u.wet = Math.min(100, u.wet + 50); this.say(`${this.name(u)} drinks from the canteen. ${u.sip ? u.sip + (u.sip > 1 ? ' drinks' : ' drink') + ' left.' : 'It is empty now.'}`); return; }
    const lv = u.wet <= 0 ? 2 : u.wet <= 25 ? 1 : 0; if (lv > w) { this.dry.set(u, lv); this.say(this.name(u) + (lv > 1 ? ' can’t run any more without water' : ' is thirsty. ' + (this.water?.(u) || 'Find the creek or the pond.'))); } else if (!lv && w) this.dry.delete(u);
  }
  update(dt, slow = 1) {
    if (!this.on()) return; const who = [], sum = {};
    this.members().forEach((u, i) => {
      const w = this.warn.get(u) || 0, near = this.camp.within(u.pos, 14); u.fed ??= 75; u.fed = Math.max(0, u.fed - dt / HOUR * HUNGER * slow * (slow < 1 && near && this.tools.rug ? .4 : 1)); this.drink(u, i, near, dt, slow); u.noRun = u.fed <= 0 || u.wet <= 0 || this.tools.carry === 'basket' && this.gather(u).expert;
      if (u.fed <= (near ? MEALTIME : 55) && !this.busy(u)) { const a = near && this.serve(u) || this.trail(u); if (a) { who.push(this.name(u)); for (const k in a) sum[k] = (sum[k] || 0) + a[k]; this.warn.delete(u); return; } }
      const lv = u.fed <= 0 ? 2 : u.fed <= HUNGRY ? 1 : 0; if (lv > w) { this.warn.set(u, lv); this.say(this.name(u) + (lv > 1 ? ' is starving and can’t run any more' : near ? ' is hungry, and the store is empty' : ' is hungry, with nothing packed to eat')); } else if (!lv && w) this.warn.delete(u);
    });
    if (who.length) { this.say((who.length > 1 ? who.slice(0, -1).join(', ') + ' and ' + who.at(-1) + ' eat ' : who[0] + ' eats ') + Object.keys(sum).map(k => KIND[k].name.toLowerCase()).join(', ').replace(/, ([^,]*)$/, ' and $1')); this.ate(); }
  }
}
