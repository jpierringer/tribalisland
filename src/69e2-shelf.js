/* ===== Saved games: three campaigns and three survival tribes, side by side. The one that is played lies in the store under
   camp, hunt, tribe and stuff, as it always has; the others wait under "slots". Each has its own id, so that two devices never mix them up ===== */
const KINDS = { c: 'Campaign', s: 'Survival' }, SHELF = 3, kindOf = stuff => stuff?.tools?.mode === 'survival' ? 's' : 'c', slotsOf = k => Array.from({ length: SHELF }, (_, i) => k + (i + 1));
const newId = () => (self.crypto?.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2)).slice(0, 36), readJson = s => { if (s && typeof s === 'object') return s; try { const v = JSON.parse(s); return v && typeof v === 'object' ? v : {}; } catch { return {}; } };
/* the stored texts as one shelf: { at, id, games: { c1: { id, played, camp, hunt, tribe, stuff } }, gone: { id: when }, glory }.
   Saves from before there were slots held at most one other game, of the other kind */
function openShelf(state, game, played) {
  const { glory, other, ...stuff } = readJson(state.stuff), S = readJson(state.slots), kind = kindOf(stuff), L = { games: {}, gone: { ...S.gone }, glory }; L.at = /^[cs][1-3]$/.test(S.at) && S.at[0] === kind ? S.at : kind + '1'; L.id = S.at === L.at && S.id || `${game || 'old'}-${kind}`;
  for (const [k, g] of Object.entries(readJson(S.g))) if (/^[cs][1-3]$/.test(k) && k !== L.at && g?.camp && g.id) L.games[k] = g;
  if (other?.camp) { const k = kindOf(other.stuff), at = slotsOf(k).find(q => q !== L.at && !L.games[q]); if (at) L.games[at] = { ...other, id: `${game || 'old'}-${k}`, played: Math.max(0, (played || 1) - 1) }; }
  if (state.camp) L.games[L.at] = { id: L.id, played: played || 0, camp: state.camp, hunt: state.hunt ?? null, tribe: state.tribe ?? null, stuff }; return L;
}
function closeShelf(L) {
  const a = L.games[L.at], g = {}, s = {}; for (const k in L.games) if (k !== L.at) g[k] = L.games[k]; if (a) for (const k of ['camp', 'hunt', 'tribe']) if (a[k] != null) s[k] = a[k]; if (a || L.glory) s.stuff = JSON.stringify({ ...a?.stuff, glory: L.glory });
  const gone = Object.fromEntries(Object.entries(L.gone).sort((x, y) => y[1] - x[1]).slice(0, 20)); s.slots = JSON.stringify({ at: L.at, id: a ? a.id : L.id, g, gone }); return s;
}
/* two devices, each with its own shelf. Of one game the version played last stays. Two games that want the same place both stay: the older one moves to a free one.
   want is the id of the game to go on with. lost are games there was no room for */
function joinShelves(A, B, want) {
  const L = { games: {}, gone: { ...A.gone }, glory: A.glory || B.glory }, best = {}, lost = []; for (const k in B.gone) L.gone[k] = Math.max(L.gone[k] || 0, B.gone[k]);
  if (A.glory && B.glory) L.glory = { ...B.glory, ...A.glory, got: { ...B.glory.got, ...A.glory.got }, best: Math.max(A.glory.best || 0, B.glory.best || 0), runs: Math.max(A.glory.runs || 0, B.glory.runs || 0) };
  for (const S of [A, B]) for (const [k, g] of Object.entries(S.games)) if (!((L.gone[g.id] || 0) >= g.played) && !(best[g.id]?.[1].played >= g.played)) best[g.id] = [k, g];
  for (const [k, g] of Object.values(best).sort((x, y) => (y[1].id === want) - (x[1].id === want) || y[1].played - x[1].played)) { const at = L.games[k] ? slotsOf(k[0]).find(q => !L.games[q]) : k; if (at) L.games[at] = g; else lost.push(g); }
  const by = f => Object.keys(L.games).find(k => f(L.games[k])); L.at = by(g => g.id === want); if (!L.at && A.id === want && !L.games[A.at] && !A.games[A.at]) L.at = A.at; L.at ??= Object.keys(L.games).sort((x, y) => L.games[y].played - L.games[x].played)[0] || 'c1'; L.id = L.games[L.at]?.id || want || newId(); return { L, lost };
}
class Shelf {
  constructor(o) { Object.assign(this, o); }
  read() { this.cloud.flush?.(); return this.cloud.shelf(); }
  free(kind, L = this.read()) { return slotsOf(kind).find(k => !L.games[k] && (k !== L.at || !L.games[k])); }
  stamp() { store.set('played', String(Math.round(this.cloud.now()))); }
  /* changes among the games that wait */
  put(L) { store.set('slots', closeShelf(L).slots); this.stamp(); this.cloud.pushT = 0; this.cloud.push(); }
  copy(k) { const L = this.read(), a = L.games[L.at]; if (!a || L.games[k] || k[0] !== L.at[0]) return; L.games[k] = { ...structuredClone(a), id: newId(), played: Math.round(this.cloud.now()) }; this.put(L); }
  drop(k) { const L = this.read(), g = L.games[k]; if (!g || k === L.at) return; L.gone[g.id] = Math.round(this.cloud.now()); delete L.games[k]; store.set('stash', '1'); this.put(L); }
  /* an earlier save comes back into a free place, and never over another game */
  add(g) { const L = this.read(), k = this.free(kindOf(g.stuff), L); if (!k) return null; L.games[k] = { ...g, id: newId(), played: Math.round(this.cloud.now()) }; this.put(L); return k; }
  /* the page starts again with this shelf */
  start(L) { this.before?.(); const a = L.games[L.at]; if (a) a.played = Math.round(this.cloud.now()); else L.id = newId(); this.cloud.lay(closeShelf(L)); this.stamp(); store.frozen = true; this.cloud.hold = true; location.reload(); }
  play(k) { const L = this.read(); if (k === L.at || !L.games[k]) return; L.at = k; this.start(L); }
  begin(k, world) { const L = this.read(); if (L.games[k]) return; L.at = k; if (world) L.games[k] = { ...world, id: newId() }; this.start(L); }
  /* the same place, from the beginning */
  again(world) { const L = this.read(), a = L.games[L.at]; if (a) L.gone[a.id] = Math.round(this.cloud.now()); store.set('stash', '1'); L.games[L.at] = { ...world, id: newId() }; this.start(L); }
  /* a tribe that died out leaves its place. On to the campaign played last */
  back(ended) { const L = this.read(); if (ended && L.games[L.at]) { L.gone[L.games[L.at].id] = Math.round(this.cloud.now()); delete L.games[L.at]; } const c = slotsOf('c').filter(k => L.games[k]).sort((x, y) => L.games[y].played - L.games[x].played)[0]; L.at = c || 'c1'; this.start(L); }
  /* the camp was cleared while the game goes on running */
  cleared(id, glory) { const L = this.cloud.shelf(); L.gone[id] = Math.round(this.cloud.now()); delete L.games[L.at]; L.id = newId(); L.glory = glory; store.set('stash', '1'); this.cloud.lay(closeShelf(L)); this.stamp(); }
}
