/*
 * Reusable CAD viewer (Three.js). Expects a GLB whose instance nodes carry extras.pn (part number)
 * and whose names start with a three-character occurrence id used to look up explode offsets.
 */
import * as THREE from "three";
import { OrbitControls } from "../vendor/OrbitControls.js";
import { GLTFLoader } from "../vendor/GLTFLoader.js";

const VIEWS = {
  iso: [0.55, 0.36, 0.9],
  front: [0, 0, 1],
  side: [1, 0, 0],
  top: [0, 1, 0.0001],
};
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const models = new Map();
const loadModel = (src) => {
  if (!models.has(src)) models.set(src, new GLTFLoader().loadAsync(src).catch((e) => { models.delete(src); throw e; }));
  return models.get(src);
};

export function webglAvailable() {
  try {
    const c = document.createElement("canvas");
    return !!(window.WebGL2RenderingContext && c.getContext("webgl2"));
  } catch { return false; }
}

/* Neutral photo-studio environment: soft grey surround with three light panels. */
function studio(renderer) {
  const s = new THREE.Scene();
  const add = (geo, v, side = THREE.DoubleSide) => {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(v, v, v), side }));
    s.add(m); return m;
  };
  add(new THREE.SphereGeometry(20, 32, 16), 0.62, THREE.BackSide);
  const floor = add(new THREE.CircleGeometry(19, 32), 0.42); floor.rotation.x = -Math.PI / 2; floor.position.y = -6;
  const panel = (w, h, v, x, y, z) => { const p = add(new THREE.PlaneGeometry(w, h), v); p.position.set(x, y, z); p.lookAt(0, 0, 0); };
  panel(12, 8, 5, -7, 11, 8); panel(3, 14, 4, 13, 4, 4); panel(14, 2.5, 4.5, 0, 9, -11); panel(2, 12, 2.5, -14, 1, 2);
  const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(s, 0.015).texture;
  g.dispose(); return t;
}

export class ModelViewer {
  /** @param {HTMLElement} host  @param {{src:string, explode?:object, only?:string, pose?:string, onSelect?:Function, label?:string}} o */
  constructor(host, o) {
    this.host = host; this.o = o; this.explodeT = 0; this.selected = null; this.isolated = false;
    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" }));
    r.setPixelRatio(Math.min(devicePixelRatio, 2));
    r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 0.95;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.VSMShadowMap;
    this.canvas = r.domElement;
    Object.assign(this.canvas, { tabIndex: 0 });
    this.canvas.setAttribute("role", "img");
    this.canvas.setAttribute("aria-label", o.label || "Interactive 3D model. Arrow keys rotate, plus and minus zoom.");
    host.append(this.canvas);

    this.scene = new THREE.Scene();
    this.scene.environment = studio(r);
    this.camera = new THREE.PerspectiveCamera(26, 1, 0.1, 400);
    const c = (this.controls = new OrbitControls(this.camera, this.canvas));
    c.enableDamping = !calm.matches; c.dampingFactor = 0.08; c.screenSpacePanning = true; c.enableZoom = false;
    c.zoomSpeed = 0.8; c.rotateSpeed = 0.8;
    c.addEventListener("change", () => this.invalidate());
    c.addEventListener("start", () => { this.tween = null; });

    const k = (this.key = new THREE.DirectionalLight(0xffffff, 1.5));
    k.castShadow = true; k.shadow.mapSize.set(1024, 1024); k.shadow.radius = 14; k.shadow.blurSamples = 20; k.shadow.bias = -0.0003; k.shadow.normalBias = 0.02;
    this.scene.add(k, k.target);
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.ShadowMaterial({ opacity: 0.16 }));
    this.floor.rotation.x = -Math.PI / 2; this.floor.receiveShadow = true; this.scene.add(this.floor);
    this.ghost = new THREE.MeshStandardMaterial({ color: 0x9aa4b0, transparent: true, opacity: 0.13, depthWrite: false, roughness: 0.6 });

