/* TR150 in the browser: a small WebGL 2 renderer for the simplified CAD model.
   Every CAD part keeps its place, color and name. The suspension moves with kinematics.js. No libraries. */
window.TR150_ROOT = new URL('../', document.currentScript.src).href;   // the files are found from any page
window.Bike3D = async (canvas, { onProgress = () => {} } = {}) => {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
  if (!gl) throw new Error('no WebGL 2');

  /* ── load ── */
  const base = window.TR150_ROOT + 'assets/model/', info = await (await fetch(base + 'bike.json')).json();
  async function bin() {
    const zip = typeof DecompressionStream === 'function', r = await fetch(base + (zip ? 'bike.bin.gz' : 'bike.bin'));
    if (!r.ok) throw new Error('model ' + r.status);
    const total = +r.headers.get('content-length') || 2.1e6; let got = 0;
    const seen = r.body.pipeThrough(new TransformStream({ transform(c, k) { got += c.length; onProgress(Math.min(1, got / total)); k.enqueue(c); } }));
    return new Response(zip ? seen.pipeThrough(new DecompressionStream('gzip')) : seen).arrayBuffer();
  }
  const buf = await bin();

  /* ── what each piece belongs to ── */
  const file = n => n.split('/').pop().replace(/-\d+$/, '');
  function groupOf(n, x) {
    const top = n.split('/')[0], f = file(n);
    if (/^WheelFront/.test(top)) return 'low';
    if (/^(WheelRear|FreehubCassette|Derailleur|Hanger-|Seatstay|Hardware_Dropout)/.test(top)) return 'stay';
    if (/^Caliper/.test(top)) return x > 0 ? 'low' : 'stay';
    if (/^Fork-/.test(top)) return /Lowers|FrontAxle|Wiper|Bushing/.test(f) ? 'low' : 'frame';
    if (/^Chainstay/.test(top) || /HousingClip|HoseClip/.test(f)) return 'chain';
    if (/^ShiftCable/.test(top)) return x < -400 ? 'stay' : 'frame';
    if (/RearBanjo/.test(f)) return 'stay';
    if (/^(Rocker|Hardware_Rocker)/.test(top)) return 'rocker';
    if (/^Shock_Damper/.test(top)) return 'damper';
    if (/^Shock_AirCan/.test(top)) return 'can';
    return 'frame';
  }
  /* bending parts: [from group, to group, axis x, axis y, start, end, used while x is above] */
  const FLEX = {
    SH_CableHousing: [['frame', 'chain', -1, 0, -20, 50, -60], ['chain', 'stay', -1, 0, 400, 500, -1e9]],
    BH_RearHose: [['frame', 'chain', -1, 0, 0, 80, -95], ['chain', 'stay', -1, 0, 250, 400, -1e9]],
    BrakeHose_Front: [['frame', 'low', 0, -1, -560, -160, -1e9]],
    ChainLink_Inner: [['stay', 'frame', 1, 0, -330, -60, -1e9]], ChainLink_Outer: [['stay', 'frame', 1, 0, -330, -60, -1e9]]
  };
  const FINE = /Tire|ChainLink|Cassette|PedalPin|RotorBolt|Rotor180|Chainring|Pulley|RD_|Bolt|Screw|SH_|Bearing|Grips|Ratchet|Hub|LacedRim|Fitting|Barrel|Knob|Dial|Spindle/;

  /* ── materials ── */
  const mats = [], matKey = new Map();
  const lin = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
  function material(c, name) {
    let [r, g, b, , , spec, shin] = c.split(',').map(Number), metal = 0, rough = .5, coat = 0;
    if (r > .99 && g > .99) /LacedRim/.test(name) ? (r = g = b = .13, rough = .34, coat = .5) : (r = g = b = .74, metal = 1, rough = .38);
    else if (r > .6 && g < .2) { r = .76; g = .015; b = .06; rough = .36; coat = 1; }
    else if (Math.max(r, g, b) > .29) { metal = 1; rough = .36; r = Math.min(1, r * 1.06); g = Math.min(1, g * 1.06); b = Math.min(1, b * 1.06); }
    else if (spec < .2) { rough = .95; r = r * .9 + .02; g = g * .9 + .02; b = b * .9 + .02; }
    else { rough = shin > .41 ? .3 : .46; coat = spec > .7 ? .7 : .22; }
    const k = [r, g, b, metal, rough, coat].join(); if (!matKey.has(k)) { matKey.set(k, mats.length); mats.push([lin(r), lin(g), lin(b), metal, rough, coat, 0, 0]); }
    return matKey.get(k);
  }

  /* ── put every copy of every part in place ── */
  const inst = [], recs = []; let nv = 0, ni = 0, ne = 0;
  for (const e of info.inst) { const p = info.parts[e[0]]; recs.push([p, e]); nv += p.v; ni += p.i; ne += p.e; }
  const P = new Float32Array(nv * 3), NA = new Int8Array(nv * 4), ID = new Uint16Array(nv * 2), IX = new Uint32Array(ni), LP = new Float32Array(ne * 6), LD = new Uint16Array(ne * 4);
  const ao = new Uint8Array(NA.buffer); let v0 = 0, i0 = 0, l0 = 0;
  for (const [p, e] of recs) {
    const m = e.slice(2), s = [0, 1, 2].map(k => (p.hi[k] - p.lo[k]) / 65535), q = new Uint16Array(buf, p.at, p.v * 3), n = new Int8Array(buf, p.at + p.v * 6, p.v * 3), a = new Uint8Array(buf, p.at + p.v * 9, p.v), c = new Uint8Array(buf, p.at + p.v * 10, p.v);
    let o = p.at + p.v * 11; o += o & 1; const ix = new Uint16Array(buf, o, p.i), ln = new Uint16Array(buf, o + p.i * 2, p.e * 6), name = e[1], f = file(name);
    const cm = p.c.map(z => material(z, p.n)), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], fine = FINE.test(f) ? 1 : 0;
    const place = (A, i, D, j) => { const x = A[i] * s[0] + p.lo[0], y = A[i + 1] * s[1] + p.lo[1], z = A[i + 2] * s[2] + p.lo[2]; for (let k = 0; k < 3; k++) D[j + k] = x * m[k] + y * m[3 + k] + z * m[6 + k] + m[9 + k]; };
    for (let i = 0; i < p.v; i++) { place(q, i * 3, P, (v0 + i) * 3); for (let k = 0; k < 3; k++) { const w = P[(v0 + i) * 3 + k]; if (w < lo[k]) lo[k] = w; if (w > hi[k]) hi[k] = w; } }
    const mid = lo.map((z, k) => (z + hi[k]) / 2), segs = FLEX[f] || [null], first = inst.length;
    for (const g of segs) inst.push({ name, file: f, mat: p.m, mid, lo, hi, group: g ? g[0] : groupOf(name, mid[0]), flex: g });
    const idAt = x => { let k = 0; while (k < segs.length - 1 && x < segs[k][6]) k++; return first + k; };
    for (let i = 0; i < p.v; i++) {
      const j = v0 + i, x = n[i * 3], y = n[i * 3 + 1], z = n[i * 3 + 2]; for (let k = 0; k < 3; k++) NA[j * 4 + k] = Math.max(-127, Math.min(127, Math.round(x * m[k] + y * m[3 + k] + z * m[6 + k]))); ao[j * 4 + 3] = a[i];
      ID[j * 2] = segs[0] ? idAt(P[j * 3]) : first; ID[j * 2 + 1] = cm[c[i]] || 0;
    }
    for (let i = 0; i < p.i; i++) IX[i0 + i] = ix[i] + v0;
    for (let i = 0; i < p.e * 2; i++) { place(ln, i * 3, LP, (l0 + i) * 3); LD[(l0 + i) * 2] = segs[0] ? idAt(LP[(l0 + i) * 3]) : first; LD[(l0 + i) * 2 + 1] = fine; }
    v0 += p.v; i0 += p.i; l0 += p.e * 2;
  }

  /* ── shaders ── */
  const N = inst.length, TW = 5, common = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D uS; uniform mat4 uV, uP; uniform vec2 uVp;
