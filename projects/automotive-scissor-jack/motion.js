/*
 * Interactive linkage graphic for CJF-001.
 *
 * Geometry is closed-form, using pivot positions read from the supplied STEP assembly (mm):
 *   arm pivot spacing 235, plate pivot spacing 50, pivots 25 outside each plate datum,
 *   lateral plate offset 15.016 (held constant, as in the guided-motion study).
 * It reproduces the three study positions: 243.327 -> 316.965, 213.327 -> 339.047, 273.327 -> 290.839.
 * The slider is limited to the range covered by those positions (+/-10 turns).
 */
const ARM = 235, PIN = 50, OFF = 25, DX = 15.016, LEAD = 3, REF = 243.327;

/** Positions for a given vertical pivot separation h. Origin: lower plate datum, y up. */
function pose(h) {
  const L = Math.hypot(DX, h), k = Math.sqrt(ARM * ARM - (L * L) / 4), p = [h / L, -DX / L];
  const mid = [DX / 2, -OFF + h / 2];
  const holder = [-PIN / 2 + mid[0] + k * p[0], mid[1] + k * p[1]], nut = [PIN / 2 + mid[0] - k * p[0], mid[1] - k * p[1]];
  return { h, holder, nut, carrier: Math.hypot(holder[0] - nut[0], holder[1] - nut[1]), datum: h - 2 * OFF };
}
/** Solve the linkage for n closing turns (positive raises the upper plate). */
export function solve(turns) {
  const want = REF - LEAD * turns; let a = 250, b = 460; // carrier separation falls as h rises
  for (let i = 0; i < 60; i++) { const m = (a + b) / 2; if (pose(m).carrier > want) a = m; else b = m; }
  return { turns, ...pose((a + b) / 2) };
}

const NS = "http://www.w3.org/2000/svg";
const el = (n, a, p) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); p?.append(e); return e; };