    this.abort = new AbortController();
    this.bindInput(this.abort.signal);
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(host);
    this.loop = this.loop.bind(this);
  }

  async load() {
    const gltf = await loadModel(this.o.src);
    if (this.dead) return;
    const root = gltf.scene.clone(true);
    this.instances = [];
    root.traverse((n) => {
      if (!n.userData?.pn) return;
      const mesh = n.children[0];
      this.instances.push({ node: n, mesh, pn: n.userData.pn, id: n.name.slice(0, 3), base: n.position.clone(), mat: mesh.material });
      mesh.castShadow = true; mesh.receiveShadow = true;
    });
    // glTF root is in metres; show at 1 unit = 100 mm for comfortable depth precision.
    root.traverse((n) => { if (n.name === "CJF-001" || n.userData?.assemblyRoot) n.scale.setScalar(0.01); });
    if (this.o.only) {
      const keep = this.instances.find((i) => i.pn === this.o.only);
      this.instances.forEach((i) => { if (i !== keep) i.node.removeFromParent(); });
      this.instances = [keep]; keep.base.set(0, 0, 0); keep.node.position.set(0, 0, 0);
      if (this.o.pose === "part") keep.node.quaternion.identity();
    }
    this.root = root; this.scene.add(root);
    this.resize(); this.setView("iso", false); this.placeFloor();
    this.ready = true; this.invalidate();
    return this;
  }

  /* --- camera ----------------------------------------------------------- */
  points() {
    const out = [], v = new THREE.Vector3();
    this.root.updateMatrixWorld(true);
    for (const i of this.instances) {
      if (!i.node.visible) continue;
      const g = i.mesh.geometry; if (!g.boundingBox) g.computeBoundingBox();
      const { min, max } = g.boundingBox;
      for (let k = 0; k < 8; k++) out.push(v.set(k & 1 ? max.x : min.x, k & 2 ? max.y : min.y, k & 4 ? max.z : min.z).applyMatrix4(i.mesh.matrixWorld).clone());
    }
    return out;
  }
  fit(dir) {
    const pts = this.points(), box = new THREE.Box3().setFromPoints(pts), c = box.getCenter(new THREE.Vector3());
    const d = new THREE.Vector3(...dir).normalize();
    const cam = new THREE.Object3D(); cam.up.set(0, 1, 0);
    const m = new THREE.Matrix4().lookAt(d, new THREE.Vector3(), cam.up), x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3();
    m.extractBasis(x, y, z);
    const ty = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)), tx = ty * this.camera.aspect, margin = 1.14;
    let dist = 1; const t = c.clone();
    for (let n = 0; n < 5; n++) {
      const q = pts.map((p) => { const e = p.clone().sub(t); return [e.dot(x), e.dot(y), e.dot(z)]; });
      dist = Math.max(...q.map(([a, b, e]) => Math.max(Math.abs(a) / tx, Math.abs(b) / ty) * margin + e));
      const px = q.map(([a, , e]) => a / (dist - e)), py = q.map(([, b, e]) => b / (dist - e));
      t.addScaledVector(x, ((Math.max(...px) + Math.min(...px)) / 2) * dist).addScaledVector(y, ((Math.max(...py) + Math.min(...py)) / 2) * dist);
    }
    return { d, dist, t };
  }
  setView(name, animate = true) {
    this.view = name;
    const { d, dist, t } = this.fit(VIEWS[name]);
    this.controls.minDistance = dist * 0.08; this.controls.maxDistance = dist * 3;
    this.moveTo(d, dist, t, animate);
  }
  reframe() { // keep the current direction, refit the distance
    const d = this.camera.position.clone().sub(this.controls.target).normalize(), f = this.fit(d.toArray());
    this.controls.maxDistance = f.dist * 3; this.moveTo(f.d, f.dist, f.t, true);
  }
  moveTo(d, dist, t, animate) {
    if (!animate || calm.matches) {
      this.tween = null; this.controls.target.copy(t); this.camera.position.copy(t).addScaledVector(d, dist); this.controls.update(); return this.invalidate();
    }
    const rel = this.camera.position.clone().sub(this.controls.target);
    this.tween = { s: performance.now(), a: new THREE.Spherical().setFromVector3(rel), b: new THREE.Spherical().setFromVector3(d.clone().multiplyScalar(dist)), ta: this.controls.target.clone(), tb: t };
    let dt = this.tween.b.theta - this.tween.a.theta; if (dt > Math.PI) dt -= 2 * Math.PI; if (dt < -Math.PI) dt += 2 * Math.PI;
    this.tween.b.theta = this.tween.a.theta + dt; this.invalidate();
  }
  orbit(dx, dy) {
    const s = new THREE.Spherical().setFromVector3(this.camera.position.clone().sub(this.controls.target));
    s.theta += dx; s.phi = THREE.MathUtils.clamp(s.phi + dy, 0.02, Math.PI - 0.02);
    this.camera.position.setFromSpherical(s).add(this.controls.target); this.controls.update(); this.invalidate();
  }
  zoom(f) {
    const v = this.camera.position.clone().sub(this.controls.target);
    v.setLength(THREE.MathUtils.clamp(v.length() * f, this.controls.minDistance, this.controls.maxDistance));
    this.camera.position.copy(this.controls.target).add(v); this.controls.update(); this.invalidate();
  }

  /* --- state ------------------------------------------------------------ */
  setExplode(t) {
    this.explodeT = t;
    for (const i of this.instances) {
      const o = this.o.explode?.[i.id] || [0, 0, 0];
      i.node.position.set(i.base.x + o[0] * t, i.base.y + o[1] * t, i.base.z + o[2] * t);
    }
    this.placeFloor(); this.invalidate();
  }
  placeFloor() {
    const b = new THREE.Box3().setFromPoints(this.points()), c = b.getCenter(new THREE.Vector3()), r = b.getSize(new THREE.Vector3()).length() / 2;
    this.floor.position.y = b.min.y - 0.002 * r;
    this.key.position.set(c.x - r * 0.7, c.y + r * 2.4, c.z + r * 1.1); this.key.target.position.copy(c);
    const s = this.key.shadow.camera; s.left = s.bottom = -r * 1.5; s.right = s.top = r * 1.5; s.near = 0.1; s.far = r * 6; s.updateProjectionMatrix();
  }
  select(pn, { isolate = this.isolated && !!pn, notify = true } = {}) {
    this.selected = pn; this.isolated = !!pn && isolate;
    for (const i of this.instances) {
      const on = !pn || i.pn === pn;
      i.node.visible = on || !this.isolated;
      i.mesh.material = on ? i.mat : this.ghost;
      i.mesh.castShadow = on; i.mesh.renderOrder = on ? 0 : 1;
    }
    this.placeFloor(); this.invalidate();
    if (notify) this.o.onSelect?.(pn, this.isolated);
  }
  reset() { this.select(null); this.setExplode(0); this.setView("iso"); }

  /* --- input ------------------------------------------------------------ */
  bindInput(signal) {
    const el = this.canvas, ray = new THREE.Raycaster(), m = new THREE.Vector2(); let down = null;
    const hit = (e) => {
      if (!this.ready) return null;
      const b = el.getBoundingClientRect(); m.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1);
      ray.setFromCamera(m, this.camera);
      const h = ray.intersectObjects(this.instances.filter((i) => i.node.visible).map((i) => i.mesh), false)[0];
      return h ? this.instances.find((i) => i.mesh === h.object).pn : null;
    };
    // The wheel scrolls the page until the viewer has been clicked or focused.
    const active = (v) => { this.controls.enableZoom = v; };
    el.addEventListener("pointerdown", (e) => { down = [e.clientX, e.clientY]; active(true); }, { signal });
    el.addEventListener("pointerup", (e) => {
      if (this.o.only || !down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return (down = null);
      down = null; const pn = hit(e); this.select(pn === this.selected ? null : pn);
    }, { signal });
    el.addEventListener("pointermove", (e) => { if (!e.buttons && e.pointerType === "mouse" && !this.o.only) el.style.cursor = hit(e) ? "pointer" : "grab"; }, { signal });
    el.addEventListener("pointerleave", () => { if (document.activeElement !== el) active(false); }, { signal });
    el.addEventListener("blur", () => active(false), { signal });
    el.addEventListener("keydown", (e) => {
      const s = 0.12, k = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[e.key];
      if (k) { this.orbit(...k); e.preventDefault(); } else if (e.key === "+" || e.key === "=") this.zoom(0.85); else if (e.key === "-") this.zoom(1.18);
      else if (e.key === "Escape" && this.selected) { this.select(null); e.preventDefault(); }
    }, { signal });
  }

  /* --- rendering: only when something changed ---------------------------- */
  invalidate() { if (!this.raf && !this.dead) this.raf = requestAnimationFrame(this.loop); }
  loop(now) {
    this.raf = 0; let again = false;
    const w = this.tween;
    if (w) {
      const p = Math.min(1, Math.max(0, (now - w.s) / 700)), e = 1 - Math.pow(1 - p, 3), L = THREE.MathUtils.lerp;
      this.controls.target.lerpVectors(w.ta, w.tb, e);
      this.camera.position.setFromSpherical(new THREE.Spherical(L(w.a.radius, w.b.radius, e), L(w.a.phi, w.b.phi, e), L(w.a.theta, w.b.theta, e))).add(this.controls.target);
      if (p < 1) again = true; else this.tween = null;
    }
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    if (again) this.invalidate();
  }
  resize() {
    const w = this.host.clientWidth, h = this.host.clientHeight; if (!w || !h) return;
    const was = this.camera.aspect;
    this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    if (this.ready && Math.abs(was - w / h) > 0.02) this.reframe(); else this.invalidate();
  }
  dispose() {
    this.dead = true; cancelAnimationFrame(this.raf); this.abort.abort(); this.ro.disconnect(); this.controls.dispose();
    this.scene.environment?.dispose(); this.renderer.dispose(); this.renderer.forceContextLoss(); this.canvas.remove();
  }
}