layout(location=0) in vec3 p; layout(location=1) in vec4 na; layout(location=2) in uvec2 d;
vec4 E, S;
vec3 pose(vec3 q, uint id, inout vec3 n){ int y=int(id); vec4 a=texelFetch(uS,ivec2(0,y),0), f=texelFetch(uS,ivec2(2,y),0), e=texelFetch(uS,ivec2(1,y),0); E=e; S=texelFetch(uS,ivec2(4,y),0);
 q+=e.xyz; if(f.w>0.){ vec4 b=texelFetch(uS,ivec2(3,y),0); float t=clamp((dot(q.xy,f.xy)-f.z)*f.w,0.,1.); if(S.w<.5) t=smoothstep(0.,1.,t); vec2 r1=vec2(a.x*q.x-a.y*q.y,a.y*q.x+a.x*q.y)+a.zw, r2=vec2(b.x*q.x-b.y*q.y,b.y*q.x+b.x*q.y)+b.zw; q.xy=mix(r1,r2,t); }
 else q.xy=vec2(a.x*q.x-a.y*q.y,a.y*q.x+a.x*q.y)+a.zw; n.xy=vec2(a.x*n.x-a.y*n.y,a.y*n.x+a.x*n.y); return q; }
`;
  const VS = common + `out vec3 vN, vQ; out float vA; flat out uint vM; flat out vec4 vS;