export function initMotion(root) {
  const svg = root.querySelector("[data-linkage]"), chart = root.querySelector("[data-chart]"), range = root.querySelector("input[type=range]");
  const out = (k) => root.querySelector(`[data-out="${k}"]`);
  svg.setAttribute("viewBox", "-425 -392 800 470"); // y is flipped: screen y = -model y
  const g = el("g", {}, svg), Y = (y) => -y;
  const datum0 = el("line", { class: "m-datum", x1: -110, x2: 345, y1: 0, y2: 0 }, g), datum1 = el("line", { class: "m-datum" }, g);
  const screw = el("line", { class: "m-screw" }, g), thread = el("line", { class: "m-thread" }, g);
  const arms = [0, 1, 2, 3].map((i) => el("line", { class: i < 2 ? "m-arm" : "m-arm m-arm-upper" }, g));
  const plate = "M-68 0 H68 L38 33 Q35 37 30 37 H-30 Q-35 37 -38 33 Z";
  const lower = el("path", { class: "m-plate", d: plate }, g), upper = el("path", { class: "m-plate" , d: plate }, g);
  const pins = Array.from({ length: 6 }, () => el("circle", { class: "m-pin", r: 4.5 }, g));
  const dim = (id) => ({ a: el("line", { class: "m-dim", "marker-start": "url(#arr)", "marker-end": "url(#arr)" }, g), e1: el("line", { class: "m-ext" }, g), e2: el("line", { class: "m-ext" }, g), t: el("text", { class: "m-text", "text-anchor": "middle" }, g) });
  const defs = el("defs", {}, svg), mk = el("marker", { id: "arr", viewBox: "0 0 10 6", refX: 10, refY: 3, markerWidth: 9, markerHeight: 6, orient: "auto-start-reverse", markerUnits: "userSpaceOnUse" }, defs);
  el("path", { d: "M0 0 L10 3 L0 6 Z", class: "m-arrow" }, mk);
  const dV = dim(), dH = dim();
  const line = (e, a, b) => { e.setAttribute("x1", a[0]); e.setAttribute("y1", Y(a[1])); e.setAttribute("x2", b[0]); e.setAttribute("y2", Y(b[1])); };

  // chart
  const W = 360, H = 210, m = { l: 44, r: 12, t: 14, b: 38 }, lo = 280, hi = 350;
  chart.setAttribute("viewBox", `0 0 ${W} ${H}`);
  const cx = (t) => m.l + ((t + 10) / 20) * (W - m.l - m.r), cy = (v) => H - m.b - ((v - lo) / (hi - lo)) * (H - m.t - m.b);
  for (const v of [280, 300, 320, 340]) { el("line", { class: "c-grid", x1: m.l, x2: W - m.r, y1: cy(v), y2: cy(v) }, chart); el("text", { class: "c-tick", x: m.l - 8, y: cy(v) + 3.5, "text-anchor": "end" }, chart).textContent = v; }
  for (const t of [-10, -5, 0, 5, 10]) el("text", { class: "c-tick", x: cx(t), y: H - m.b + 16, "text-anchor": "middle" }, chart).textContent = t > 0 ? `+${t}` : String(t).replace("-", "−");
  el("text", { class: "c-label", x: (m.l + W - m.r) / 2, y: H - 4, "text-anchor": "middle" }, chart).textContent = "Closing turns from reference";
  let d = ""; for (let t = -10; t <= 10; t += 0.5) d += `${d ? "L" : "M"}${cx(t).toFixed(2)} ${cy(solve(t).datum).toFixed(2)}`;
  el("path", { class: "c-line", d }, chart);
  for (const t of [-10, 0, 10]) el("circle", { class: "c-study", cx: cx(t), cy: cy(solve(t).datum), r: 4 }, chart);
  const cur = el("circle", { class: "c-cur", r: 6 }, chart);

  const fmt = (v, n = 3) => v.toFixed(n);
  function update() {
    const s = solve(+range.value), top = s.datum, LL = [-PIN / 2, -OFF], LR = [PIN / 2, -OFF], UL = [DX - PIN / 2, top + OFF], UR = [DX + PIN / 2, top + OFF];
    line(arms[0], LL, s.holder); line(arms[1], LR, s.nut); line(arms[2], UL, s.holder); line(arms[3], UR, s.nut);
    const u = [(s.holder[0] - s.nut[0]) / s.carrier, (s.holder[1] - s.nut[1]) / s.carrier], at = (q) => [s.holder[0] + u[0] * q, s.holder[1] + u[1] * q];
    line(screw, at(40), at(-541)); line(thread, at(-32), at(-541));
    upper.setAttribute("transform", `translate(${DX} ${Y(top)}) scale(1 -1)`);
    [LL, LR, UL, UR, s.holder, s.nut].forEach((p, i) => { pins[i].setAttribute("cx", p[0]); pins[i].setAttribute("cy", Y(p[1])); });
    line(datum1, [-95, top], [345, top]);
    line(dV.a, [320, 0], [320, top]); dV.t.setAttribute("transform", `translate(312 ${Y(top / 2)}) rotate(-90)`); dV.t.textContent = fmt(top);
    const yb = -50; line(dH.a, [s.nut[0], yb], [s.holder[0], yb]); line(dH.e1, [s.nut[0], s.nut[1] - 20], [s.nut[0], yb - 6]); line(dH.e2, [s.holder[0], s.holder[1] - 20], [s.holder[0], yb - 6]);
    dH.t.setAttribute("x", (s.nut[0] + s.holder[0]) / 2); dH.t.setAttribute("y", Y(yb) + 18); dH.t.textContent = fmt(s.carrier);
    cur.setAttribute("cx", cx(s.turns)); cur.setAttribute("cy", cy(top));
    const sign = (v, n) => (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(n);
    out("turns").textContent = sign(s.turns, 1); out("travel").textContent = `${sign(-s.turns * LEAD, 3)} mm`;
    out("carrier").textContent = `${fmt(s.carrier)} mm`; out("datum").textContent = `${fmt(top)} mm`;
    range.setAttribute("aria-valuetext", `${s.turns} closing turns, carrier separation ${fmt(s.carrier)} millimetres, plate separation ${fmt(top)} millimetres`);
    root.querySelectorAll("[data-turns]").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.turns === s.turns)));
  }
  range.addEventListener("input", update);
  root.querySelectorAll("[data-turns]").forEach((b) => b.addEventListener("click", () => { range.value = b.dataset.turns; update(); }));
  update();
}
