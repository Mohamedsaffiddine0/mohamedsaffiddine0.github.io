/* Rear suspension of the TR150: the same equations and hard points as the project's kin2.py.
   Millimeters, origin at the bottom bracket, x forward, y up, suspension fully extended. */
window.Kin = (() => {
  const P = { MP: [-8, 82], H: [-416, 18], R0: [-36.7, 335.7], S: [-159, 372.5], E: [12, 386], D: [72.5, 164], AX: [-438.6, 35], FAX: [817.3, 35], HT: [480, 640] };
  const RW = 372, CG = 1100;                              // wheel radius; assumed height of the center of gravity
  const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const rot = (p, c, a) => [c[0] + (p[0] - c[0]) * Math.cos(a) - (p[1] - c[1]) * Math.sin(a), c[1] + (p[0] - c[0]) * Math.sin(a) + (p[1] - c[1]) * Math.cos(a)];
  const deg = r => r * 180 / Math.PI;
  function circles(a, ra, b, rb, near) {                  // intersection of two circles, the one closer to `near`
    const L = d(a, b), x = (ra * ra - rb * rb + L * L) / (2 * L), h = Math.sqrt(Math.max(0, ra * ra - x * x));
    const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
    const c = [1, -1].map(s => [a[0] + x * ux - s * h * uy, a[1] + x * uy + s * h * ux]);
    return d(c[0], near) < d(c[1], near) ? c[0] : c[1];
  }
  function solve(ra, near) {                              // rocker rotation -> all pivots
    const s = rot(P.S, P.R0, ra), e = rot(P.E, P.R0, ra), h = circles(P.MP, d(P.MP, P.H), s, d(P.H, P.S), near);
    const da = Math.atan2(s[1] - h[1], s[0] - h[0]) - Math.atan2(P.S[1] - P.H[1], P.S[0] - P.H[0]);
    const a = rot(P.AX, P.H, da);
    return { s, e, h, ax: [a[0] + h[0] - P.H[0], a[1] + h[1] - P.H[1]], da, ra };
  }
  function meet(p, q, r, s) {
    const a1 = q[1] - p[1], b1 = p[0] - q[0], c1 = a1 * p[0] + b1 * p[1], a2 = s[1] - r[1], b2 = r[0] - s[0], c2 = a2 * r[0] + b2 * r[1], D = a1 * b2 - a2 * b1;
    return [(b2 * c1 - b1 * c2) / D, (a1 * c2 - a2 * c1) / D];
  }
  const L0 = d(P.E, P.D), pitch = T => 12.7 / (2 * Math.sin(Math.PI / T)), rc = pitch(32);
  function tangent(ra, b, rb) {                           // upper chain line between chainring and cog
    const L = d([0, 0], b), th = Math.atan2(-b[1], -b[0]), be = Math.acos((rb - ra) / L);
    const n = Math.sin(th + be) > Math.sin(th - be) ? th + be : th - be;
    return { p: [ra * Math.cos(n), ra * Math.sin(n)], q: [b[0] + rb * Math.cos(n), b[1] + rb * Math.sin(n)], len: Math.sqrt(L * L - (rb - ra) ** 2) };
  }
  const chain0 = tangent(rc, P.AX, pitch(51)).len;
  const rows = [];
  for (let k = 0, near = P.H; k < 4000; k++) {
    const r = solve(-k * 0.0005, near); near = r.h; r.stroke = L0 - d(r.e, P.D);
    if (r.stroke > 60.001) break;
    r.travel = r.ax[1] - P.AX[1]; r.dx = r.ax[0] - P.AX[0]; rows.push(r);
  }
  function at(stroke) {                                   // everything known at one shock stroke
    let lo = 0, hi = rows.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; rows[m].stroke < stroke ? lo = m : hi = m; }
    const r = Math.abs(rows[lo].stroke - stroke) < Math.abs(rows[hi].stroke - stroke) ? rows[lo] : rows[hi];
    const ic = meet(P.MP, r.h, P.R0, r.s), ground = r.ax[1] - RW, con = [r.ax[0], ground], wb = P.FAX[0] - r.ax[0];
    const pct = p => 100 * ((p[1] - con[1]) / (p[0] - con[0]) * wb) / CG;
    const as = T => { const t = tangent(rc, r.ax, pitch(T)); return pct(meet(t.p, t.q, ic, r.ax)); };
    return { ...r, ic, as51: as(51), as24: as(24), ar: pct(ic), grow: tangent(rc, r.ax, pitch(51)).len - chain0, rocker: deg(r.ra), shock: L0 - r.stroke };
  }
  /* Forces in the linkage for a vertical wheel load F (N). Same statics as the project's pivot_forces.py:
     the seatstay carries the wheel, chainstay and shock are two-force members, the rocker turns on the seat tube. */
  const unit = (p, q) => { const l = d(p, q); return [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; }, cr = (r, f) => r[0] * f[1] - r[1] * f[0], sub = (p, q) => [p[0] - q[0], p[1] - q[1]];
  function forces(r, F) {
    const f = [0, F], c = unit(P.MP, r.h), q = -cr(sub(r.ax, r.s), f) / cr(sub(r.h, r.s), c);
    const seat = [f[0] + q * c[0], f[1] + q * c[1]];                         // seatstay on rocker
    const n = unit(P.D, r.e), k = -cr(sub(r.s, P.R0), seat) / cr(sub(r.e, P.R0), n);
    const shock = [k * n[0], k * n[1]];                                      // shock on rocker
    return { chainstay: q, seat, shock, frame: [-seat[0] - shock[0], -seat[1] - shock[1]] };   // frame on rocker
  }
  return { P, RW, at, L0, forces };
})();
