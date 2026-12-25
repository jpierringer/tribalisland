/* ===== Shapes of the sea: grouper, tuna and shark. One unit long, nose along +z; the tail is a part of its own so it can beat ===== */
function finSheet(G, P, n, c, c1 = c) { const v = P.map((p, i) => G.v(V3(...p), V3(...n), i ? c1 : c, 0, .9)); for (let i = 1; i < v.length - 1; i++) G.i.push(v[0], v[i], v[i + 1]); }
/* rows run from the tail to the nose: height, place along the body, half width, half height */
function fishLoft(G, R, sides, col) {
  const b = G.count; R.forEach(([y, z, w, h], i) => { for (let k = 0; k < sides; k++) { const a = k / sides * 6.2832, x = Math.cos(a), u = Math.sin(a); G.v(V3(x * w, y + u * h, z), V3(x / Math.max(w, .01), u / Math.max(h, .01), 0).normalize(), col(i, u, x), 0, .75 + .25 * u); } });
  for (let i = 0; i < R.length - 1; i++) for (let k = 0; k < sides; k++) { const A = b + i * sides + k, B = b + i * sides + (k + 1) % sides; G.i.push(A, B, A + sides, B, B + sides, A + sides); }
}
const eyes = (G, x, y, z, r) => { for (const e of [-1, 1]) { G.add(new THREE.SphereGeometry(r, 8, 6), new THREE.Matrix4().setPosition(e * x, y, z), RGB(.75, .62, .28), 0, 1); G.add(new THREE.SphereGeometry(r * .62, 8, 6), new THREE.Matrix4().setPosition(e * (x + r * .55), y, z + r * .12), RGB(.006, .006, .006), 0, 1); } };
const SEAFISH = {
  grouper(part, spots = 1) {
    const G = new Geo(), r = mulberry(31), skin = (i, u) => RGB(.34, .25, .14).lerp(RGB(.46, .38, .26), sstep(.1, -.9, u)).lerp(RGB(.10, .07, .045), r() < .34 * spots ? .75 : r() * .25);
    if (part) { for (const e of [0]) G.tube([V3(0, 0, .02), V3(0, 0, -.05)], [.045, .04], 8, () => skin(0, 0)); finSheet(G, [[0, 0, -.02], [0, .10, -.10], [0, .115, -.19], [0, .04, -.215], [0, -.04, -.215], [0, -.115, -.19], [0, -.10, -.10]], [1, 0, 0], RGB(.22, .15, .08), RGB(.13, .09, .05)); return G.build(); }
    fishLoft(G, [[0, -.28, .035, .055], [0, -.18, .065, .10], [.005, -.02, .115, .165], [.005, .12, .135, .185], [0, .24, .128, .172], [-.01, .35, .105, .135], [-.025, .44, .075, .085], [-.03, .49, .035, .035]], 18, skin);
    finSheet(G, [[0, .10, -.20], [0, .15, .20], [0, .235, .15], [0, .235, .06], [0, .215, -.04], [0, .22, -.14], [0, .16, -.23]], [1, 0, 0], RGB(.20, .14, .075), RGB(.12, .08, .045)); finSheet(G, [[0, -.10, -.06], [0, -.19, -.13], [0, -.15, -.22], [0, -.07, -.20]], [1, 0, 0], RGB(.2, .14, .08));
    for (const e of [-1, 1]) { finSheet(G, [[e * .125, -.05, .17], [e * .24, -.09, .10], [e * .245, -.10, .01], [e * .16, -.08, .02]], [0, 1, 0], RGB(.30, .22, .12), RGB(.16, .11, .06)); G.tube([V3(e * .070, -.055, .42), V3(e * .03, -.062, .485), V3(0, -.06, .50)], [.016, .018, .016], 5, () => RGB(.42, .33, .22)); } eyes(G, .092, .062, .355, .017); return G.build();
  },
  tuna(part) {
    const G = new Geo(), back = RGB(.018, .045, .115), side = RGB(.50, .57, .62), gold = RGB(.85, .60, .08), skin = (i, u) => u > .35 ? back : back.clone().lerp(side, sstep(.4, -.1, u));
    if (part) { G.tube([V3(0, 0, .02), V3(0, 0, -.05)], [.014, .012], 6, () => back); for (const s of [-1, 1]) finSheet(G, [[0, 0, -.035], [0, s * .10, -.10], [0, s * .185, -.205], [0, s * .085, -.12], [0, 0, -.075]], [1, 0, 0], back); return G.build(); }
    fishLoft(G, [[0, -.29, .016, .013], [0, -.20, .035, .042], [0, -.08, .082, .100], [0, .07, .112, .138], [0, .20, .108, .132], [0, .33, .080, .096], [0, .43, .044, .052], [0, .50, .008, .010]], 18, skin);
    finSheet(G, [[0, .12, .10], [0, .12, .20], [0, .225, .10], [0, .16, .06]], [1, 0, 0], back); for (const s of [-1, 1]) { finSheet(G, [[0, s * .10, -.02], [0, s * .11, .03], [0, s * .27, -.10], [0, s * .14, -.05]], [1, 0, 0], gold); for (let i = 0; i < 6; i++) { const z = -.10 - i * .028, y = s * (.092 - i * .013); finSheet(G, [[0, y, z], [0, y, z + .018], [0, y + s * .022, z - .012]], [1, 0, 0], gold); } finSheet(G, [[s * .10, .01, .22], [s * .11, .0, .18], [s * .20, -.01, -.02], [s * .13, .0, .08]], [0, 1, 0], back); } eyes(G, .050, .012, .405, .013); return G.build();
  },
  shark(part) {
    const G = new Geo(), top = RGB(.17, .20, .23), low = RGB(.70, .72, .70), skin = (i, u) => u > -.1 ? top : low;
    if (part) { G.tube([V3(0, 0, .03), V3(0, 0, -.05)], [.022, .018], 6, () => top); finSheet(G, [[0, 0, -.02], [0, .09, -.10], [0, .20, -.21], [0, .08, -.13], [0, 0, -.085]], [1, 0, 0], top); finSheet(G, [[0, 0, -.03], [0, -.07, -.08], [0, -.105, -.13], [0, -.03, -.09]], [1, 0, 0], top); return G.build(); }
    fishLoft(G, [[0, -.29, .022, .026], [0, -.18, .042, .052], [0, -.02, .078, .092], [0, .12, .095, .105], [0, .26, .088, .090], [.004, .38, .066, .060], [.010, .46, .038, .032], [.012, .50, .008, .008]], 16, skin);
    finSheet(G, [[0, .085, .02], [0, .09, .16], [0, .235, .02], [0, .20, .0]], [1, 0, 0], top); for (const e of [-1, 1]) finSheet(G, [[e * .085, -.03, .20], [e * .17, -.05, .12], [e * .30, -.08, .0], [e * .18, -.05, .04], [e * .09, -.03, .08]], [0, 1, 0], top); eyes(G, .062, .02, .39, .009); return G.build();
  },
};
