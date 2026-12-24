/* ===== Speed check: times each part of the picture on this very device, so that slowness is measured and not guessed ===== */
async function speedCheck(C) {
  const { renderer, pipe, scene, camera, view, resize, step, live, rest, renew } = C, gl = renderer.getContext(), px = new Uint8Array(4), wait = ms => new Promise(r => setTimeout(r, ms)), rows = [];
  const pace = async () => { once(); await wait(400); return new Promise(r => { let n = -3, t0 = 0; const f = t => { if (++n === 0) t0 = t; if (n < 20 && (n < 1 || t - t0 < 4000) || t - t0 < 900) requestAnimationFrame(f); else r(Math.round(n * 1000 / (t - t0))); }; requestAnimationFrame(f); }); };
  const once = () => { const t = performance.now(); pipe.render(scene, camera, 1); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return performance.now() - t; }; // reading one dot back waits until the picture is really finished
  const time = async () => { await wait(30); once(); once(); let s = 0, n = 0; const t0 = performance.now(); while (n < 4 || (performance.now() - t0 < 380 && n < 60)) { s += once(); n++; } renderer.setRenderTarget(null); return s / n; };
  const named = n => scene.children.filter(o => o.visible && o.name === n), plants = () => scene.children.filter(o => o.visible && o.isInstancedMesh), people = () => scene.children.filter(o => o.visible && o.name === 'hero');
  const hide = L => () => { const l = L(); l.forEach(o => o.visible = false); return () => l.forEach(o => o.visible = true); };
  const half = pipe.half; pipe.half = false; const res = { live: [] };
  try {
    // first the game as it runs at this moment, before anything pauses it
    const L = async (n, k) => { step(k, n); res.live.push([n, await live(1100)]); }; await L('As it is now', .01); { const H = document.getElementById('hud'); H.style.display = 'none'; try { await L('Without buttons and map', .04); } finally { H.style.display = ''; } } pipe.still = true; try { await L('Without moving shadows', .07); } finally { pipe.still = false; } rest(); await L('After a short rest', .1); renew(); rest(); await L('After a new picture', .13); live(0);

    step(.15, 'Resting'); res.pace0 = await pace(); step(.18, 'Camp'); view(0); res.camp0 = await time(); step(.22, 'Waterfall'); view(1); res.fall = await time();
    const parts = [['Waterfall and mist', hide(() => named('waterfall'))], ['Pond and creek', hide(() => named('creek'))], ['Grass', hide(() => named('grass'))], ['Trees and plants', hide(plants)], ['Ground and cliffs', hide(() => named('ground'))], ['People', hide(people)], ['Shadows', () => { pipe.still = true; return () => { pipe.still = false; }; }], ['Glow', () => { const b = pipe.bloom; pipe.bloom = false; return () => { pipe.bloom = b; }; }], ['Smooth edges', () => { const s = pipe.samples, w = pipe.w, h = pipe.h; pipe.samples = 0; pipe.size(w, h); return () => { pipe.samples = s; pipe.size(w, h); }; }]];
    for (let i = 0; i < parts.length; i++) { const [n, f] = parts[i]; step(.26 + i * .058, n); const back = f(); let v; try { v = await time(); } finally { back(); } rows.push([n, Math.max(0, res.fall - v)]); }
    step(.86, 'Waterfall again'); res.fall1 = await time(); step(.9, 'Camp again'); view(0); res.camp1 = await time(); step(.95, 'Resting'); res.pace1 = await pace();
  } finally { pipe.half = half; pipe.still = false; view(-1); resize(); }
  return Object.assign(res, { rows: rows.sort((a, b) => b[1] - a[1]), dots: `${pipe.w} × ${pipe.h}` });
}