void main(){ vec3 n=na.xyz; vec3 q=pose(p,d.x,n); vec4 v=uV*vec4(q,1.); vQ=v.xyz; vN=mat3(uV)*n; vA=na.w<0.?(na.w*127.+256.)/255.:na.w*127./255.; vM=d.y; vS=vec4(E.w,S.xyz); gl_Position=uP*v; }`;
  const FS = `#version 300 es
precision highp float; precision highp int; in vec3 vN, vQ; in float vA; flat in uint vM; flat in vec4 vS; uniform vec4 uM[96]; uniform vec3 uBg, uInk; uniform float uRed; uniform vec4 uFade; out vec4 o;
vec3 env(vec3 r,float w){ float k=mix(.03,.5,w); vec3 c=vec3(mix(.06,.42,smoothstep(-.7,.9,r.y)));
 c+=1.55*smoothstep(.66-k,.66+k,dot(r,normalize(vec3(-.30,.86,.42)))); c+=.75*smoothstep(.84-k,.84+k,dot(r,normalize(vec3(.94,.20,.28)))); c+=.35*smoothstep(.86-k,.86+k,dot(r,normalize(vec3(-.95,-.05,.30)))); return c; }
void main(){ if(vS.y<1.){ float h=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))); if(h>=vS.y) discard; }
 vec3 n=normalize(vN), e=normalize(-vQ); if(dot(n,e)<0.) n=normalize(n-e*dot(n,e)*1.02); float nv=clamp(dot(n,e),0.,1.), a=mix(.30,1.,vA)*vA+.0;
 vec4 m=uM[int(vM)*2], q=uM[int(vM)*2+1]; vec3 base=m.rgb; float metal=m.a, rough=q.x, coat=q.y;
 float white=uRed*(1.-vS.x); base=mix(base,vec3(.86),white*step(.2,base.r-base.g)); 
 vec3 L=normalize(vec3(-.32,.80,.52)); float nl=max(dot(n,L),0.); float hemi=mix(.30,.95,n.y*.5+.5);
 vec3 dif=base*(1.-metal)*(hemi*.56*a+nl*1.0*mix(.4,1.,a));
 vec3 r=reflect(-e,n); float fr=pow(1.-nv,5.); vec3 F0=mix(vec3(.04),base,metal); vec3 F=F0+(max(vec3(1.-rough),F0)-F0)*fr;
 vec3 c=dif+F*env(r,rough)*mix(.35,1.,a)*(1.+metal*.9); c+=coat*(.06+.85*fr)*env(r,.04)*mix(.2,1.,a);
 c=c/(1.+max(max(c.r,c.g),c.b)*.10); c=pow(clamp(c,0.,1.),vec3(1./2.2));
 float fw=fwidth(nv), line=1.-smoothstep(.2,1.5,nv/max(fw,1e-4)); if(fw<.004) line=0.;
 c=mix(c,vec3(.03),line*.45); c=mix(c,uInk,vS.z*.0);
 vec3 g=mix(uBg,uInk,.025+.13*(1.-a)+.05*(1.-(n.y*.5+.5))+.10*pow(1.-nv,3.)); g=mix(g,uInk,line*.6);
 c=mix(c,vec3(.10,.24,1.),vS.z*.55*(.35+.65*(1.-nv)));
 g=mix(uBg,g,smoothstep(uFade.x,uFade.y,gl_FragCoord.x)*smoothstep(uFade.z,uFade.w,gl_FragCoord.y));
 o=vec4(mix(c,g,vS.x),1.); }`;
  const LV = common + `flat out vec3 vL; void main(){ vec3 n=vec3(0.); vec3 q=pose(p,d.x,n); vec4 v=uV*vec4(q,1.); gl_Position=uP*v; gl_Position.z-=.00012*gl_Position.w; float px=uVp.y*.5*uP[1][1]/max(1.,-v.z); float k=d.y==1u?smoothstep(.75,2.4,px/uVp.x):smoothstep(.10,.55,px/uVp.x); float gh=E.w; vL=vec3(gh,k*S.x*(d.y==1u?mix(1.,.42,gh):1.),0.); }`;
  const LF = `#version 300 es
