/* The story: opening, two failures that flip from the first to the current design, then results, faults and open points. */
(async () => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], K = window.Kin, P = K.P;
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t);
  const svg = (n, a = {}, text) => { const e = document.createElementNS('http://www.w3.org/2000/svg', n); for (const k in a) e.setAttribute(k, a[k]); if (text != null) e.textContent = text; return e; };
  const html = (n, c, text) => { const e = document.createElement(n); if (c) e.className = c; if (text != null) e.textContent = String(text).replace(/(\d) (?=(mm|MPa|kN|gears|degrees)\b)/g, '$1\u00a0'); return e; };
  const kN = f => (Math.hypot(...f) / 1000), slim = () => innerWidth <= 820;

  /* ───────── results ───────── */
  const im = (f, w, h, cap, alt) => ({ f, w, h, cap, alt });
  const checks = [
    { n: 'Main pivot bearing', was: .51, is: 1.04, lc: 'Pedaling, 10-tooth cog, upper bound', l: '3.47 kN', m: '3.61 kN', how: 'Calculated', t: 'The weakest point of the bike. Other sellers rate the same bearing size as low as 3.1 kN, which would put this at 0.89. The load assumes that this pivot takes all of the twist from the chain.' },
    { n: 'Rocker bearing, seatstay end', was: .67, is: 1.14, lc: 'Landing', l: '1.89 kN', m: '2.15 kN', how: 'Calculated', t: 'Same size as before, now a version filled completely with balls. Two spacers keep the bolt from locking it.' },
    { n: 'Rocker bearing, frame end', was: .39, is: 1.30, lc: 'Landing', l: '4.63 kN', m: '6.03 kN', how: 'Calculated', t: 'From 12 × 21 × 5 mm to 20 × 37 × 9 mm, on a steel sleeve.' },
    { n: 'Dropout pivot bearing', was: .47, is: 1.57, lc: 'Pedaling, 10-tooth cog, upper bound', l: '2.71 kN', m: '4.24 kN', how: 'Calculated', t: 'Now a double-row bearing, 10 × 22 × 10 mm.' },
    { n: 'Rocker, 6061-T6', was: 2.4, is: 1.6, lc: 'Landing', l: '172 MPa', m: '275 MPa yield', how: 'Simulated', t: 'The one part that got worse. The larger hole behind the seatstay bearing raised its peak stress, and without that hole the pivot would lock. With the guaranteed minimum yield of 241 MPa the factor is 1.4.', i: [im('fea-rocker2-1080', 1080, 771, 'Current rocker in the landing', 'Stress plot of the rocker')] },
    { n: 'Frame, landing', is: 1.7, lc: '3.0 kN at the rear wheel', l: '118 MPa', m: '200 MPa', how: 'Simulated', t: 'Highest stress anywhere in the carbon front triangle.', i: [im('fea-landing-800', 800, 571, 'Front triangle in the landing, scale to 200 MPa', 'Stress plot of the front triangle in the landing')] },
    { n: 'Frame, front hit', is: 1.7, lc: '1.2 kN rearward at the front axle', l: '118 MPa', m: '200 MPa', how: 'Simulated', t: 'The peak sits where the seat tube meets the down tube, behind the shock mount.', i: [im('fea-front-800', 800, 571, 'Front triangle in the front hit, scale to 200 MPa', 'Stress plot of the front triangle in the front hit')] },
    { n: 'Frame, pedaling', is: 1.85, lc: '1.2 kN on one pedal', l: '108 MPa', m: '200 MPa', how: 'Simulated', t: 'The peak sits at a bottle mount on the down tube.', i: [im('fea-pedal-800', 800, 571, 'Front triangle while pedaling, scale to 200 MPa', 'Stress plot of the front triangle while pedaling')] },
    { n: 'Shock mount', was: .5, is: 2.1, lc: 'Landing', l: '94 MPa', m: '200 MPa', how: 'Simulated', t: 'First design on the left, current design on the right.', i: [im('fea-mount-before-1120', 1120, 700, '401 MPa', 'Stress plot of the first shock mount'), im('fea-mount-after-1120', 1120, 700, '94 MPa', 'Stress plot of the current shock mount')] },
    { n: 'Lower head tube', was: .93, is: 2.1, lc: 'Front hit', l: '93 MPa', m: '200 MPa', how: 'Simulated', t: 'The first design had a sharp inside corner and no settled stress value. The hollow mark uses the highest of three results, 216 MPa.', i: [im('fea-headtube-1190', 1190, 850, 'Lower head tube after the change, seen from below', 'Stress plot of the lower head tube')] },
    { n: 'Metal inserts in the frame', is: 3.9, lc: 'All three frame cases', l: '70 MPa or less', m: '275 MPa yield', how: 'Simulated', t: 'Aluminum 6061-T6, bonded into the carbon. The bond itself was not checked.' },
    { n: 'Main pivot axle', was: .4, is: 4.8, lc: 'Pedaling, 10-tooth cog', l: '148 MPa', m: '710 MPa yield', how: 'Simulated', t: 'From soft annealed aluminum to 4340 steel. A stiffer axle also passes load to the second bearing beside it.', i: [im('fea-axle2-1400', 1400, 1000, 'Main pivot axle while pedaling', 'Stress plot of the main pivot axle')] }
  ];
  const at = v => 100 * Math.log(v / .33) / Math.log(6 / .33), panel = html('div', 'panel'), btns = []; panel.id = 'panel';
  const f2 = v => v < 1.6 ? v.toFixed(2) : v === 1.85 ? '1.85' : v.toFixed(1);
  function table(host, list) {
    const scale = html('div', 'scale'); host.style.setProperty('--lim', at(1) + '%');
    for (const v of [.5, 1, 2, 4]) { const s = html('span', v === 1 ? 'lim' : '', v === 1 ? '1, the limit' : String(v)); s.style.left = at(v) + '%'; scale.append(s); }
    host.append(scale);
    for (const c of list) {
      const b = html('button', 'row'); b.type = 'button'; b.setAttribute('aria-expanded', 'false'); b.setAttribute('aria-label', `${c.n}: safety factor ${f2(c.is)}${c.was ? `, first design ${f2(c.was)}` : ''}`);
      const t = html('span', 't'); if (c.was) { const g = html('i', 'go'), w = html('i', 'was'), lo = at(Math.min(c.was, c.is)); g.style.left = lo + '%'; g.style.width = Math.abs(at(c.is) - at(c.was)) + '%'; w.style.left = at(c.was) + '%'; t.append(g, w); }
      const d = html('i', 'is'); d.style.left = at(c.is) + '%'; t.append(d); b.append(html('span', '', c.n), html('b', '', f2(c.is)), t); b.addEventListener('click', () => choose(b, c)); btns.push(b); host.append(b);
    }
  }
  function choose(b, c) {
    const open = b.getAttribute('aria-expanded') !== 'true'; btns.forEach(q => q.setAttribute('aria-expanded', open && q === b)); panel.remove(); panel.textContent = ''; if (!open) return;
    if (c.i) { const f = html('figure', c.i.length > 1 ? 'pair' : ''); for (const q of c.i) { const w = html('div'), g = new Image(q.w, q.h); g.src = `${window.TR150_ROOT}assets/img/${q.f}.webp`; g.alt = q.alt; w.append(g, html('figcaption', '', q.cap)); f.append(w); } panel.append(f); }
    const w = html('div'), d = html('dl'); for (const [k, v] of [['Load case', c.lc], ['Load', c.l], ['Limit', c.m], ['Factor', c.was ? `${f2(c.is)}, was ${f2(c.was)}` : f2(c.is)], ['Method', c.how]]) d.append(html('dt', '', k), html('dd', '', v));
    w.append(d, html('p', '', c.t)); panel.append(w); b.after(panel);
  }
  table($('#rows'), checks.filter(c => c.was)); table($('#rows2'), checks.filter(c => !c.was));

  const faults = [
    ['The main pivot axle was made of the wrong aluminum', 'The material library’s “6061 Alloy” is the soft, annealed grade with 55 MPa of yield strength.', 'The axle is now 4340 steel, and 32 other aluminum parts were set to 6061-T6. The axle’s factor went from 0.4 to 4.8.'],
    ['The head tube gave a different stress in every solve', '178, 187 and 216 MPa for the same shape. A sharp inside corner has no settled value in a linear model, so none of the three could be trusted.', 'An 8 mm radius and a wall of 6 mm instead of 3.5 mm. The stress is now 93 MPa, and the fork still turns 70 degrees each way.'],
    ['The right shifter could not shift', 'It was one paddle on a solid block, without a ratchet, and no cable reached the derailleur.', 'A new trigger shifter with 20 new parts. Its notches follow the derailleur’s cable pull, 33.87 mm over 12 gears, and the model lines up with every cog.'],
    ['The rear brake hose cut into the frame', 'By up to 83 mm³ when the suspension moved. Its old exit could only be reached with a bend of about 12 mm radius.', 'A new exit and one hose of 1,440 mm. The tightest bend is now 36 mm, and the loops keep at least 1.5 mm of clearance through the full travel.'],
    ['The bearing seats would have loosened when warm', 'Aluminum grows more than the steel bearing ring as it heats up.', 'The seats went from an N7 to a tighter P7 fit, checked with a statistical tolerance stack.']];
  for (const [a, b, c] of faults) { const l = html('li'), p = html('p', '', b), q = html('p', '', c); p.prepend(html('b', '', 'Cause')); q.prepend(html('b', '', 'Change')); l.append(html('h3', '', a), p, q); $('#faultList').append(l); }
  const open = [
    ['No plies', 'The carbon frame has no layup, no bond-line check and no fatigue calculation. This comes before everything else.'],
    ['1.04', 'The main pivot bearing has almost no reserve, and with the lowest rating found it is below its limit.'],
    ['2 slots', 'The frame was not checked for strength at the new openings for the shift cable and the brake hose.'],
    ['28.28 mm', 'The derailleur hanger is too short. SRAM asks for 30 to 34 mm.'],
    ['No torques', 'The new pivot bolts have no tightening values. Their sleeves and spacers have no manufacturing drawings.'],
    ['Shifter feel', 'Its spring forces and tooth strength are open. The cable and hose loops are calculated, not tried.']];
  for (const [a, b] of open) { const l = html('li'); l.append(html('b', '', a), html('p', '', b)); $('#openList').append(l); }

  /* ───────── bearing sizes, drawn to one scale ───────── */
  function ring(g, x, y, D, d, balls, k, tag) {
    const R = D / 2 * k, r = d / 2 * k, m = (R + r) / 2, q = (R - r) * .30; for (const [a, w] of [[R, 2.4], [m + q * .82, 1.3], [m - q * .82, 1.3], [r, 2.4]]) g.append(svg('circle', { cx: x, cy: y, r: a, fill: 'none', stroke: 'currentColor', 'stroke-width': w }));
    for (let i = 0; i < balls; i++) { const a = i / balls * 2 * Math.PI; g.append(svg('circle', { cx: x + m * Math.cos(a), cy: y + m * Math.sin(a), r: q, fill: 'currentColor' })); }
    g.append(svg('text', { x, y: y + R + 22, 'text-anchor': 'middle' }, tag));
  }
  for (const e of $$('.rings')) { const both = true, k = 3.6, s = svg('svg', { viewBox: both ? '0 0 420 172' : '0 0 420 112', role: 'img', 'aria-label': both ? 'Old bearing, 21 mm outside, 1.82 kN, beside the new one, 37 mm outside, 6.03 kN, same scale' : 'Bearing of the first design, 12 by 21 mm, 1.82 kN' }), y = both ? 73 : 45;
    ring(s, 44, y, 21, 12, 13, k, both ? 'Ø21, 1.82 kN' : 'Ø21 × 5 mm'); if (both) { ring(s, 214, y, 37, 20, 15, k, 'Ø37, 6.03 kN'); s.append(svg('path', { d: `M98 ${y}h34m-9-7 9 7-9 7`, fill: 'none', stroke: 'currentColor', 'stroke-width': 2.4 })); } e.append(s); }

  /* ───────── leverage curve ───────── */
  const curve = $('#curve'), run = [...Array(61).keys()].map(s => { const r = K.at(s); return [r.travel, K.forces(r, 1000).shock]; }).map(([t, f]) => [t, Math.hypot(...f) / 1000]);
  let dot; function drawCurve() { const w = curve.clientWidth || 300, h = 96, X = t => t / 150.2 * w, Y = l => 10 + (2.86 - l) / .58 * (h - 38); curve.textContent = ''; curve.append(svg('line', { x1: 0, x2: w, y1: h - 18, y2: h - 18, stroke: 'currentColor', opacity: .35 }), svg('polyline', { points: run.map(p => X(p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1)).join(' '), fill: 'none', stroke: 'currentColor', 'stroke-width': 2 }), svg('text', { x: 0, y: h - 2 }, '0 mm'), svg('text', { x: w, y: h - 2, 'text-anchor': 'end' }, '150 mm of wheel travel')); dot = svg('circle', { r: 7, fill: 'var(--load)' }); curve.append(dot); dot.set = s => { const r = K.at(s); dot.setAttribute('cx', X(clamp(r.travel, 0, 150.2))); dot.setAttribute('cy', Y(Math.hypot(...K.forces(r, 1000).shock) / 1000)); }; dot.set(+$('#stroke').value); }
  drawCurve(); addEventListener('resize', drawCurve);
  const fill = r => r.style.setProperty('--v', 100 * (r.value - r.min) / (r.max - r.min) + '%'), stroke = $('#stroke');
  function readout() { const s = +stroke.value, r = K.at(s), f = K.forces(r, 3000); $('#strokeOut').textContent = s.toFixed(s % 1 ? 1 : 0) + ' mm'; $('#travel').textContent = r.travel.toFixed(0) + ' mm'; $('#lever').textContent = (kN(f.shock) / 3).toFixed(2); $('#shockForce').textContent = kN(f.shock).toFixed(1) + ' kN'; fill(stroke); dot.set(s); }
  readout(); stroke.addEventListener('input', readout);

  /* ───────── the two failures: first design <-> current design ───────── */
  const probs = $$('.prob').map(el => { const n = el.querySelector('.fig b'), from = +n.dataset.from, to = +n.dataset.to, dec = (n.dataset.to.split('.')[1] || '').length, bs = [...el.querySelectorAll('.flip button')], q = { el, v: 0, goal: 0, auto: true, wait: 0 };
    q.paint = () => { n.textContent = mix(from, to, ease(q.v)).toFixed(dec); el.classList.toggle('fixed', q.v > .5); };
    q.set = (g, now) => { q.auto = false; q.goal = g; bs.forEach(b => b.setAttribute('aria-pressed', +b.dataset.v === g)); if (now || calm || document.body.classList.contains('flat')) { q.v = g; q.paint(); } };
    bs.forEach(b => b.addEventListener('click', () => q.set(+b.dataset.v))); return q; });

  /* ───────── the bike ───────── */
  const canvas = $('#bike'), wait = $('#wait');
  const flat = () => { document.body.classList.add('flat'); for (const [q, f, c] of [['.hero', 'hero', ''], ['#mount', 'mountFail', 'was'], ['#mount', 'mountFix', 'now'], ['#bearing', 'bearingFail', 'was'], ['#bearing', 'bearingFix', 'now']]) { const i = new Image(1200, 857); i.className = 'still ' + c; i.alt = ''; i.src = `${window.TR150_ROOT}assets/img/still-${f}.webp`; $(q).append(i); } };
  if (/[?&]flat\b/.test(location.search)) return flat();        // ?flat shows the version with still pictures
  let b; try { b = await window.Bike3D(canvas, { onProgress: p => { $('#pct').textContent = Math.round(p * 100) + ' %'; } }); } catch (e) { console.warn('3D view not available:', e.message); return flat(); }
  const W = [.953, .953, .953], R = [.722, .043, .098], INK = [.07, .07, .078], ONE = [1, 1, 1], BLUE = [.078, .212, 1];
  const views = {                                          // box: where the subject sits on the screen (left, top, right, bottom)
    hero:        { t: [190, 178, 0], y: .43, p: .10, w: 1960, h: 1110, wx: 2500, hx: 1640, free: 1, box: [.04, .10, .96, .68], small: [.0, .09, 1, .44] },
    linkage:     { t: [-165, 190, 0], y: 0, p: 0, w: 640, h: 560, s: 60, only: /^(Rocker|Shock_|Hardware_Rocker|Seatstay|Chainstay)|ShockBolt|ShockNut/, box: [.44, .10, .98, .84] },
    bearingFail: { t: [-45, 318, 0], y: .62, p: .20, w: 460, h: 400, s: 60, only: /^(Rocker|Hardware_Rocker)|RockerBolt|Bearing_20|RockerPivot/, bad: 1, box: [.45, .10, .98, .84] },
    bearingFix:  { t: [-45, 330, 34], y: .80, p: .26, w: 370, h: 300, s: 60, only: /^(Rocker|Hardware_Rocker)|RockerBolt|Bearing_20|RockerPivot/, pivot: 1, box: [.45, .10, .98, .84] },
    mountFail:   { t: [60, 190, 0], y: .66, p: .30, w: 520, h: 430, s: 60, only: /^FrontTriangle/, bad: 1, box: [.45, .10, .98, .84] },
    mountFix:    { t: [62, 160, 0], y: 1.02, p: .42, w: 330, h: 270, s: 60, only: /^FrontTriangle/, box: [.45, .10, .98, .84] }
  };
  const secs = $$('.beat'), n = b.inst.length; for (const q of Object.values(views)) { q.g = Float32Array.from(b.inst, o => q.only && !q.only.test(o.name) ? 1 : 0); q.s ??= 0; q.small ??= [.03, .05, .97, .47]; }
  const story = [[views.hero], [views.mountFail, views.mountFix, probs[0]], [views.bearingFail, views.bearingFix, probs[1]]], peek = $('#peek'), take = $('#take'), hint = $('#hint'), hintText = hint.innerHTML;
  let dragging = null; const user = { y: 0, p: 0 }, drop = { on: false, t: 0, air: 0, s: 0, f: 0, hit: 0 }; let pos = 0, dirty = true, live = true, last = 0, busy = 0, pace = 0, ease3d = 1, ex = 0, pk = 0, hold = false;
  const together = v => { take.setAttribute('aria-pressed', !v); take.textContent = v ? 'Take it apart' : 'Put it together'; hint.innerHTML = v ? hintText : 'Drag to turn it. Point at a part, or tap it, for its name and material.'; tip(); };
  take.addEventListener('click', () => together(take.getAttribute('aria-pressed') === 'true'));
  peek.addEventListener('toggle', () => { if (!peek.open) return; probs[1].set(1); if (slim()) requestAnimationFrame(() => { layout(); scrollTo({ top: spots[2].rest, behavior: 'instant' }); }); });
  /* where the story stands. Wide screens: text and part share the screen. Phones: the part has the top half, the camera moves while no card is up. */
  let spots = []; function layout() {
    const H = innerHeight, box = e => { const r = e.getBoundingClientRect(); return [r.top + scrollY, r.bottom + scrollY]; };
    const top = Math.min(...['.hero h1', '.hero .intro'].map(q => box($(q))[0])), hero = views.hero; hero[slim() ? 'small' : 'box'] = slim() ? [0, .09, 1, clamp((top - 26) / H, .3, .62)] : [.04, clamp(76 / H, .06, .12), .96, clamp((top - 30) / H, .36, .74)]; dirty = true;   // the bike fills the space above the headline
    spots = secs.map((s, i) => { if (!slim()) { const m = box(s)[0], k = i ? box(secs[i - 1])[1] - H : 0; return { rest: i ? m : 0, from: k + (m - k) * .15, to: k + (m - k) * .7 }; }
      const [a] = box(s.querySelector('.say')), b = i ? box(secs[i - 1].querySelector('.say'))[1] : 0; return { rest: i ? a - H * .53 : 0, from: b - H * .62, to: a - H * .8 }; });
  }
  function where() { let p = 0; for (let i = 1; i < spots.length; i++) p += ease(clamp((scrollY - spots[i].from) / Math.max(1, spots[i].to - spots[i].from), 0, 1)); return p; }
  layout(); addEventListener('resize', layout); addEventListener('load', layout); document.fonts && document.fonts.ready.then(() => { layout(); chrome(); }); new ResizeObserver(layout).observe($('main'));
  const css = c => `rgb(${c.map(v => Math.round(v * 255)).join(' ')})`, rootS = document.documentElement.style; let lastBg = '';
  function frame(now) {
    requestAnimationFrame(frame); if (!live) return; const dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
    const w = where(); if (Math.abs(w - pos) > 1e-4) { pos = w; dirty = true; if (!dragging) { const k = Math.exp(-dt * 6); user.y *= k; user.p *= k; } }
    if (drop.on) { step(dt); dirty = true; } const slide = (v, g, rate) => { if (Math.abs(v - g) < .001) return g; dirty = true; return calm ? g : mix(v, g, 1 - Math.exp(-dt * rate)); };
    ex = slide(ex, take.getAttribute('aria-pressed') === 'true' && pos < .5 ? .85 : 0, 6); pk = slide(pk, peek.open && pos > 1.5 ? 1 : 0, 5);
    probs.forEach((q, i) => {                              // a failure shows red first, then flips to the fix by itself, once
      if (q.auto && !hold && !drop.on && Math.abs(pos - i - 1) < .02 && (q.wait += dt) > 1.9) q.set(1);
      if (q.v !== q.goal) { q.v = q.goal > q.v ? Math.min(q.goal, q.v + dt / .9) : Math.max(q.goal, q.v - dt / .5); q.paint(); dirty = true; } });
    /* slow graphics: draw fewer pixels while things move, full sharpness as soon as they rest */
    if (!dirty) { busy = pace = 0; if (b.sharp < 1) { b.sharp = 1; b.draw(); } return; }
    dirty = false; if (++busy > 2) pace += dt; if (busy === 14) { if (pace / 12 > .021) ease3d = Math.max(.6, ease3d * .82); busy = 2; pace = 0; } b.sharp = ease3d;
    const sm = slim(), bx = sm ? 'small' : 'box', shot = q => ({ s: q === views.linkage ? +stroke.value : q.s, bad: q.bad || 0, pivot: q.pivot || 0, y: q.y, p: q.p, w: Math.log(mix(q.w, q.wx || q.w, ex)), h: Math.log(mix(q.h, q.hx || q.h, ex)), loc: q.free ? 0 : 1, t: q.t, box: q[bx], g: q.g });
    const blend = (a, c, t) => { if (t <= 0) return a; if (t >= 1) return c; const o = {}; for (const k in a) o[k] = typeof a[k] === 'number' ? mix(a[k], c[k], t) : a[k].map((v, i) => mix(v, c[k][i], t)); return o; };
    const sec = k => { const [a, c, q] = story[k]; return c ? blend(shot(a), shot(c), ease(q.v)) : shot(a); }, i = Math.min(story.length - 1, Math.floor(pos)); let v = sec(i); if (pos > i) v = blend(v, sec(i + 1), pos - i); v = blend(v, shot(views.linkage), ease(pk));
    const bad = v.bad; b.rig(drop.on ? drop.s : v.s, drop.on ? drop.f : v.s * 1.9, drop.air); b.explode = ex; b.pivot = v.pivot; b.ghost.set(v.g);
    const loc = b.move('frame', v.t); b.cam.target = v.t.map((c, k) => mix(c, loc[k], v.loc)); b.cam.yaw = v.y + user.y; b.cam.pitch = clamp(v.p + user.p, -.05, 1.45); b.cam.w = Math.exp(v.w); b.cam.h = Math.exp(v.h); b.cam.box = v.box;
    b.look.bg = W.map((v, k) => mix(v, R[k], bad)); b.look.ink = INK.map((v, k) => mix(v, ONE[k], bad)); b.look.red = bad; b.look.shadow = mix(.62, .35, bad); b.look.fade = sm || window.TR150.full ? [-2, -1, -2, -1] : [.40, .56, .05, .24];
    const bg = css(b.look.bg); if (bg !== lastBg) { lastBg = bg; rootS.setProperty('--bg', bg); rootS.setProperty('--fg', css(b.look.ink)); rootS.setProperty('--load', css(BLUE.map((v, k) => mix(v, ONE[k], bad)))); }
    b.draw(); marks();
  }

  /* load arrows: point (on the bike), force, label */
  const marksEl = $('#marks'), labels = $('#labels'), pool = []; for (let i = 0; i < 4; i++) { const g = svg('g'), l = svg('line'), h = svg('path'), c = svg('circle', { r: 5 }), s = html('span'), sm = html('small'), tx = document.createTextNode(''); s.append(tx, sm); g.append(l, h, c); marksEl.append(g); labels.append(s); pool.push({ g, l, h, c, s, sm, tx }); }
  function marks() {
    const r = b.now, F = K.forces(r, 3000), near = k => clamp(1 - Math.abs(pos - k) * 3.2, 0, 1), out = [], up = [r.ax[0], r.ax[1] - 372, 0], side = slim() ? .62 : clamp(innerHeight / 900, .6, 1.12);
    const add = (o, g, p, f, text, sub, k, dx, dy, into) => { if (o > .01) out.push({ o, p: b.move(g, p), f, text, sub, k, dx, dy, into, g }); };
    const ground = b.move('frame', r.ax); ground[1] = -337 + drop.air;
    const o0 = near(0) * drop.hit; if (o0 > .01) out.push({ o: o0, p: ground, f: [0, 3000], text: '3.0 kN', sub: 'from the ground', dx: 16, dy: 34, into: true, raw: true });
    const l = near(2) * clamp(pk * 1.6 - .6, 0, 1), lab = f => kN(f).toFixed(1) + ' kN';
    add(l, 'frame', [...r.s, 60], F.seat, lab(F.seat), 'from the seatstay', 1, -26, -52, true); add(l, 'frame', [...r.e, 60], F.shock, lab(F.shock), 'from the shock', 1, slim() ? -34 : 62, slim() ? -40 : -8, true); add(l, 'frame', [...P.R0, 60], F.frame, lab(F.frame), 'from the frame', 1, 18, -4, true);
    add(near(2) * (1 - pk) * clamp(1 - probs[1].v * 2, 0, 1), 'frame', [...P.R0, 34], F.frame.map(v => -v / 2), '4.63 kN', 'on each side', 1, 18, -30, true);
    add(near(1), 'frame', [...P.D, 0], F.shock.map(v => -v), '6.9 kN', 'from the shock', 1, slim() ? -18 : 40, -6, true);
    pool.forEach((q, i) => {
      const m = out[i]; q.g.style.opacity = q.s.style.opacity = m ? m.o : 0; if (!m) return;
      const a = b.project(m.p), th = m.raw ? 0 : Math.atan2(b.move('frame', [1, 0, 0])[1] - b.move('frame', [0, 0, 0])[1], b.move('frame', [1, 0, 0])[0] - b.move('frame', [0, 0, 0])[0]), c = Math.cos(th), s = Math.sin(th), F2 = [m.f[0] * c - m.f[1] * s, m.f[0] * s + m.f[1] * c], len = Math.hypot(...F2);
      const e = b.project([m.p[0] + F2[0] / len * 40, m.p[1] + F2[1] / len * 40, m.p[2]]), dl = Math.hypot(e[0] - a[0], e[1] - a[1]) || 1, ux = (e[0] - a[0]) / dl, uy = (e[1] - a[1]) / dl, L = Math.min(len / 1000 * 21, 200) * side * (dl > 2 ? 1 : 0), tip = a, tail = [a[0] - ux * L, a[1] - uy * L];
      q.l.setAttribute('x1', tail[0]); q.l.setAttribute('y1', tail[1]); q.l.setAttribute('x2', tip[0] - ux * 13); q.l.setAttribute('y2', tip[1] - uy * 13);
      q.h.setAttribute('d', `M${tip[0]} ${tip[1]}L${tip[0] - ux * 20 - uy * 9} ${tip[1] - uy * 20 + ux * 9}L${tip[0] - ux * 20 + uy * 9} ${tip[1] - uy * 20 - ux * 9}Z`); q.c.style.display = 'none';
      if (q.tx.data !== m.text) q.tx.data = m.text; if (q.sm.textContent !== m.sub) q.sm.textContent = m.sub;
      const right = m.dx < 0 || tail[0] + m.dx * side > innerWidth - 96, x = clamp(tail[0] + (right ? -Math.abs(m.dx) : m.dx) * side, right ? 130 : 8, innerWidth - 8); q.s.style.transform = `translate(${x.toFixed(1)}px,${clamp(tail[1] + (m.raw ? -30 : m.dy), 12, innerHeight - 60).toFixed(1)}px)` + (right ? ' translateX(-100%)' : '');
    });
  }

  /* the drop: real linkage geometry, timing for show */
  function step(dt) {
    drop.t += dt; const t = drop.t, up = .42, fall = up + .30, bottom = fall + .13, end = bottom + 2.1, H = 270;
    if (t < up) { drop.air = H * ease(t / up); drop.s = drop.f = 0; } else if (t < fall) drop.air = H * (1 - ((t - up) / .30) ** 2);
    else if (t < bottom) { const k = Math.sin((t - fall) / .13 * Math.PI / 2); drop.air = 0; drop.s = 60 * k; drop.f = 114 * k; drop.hit = k; }
    else if (t < end) { const q = t - bottom - .22; if (q > 0) { const y = Math.exp(-3.4 * q) * Math.cos(4.6 * q); drop.s = clamp(60 * y, 0, 60) + clamp(-y, 0, 1) * 0; drop.f = drop.s * 1.9; drop.air = Math.max(0, -y * 60); } drop.hit = clamp(1.5 - Math.max(0, q) * 1.1, 0, 1); }
    else Object.assign(drop, { on: false, air: 0, s: 0, f: 0, hit: 0 });
  }
  const fallNow = () => { Object.assign(drop, { on: true, t: 0, hit: 0 }); dirty = true; }; $('#drop').addEventListener('click', () => { if (pos > .4) scrollTo({ top: 0 }); together(true); fallNow(); });
  stroke.addEventListener('input', () => { dirty = true; });

  /* turn the bike; point at a part */
  canvas.addEventListener('pointerdown', e => { dragging = { x: e.clientX, y: e.clientY, m: 0 }; canvas.setPointerCapture(e.pointerId); canvas.classList.add('grab'); });
  canvas.addEventListener('pointermove', e => { if (dragging) { const dx = e.clientX - dragging.x, dy = e.clientY - dragging.y; dragging.m += Math.abs(dx) + Math.abs(dy); user.y -= dx * .006; if (e.pointerType === 'mouse') user.p += dy * .004; dragging.x = e.clientX; dragging.y = e.clientY; dirty = true; tip(); } else if (e.pointerType === 'mouse') hover(e); });
  const stop = e => { if (dragging && dragging.m < 6 && e.type === 'pointerup') name(e); dragging = null; canvas.classList.remove('grab'); }; canvas.addEventListener('pointerup', stop); canvas.addEventListener('pointercancel', stop); canvas.addEventListener('pointerleave', () => tip());
  const tipEl = $('#tip'), MAT = { '6061-T6 (SS)': 'Aluminum 6061-T6', '7075-T6 (SN)': 'Aluminum 7075-T6', 'AISI 4340 Steel, normalized': '4340 steel', 'AISI 304': 'Stainless steel 304', '1.4021 (X20Cr13)': 'Stainless steel 1.4021', 'AZ91D Magnesium': 'Magnesium AZ91D', 'Nylon 101': 'Nylon', 'Nylon 6/10': 'Nylon', 'Alloy Steel': 'Alloy steel', 'Rubber Grip': 'Rubber', 'Tire Rubber': 'Rubber', Rubber: 'Rubber' };
  const nice = o => { const N = { FrontTriangle: 'Front triangle', LacedRim: 'Rim and spokes', Tire_29x24: 'Tire, 29 × 2.4', 'Cassette_10-51': 'Cassette, 10–51 teeth', Chainring32: 'Chainring, 32 teeth', Rotor180: 'Brake rotor, 180 mm', BH_RearHose: 'Rear brake hose', SH_CableHousing: 'Shift cable housing', ForkLowers: 'Fork lowers', Shock_AirCan: 'Shock air can', Shock_Damper: 'Shock damper', Rocker: 'Rocker', Hanger: 'Derailleur hanger', RockerPivotSleeve: 'Rocker pivot sleeve' }, f = o.file.replace(/_v\d+$/, ''); if (N[f]) return N[f]; let s = f.replace(/^(SH|RD|BH)_/, (m, p) => ({ SH: 'Shifter ', RD: 'Derailleur ', BH: 'Hose ' })[p]).replace(/_FullComplement|_DoubleRow/, '').replace(/^Bearing_(.*)/, 'Bearing $1 mm').replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/(\d)x(\d)/g, '$1 × $2').toLowerCase(); return s[0].toUpperCase() + s.slice(1); };
  const matOf = o => MAT[o.mat] || (/Carbon/.test(o.mat) ? 'Carbon fiber' : /Cassette/.test(o.mat) ? 'Steel' : '');
  function tip(o, e) { if (b.hot != null && (!o || b.hot !== o)) { b.glow.fill(0); b.hot = null; dirty = true; } if (!o) return tipEl.classList.remove('on'); if (b.hot !== o) { b.inst.forEach((q, i) => { b.glow[i] = q.name === o.name ? 1 : 0; }); b.hot = o; dirty = true; tipEl.textContent = nice(o); const m = matOf(o); if (m) tipEl.append(html('small', '', m)); } tipEl.style.transform = `translate(${Math.min(e.clientX + 16, innerWidth - 230)}px,${Math.min(e.clientY + 18, innerHeight - 70)}px)`; tipEl.classList.add('on'); }
  const name = e => { const i = b.pick(e.clientX, e.clientY); i >= 0 && b.ghost[i] < .5 ? tip(b.inst[i], e) : tip(); }; let hw = 0; function hover(e) { if (performance.now() - hw < 60 || drop.on) return; hw = performance.now(); name(e); }

  function chrome() { const y = $('#reserve').getBoundingClientRect().top; live = y > 0 && !document.hidden; labels.style.visibility = marksEl.style.visibility = live ? '' : 'hidden'; if (scrollY !== chrome.y) { chrome.y = scrollY; tip(); } }
  addEventListener('scroll', chrome, { passive: true }); document.addEventListener('visibilitychange', () => { chrome(); dirty = true; }); addEventListener('resize', () => { dirty = true; chrome(); }); new ResizeObserver(() => { dirty = true; }).observe(canvas);
  /* links into the story land where the text and the picture belong together */
  document.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'), s = a && document.querySelector(a.getAttribute('href')); if (!s || !s.classList.contains('beat')) return; e.preventDefault(); scrollTo({ top: spots[secs.indexOf(s)].rest, behavior: calm ? 'auto' : 'smooth' }); history.replaceState(null, '', a.getAttribute('href')); });
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); live = false; flat(); });
  window.TR150 = { b, views, probs, drop, rest: i => spots[i].rest, hold: () => { hold = true; }, redraw: () => { dirty = true; } };
  const start = secs.findIndex(s => '#' + s.id === location.hash); if (start > 0) scrollTo({ top: spots[start].rest, behavior: 'instant' });
  chrome(); requestAnimationFrame(frame); canvas.classList.add('on'); wait.classList.add('off'); if (!calm && scrollY < 40) setTimeout(() => { if (scrollY < 80) fallNow(); }, 900);
})();