precision highp float; flat in vec3 vL; uniform vec3 uInk; uniform vec4 uFade; out vec4 o; void main(){ if(vL.y<.02) discard; float f=smoothstep(uFade.x,uFade.y,gl_FragCoord.x)*smoothstep(uFade.z,uFade.w,gl_FragCoord.y); o=vec4(mix(vec3(.02),uInk,vL.x),vL.y*mix(.55,.42,vL.x)*mix(1.,f,vL.x)); }`;
  const PV = common + `flat out uint i; void main(){ vec3 n=vec3(0.); gl_Position=uP*uV*vec4(pose(p,d.x,n),1.); i=d.x; if(S.x<.5) gl_Position=vec4(2.,2.,2.,1.); }`;
  const PF = `#version 300 es
precision highp float; precision highp int; flat in uint i; out vec4 o; void main(){ uint k=i+1u; o=vec4(float(k&255u)/255.,float(k>>8)/255.,0.,1.); }`;
  const GV = `#version 300 es
precision highp float; layout(location=0) in vec2 p; uniform mat4 uV,uP; uniform vec4 uB; out vec2 t; void main(){ t=p; gl_Position=uP*uV*vec4(mix(uB.x,uB.y,p.x),-337.,mix(uB.z,uB.w,p.y),1.); }`;
  const GF = `#version 300 es
precision highp float; in vec2 t; uniform sampler2D uG; uniform vec3 uBg; uniform float uK; out vec4 o; void main(){ float s=texture(uG,t).r; vec2 e=smoothstep(vec2(0.),vec2(.14),t)*smoothstep(vec2(0.),vec2(.14),1.-t); s=clamp(s*1.25-.02,0.,1.)*e.x*e.y; o=vec4(uBg*(1.-s*uK),1.); }`;
  function prog(v, f) { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}; return { p, u: n => n in u ? u[n] : u[n] = gl.getUniformLocation(p, n) }; }
  const pMain = prog(VS, FS), pLine = prog(LV, LF), pPick = prog(PV, PF), pGround = prog(GV, GF);

  /* ── buffers ── */
  const buffer = (t, d) => { const b = gl.createBuffer(); gl.bindBuffer(t, b); gl.bufferData(t, d, gl.STATIC_DRAW); return b; };
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  buffer(gl.ARRAY_BUFFER, P); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
  buffer(gl.ARRAY_BUFFER, NA); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.BYTE, true, 0, 0);
  buffer(gl.ARRAY_BUFFER, ID); gl.enableVertexAttribArray(2); gl.vertexAttribIPointer(2, 2, gl.UNSIGNED_SHORT, 0, 0);
  buffer(gl.ELEMENT_ARRAY_BUFFER, IX);
  const lvao = gl.createVertexArray(); gl.bindVertexArray(lvao);
  buffer(gl.ARRAY_BUFFER, LP); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
  buffer(gl.ARRAY_BUFFER, LD); gl.enableVertexAttribArray(2); gl.vertexAttribIPointer(2, 2, gl.UNSIGNED_SHORT, 0, 0);
  const gvao = gl.createVertexArray(); gl.bindVertexArray(gvao);
  buffer(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1])); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
  const tex = (u, fmt, w, h, f, t, d, filt) => { const x = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, x); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, fmt, w, h, 0, f, t, d); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filt], [gl.TEXTURE_MAG_FILTER, filt], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return x; };
  const S = new Float32Array(N * TW * 4); tex(0, gl.RGBA32F, TW, N, gl.RGBA, gl.FLOAT, S, gl.NEAREST);
  const G = info.ground; tex(1, gl.R8, G.w, G.h, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array(buf, G.at, G.w * G.h), gl.LINEAR);
  const MU = new Float32Array(96 * 4); mats.forEach((m, i) => MU.set(m, i * 8));
  const pickTex = tex(2, gl.RGBA8, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, null, gl.NEAREST), fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, pickTex, 0);
  const rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, 1, 1); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb); gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  /* ── suspension: 2D rigid motions [cos, sin, tx, ty] ── */
  const K = window.Kin, Q = K.P, turn = (a, from, to) => { const c = Math.cos(a), s = Math.sin(a); return [c, s, to[0] - c * from[0] + s * from[1], to[1] - s * from[0] - c * from[1]]; };
  const mul = (A, B) => [A[0] * B[0] - A[1] * B[1], A[1] * B[0] + A[0] * B[1], A[0] * B[2] - A[1] * B[3] + A[2], A[1] * B[2] + A[0] * B[3] + A[3]];
  const ang = (p, q) => Math.atan2(q[1] - p[1], q[0] - p[0]), HA = 64.5 * Math.PI / 180; let T = {}, now = null;
  function rig(stroke, fork, air) {
    const r = K.at(Math.max(0, Math.min(60, stroke))), low = [1, 0, -Math.cos(HA) * fork, Math.sin(HA) * fork], fa = [Q.FAX[0] + low[2], Q.FAX[1] + low[3]];
    const th = -Math.atan2(fa[1] - r.ax[1], fa[0] - r.ax[0]), c = Math.cos(th), s = Math.sin(th), mx = (fa[0] + r.ax[0]) / 2, my = (fa[1] + r.ax[1]) / 2;
    const F = [c, s, 189.35 - c * mx + s * my, 35 + air - s * mx - c * my], sh = ang(Q.D, r.e) - ang(Q.D, Q.E);
    T = { frame: F, chain: mul(F, turn(ang(Q.MP, r.h) - ang(Q.MP, Q.H), Q.MP, Q.MP)), stay: mul(F, turn(r.da, Q.H, r.h)), rocker: mul(F, turn(r.ra, Q.R0, Q.R0)), damper: mul(F, turn(sh, Q.D, Q.D)), can: mul(F, turn(sh, Q.E, r.e)), low: mul(F, low) };
    now = r; return r;
  }
  const move = (g, p) => { const t = T[g]; return [t[0] * p[0] - t[1] * p[1] + t[2], t[1] * p[0] + t[0] * p[1] + t[3], p[2] || 0]; };

  /* ── exploding: where each piece goes when the bike comes apart (mm) ── */
  for (const o of inst) {
    const top = o.name.split('/')[0], f = o.file, sz = Math.sign(o.mid[2]) || 1, far = Math.abs(o.mid[2]); let e = [0, 0, 0];
    if (/^WheelFront/.test(top)) e = [330, -40, /Rotor/.test(f) ? -90 : 0]; else if (/^Fork-/.test(top)) e = f === 'FrontAxle' ? [330, -40, -230] : /Lowers|Wiper/.test(f) ? [190, -10, 0] : [120, 90, 0];
    else if (/^Cockpit/.test(top)) e = /BrakeHose/.test(f) ? [120, 230, 0] : /Headset/.test(f) ? [40, 130, 0] : /Grips/.test(f) ? [60, 270, 0] : [60, 270, sz * (far > 60 ? 70 : 0)];
    else if (/^Seat-/.test(top)) e = f === 'Saddle' || f === 'SaddleClamp' ? [-90, 260, 0] : f === 'SeatClamp' ? [-30, 60, 0] : [-55, 160, 0];
    else if (/^WheelRear/.test(top)) e = [-330, -40, /Rotor|HubEndCap_Left/.test(f) ? -90 : /RearAxle/.test(f) ? -240 : 0]; else if (/^Freehub/.test(top)) e = [-330, -40, 130];
    else if (/^Derailleur|^Hanger-|HangerScrew|DerailleurBolt/.test(o.name) || /HangerScrew|DerailleurBolt/.test(f)) e = [-210, -190, 190];
    else if (/^Caliper/.test(top)) e = o.mid[0] > 0 ? [250, 90, -150] : [-190, 120, -170]; else if (/^Seatstay/.test(top)) e = [-150, 110, 0]; else if (/^Chainstay/.test(top)) e = [-140, -40, 0];
    else if (/^Rocker/.test(top)) e = [-70, 170, 0]; else if (/^Hardware_Rocker/.test(top)) e = [-70, 170, sz * 90]; else if (/^Shock_AirCan/.test(top)) e = [90, 90, 0]; else if (/^Shock_Damper/.test(top)) e = [60, 10, 0];
    else if (/^Hardware_Dropout/.test(top)) e = [-150, 0, sz * 110]; else if (/RockerBolt/.test(f)) e = [0, 0, sz * 190]; else if (/RockerPivotSleeve/.test(f)) e = [0, 0, sz * 150]; else if (/^Bearing_20/.test(f)) e = [0, 0, sz * 110];
    else if (/MainPivotAxle/.test(f)) e = [0, 0, -190]; else if (/PivotEndBolt/.test(f)) e = [0, 0, 170]; else if (/^Bearing_15x28/.test(f)) e = [0, 0, sz * 90]; else if (/SeatClampBolt|SeatClampNut/.test(f)) e = [-30, 60, sz * 50];
    else if (/CrankRight/.test(f)) e = [40, -190, 230]; else if (/Chainring/.test(f)) e = [40, -190, 150]; else if (/CrankLeft|CrankBolt/.test(f)) e = [40, -190, f === 'CrankBolt' ? -330 : -230]; else if (/^Pedal/.test(top)) e = [40, -190, sz * 340]; else if (/ShockBolt|ShockNut/.test(f)) e = [0, 0, sz * 110]; else if (/BottleBolt/.test(f)) e = [40, 60, 0];
    o.far = e; o.hide = !!o.flex || /HousingClip|HoseClip|Ferrule|CableEndCap|Banjo|Grommet/.test(f);
    /* only the rocker pivot, along its own axis */
    o.pivot = /RockerBolt/.test(f) ? sz * 92 : /RockerPivotSleeve/.test(f) ? sz * 62 : /^Bearing_20/.test(f) ? sz * 34 : 0;
  }

  /* ── camera and frame ── */
  const cam = { target: [190, 180, 0], yaw: .5, pitch: .1, w: 2000, h: 1150, box: [0, 0, 1, 1] }, look = { bg: [.95, .95, .95], ink: [.07, .07, .08], red: 0, shadow: .6, fade: [-2, -1, -2, -1] };
  const FOV = 15 * Math.PI / 180; let V = new Float32Array(16), PM = new Float32Array(16), CW = 1, CH = 1, dpr = 1, cap = 1, eye = [0, 0, 0];
  const ghost = new Float32Array(N), show = new Float32Array(N).fill(1), glow = new Float32Array(N); let ex = 0, exPivot = 0;
  function size() { const w = canvas.clientWidth, h = canvas.clientHeight; dpr = Math.min(devicePixelRatio || 1, 2) * cap; const a = Math.round(w * dpr), b = Math.round(h * dpr); if (canvas.width !== a || canvas.height !== b) { canvas.width = a; canvas.height = b; } CW = w; CH = h; }
  function camera() {
    const [x0, y0, x1, y1] = cam.box, bw = (x1 - x0) * CW, bh = (y1 - y0) * CH, t = Math.tan(FOV / 2), mm = Math.max(cam.w / bw, cam.h / bh);   // mm per css pixel at the target
    const dist = mm * CH / 2 / t, cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch), z = [sy * cp, sp, cy * cp], x = [cy, 0, -sy], y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
    eye = cam.target.map((c, i) => c + z[i] * dist); const dt = v => -(v[0] * eye[0] + v[1] * eye[1] + v[2] * eye[2]);
    V.set([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, dt(x), dt(y), dt(z), 1]);
    const n = Math.max(20, dist - 1900), f = dist + 2600, ar = CW / CH, ox = (x0 + x1) - 1, oy = 1 - (y0 + y1);
    PM.set([1 / (t * ar), 0, 0, 0, 0, 1 / t, 0, 0, -ox, -oy, -(f + n) / (f - n), -1, 0, 0, -2 * f * n / (f - n), 0]);
  }
  function states() {
    for (let i = 0; i < N; i++) {
      const o = inst[i], a = T[o.group], k = i * TW * 4, e = o.far;
      S[k] = a[0]; S[k + 1] = a[1]; S[k + 2] = a[2]; S[k + 3] = a[3]; S[k + 4] = e[0] * ex; S[k + 5] = e[1] * ex; S[k + 6] = e[2] * ex + o.pivot * exPivot; S[k + 7] = ghost[i];
      const f = o.flex; if (f) { const b = T[f[1]]; S[k + 8] = f[2]; S[k + 9] = f[3]; S[k + 10] = f[4]; S[k + 11] = 1 / (f[5] - f[4]); S[k + 12] = b[0]; S[k + 13] = b[1]; S[k + 14] = b[2]; S[k + 15] = b[3]; } else S[k + 11] = 0;
      S[k + 16] = show[i] * (o.hide ? Math.max(0, 1 - ex * 5) : 1); S[k + 17] = glow[i]; S[k + 19] = f && f[0] === 'stay' ? 1 : 0;
    }
    gl.activeTexture(gl.TEXTURE0); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, TW, N, gl.RGBA, gl.FLOAT, S);
  }
  const use = (p, pm) => { gl.useProgram(p.p); gl.uniform1i(p.u('uS'), 0); gl.uniformMatrix4fv(p.u('uV'), false, V); gl.uniformMatrix4fv(p.u('uP'), false, pm); gl.uniform2f(p.u('uVp'), dpr, canvas.height); };
  function draw() {
    size(); camera(); states(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(...look.bg, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (look.shadow > .01 && eye[1] > -330) { gl.disable(gl.DEPTH_TEST); use(pGround, PM); gl.uniform1i(pGround.u('uG'), 1); gl.uniform3fv(pGround.u('uBg'), look.bg); gl.uniform1f(pGround.u('uK'), look.shadow * (1 - Math.min(1, ex * 1.6))); gl.uniform4f(pGround.u('uB'), G.x0, G.x1, G.z0, G.z1); gl.bindVertexArray(gvao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1, 1);
    use(pMain, PM); gl.uniform4fv(pMain.u('uM'), MU); gl.uniform3fv(pMain.u('uBg'), look.bg); gl.uniform3fv(pMain.u('uInk'), look.ink); gl.uniform1f(pMain.u('uRed'), look.red); gl.uniform4fv(pMain.u('uFade'), look.fade.map((v, k) => v * (k < 2 ? canvas.width : canvas.height)));
    gl.bindVertexArray(vao); gl.drawElements(gl.TRIANGLES, ni, gl.UNSIGNED_INT, 0); gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); use(pLine, PM); gl.uniform3fv(pLine.u('uInk'), look.ink); gl.uniform4fv(pLine.u('uFade'), look.fade.map((v, k) => v * (k < 2 ? canvas.width : canvas.height))); gl.bindVertexArray(lvao); gl.drawArrays(gl.LINES, 0, l0); gl.depthMask(true); gl.disable(gl.BLEND); gl.bindVertexArray(null);
  }
  function pick(x, y) {                                    // css pixels -> piece under the pointer
    const m = new Float32Array(PM), sx = CW, sy = CH, cx = 1 - 2 * (x + .5) / CW, cy = 2 * (y + .5) / CH - 1; for (let c = 0; c < 4; c++) { m[c * 4] = (PM[c * 4] + cx * PM[c * 4 + 3]) * sx; m[c * 4 + 1] = (PM[c * 4 + 1] + cy * PM[c * 4 + 3]) * sy; }
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, 1, 1); gl.clearColor(0, 0, 0, 0); gl.enable(gl.DEPTH_TEST); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); use(pPick, m); gl.bindVertexArray(vao); gl.drawElements(gl.TRIANGLES, ni, gl.UNSIGNED_INT, 0); gl.bindVertexArray(null);
    const o = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, o); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return o[0] + o[1] * 256 - 1;
  }
  function project(p) { const v = [0, 1, 2, 3].map(r => V[r] * p[0] + V[4 + r] * p[1] + V[8 + r] * p[2] + V[12 + r]), c = [0, 1, 3].map(r => PM[r] * v[0] + PM[4 + r] * v[1] + PM[8 + r] * v[2] + PM[12 + r] * v[3]); return [(c[0] / c[2] * .5 + .5) * CW, (.5 - c[1] / c[2] * .5) * CH]; }
  rig(0, 0, 0);
  return { inst, cam, look, ghost, show, glow, rig, move, draw, pick, project, count: { parts: info.inst.length, triangles: ni / 3 }, set explode(v) { ex = v; }, get explode() { return ex; }, set pivot(v) { exPivot = v; }, get now() { return now; }, set sharp(v) { cap = v; }, get sharp() { return cap; } };
};
