/* Wires a project page to its project.js data: viewer, component gallery, BOM, drawings, video. Reusable by any project page. */
import { wireDialog } from "./site.js";
import { sheetViewer } from "./sheet-viewer.js";

export function initCaseStudy(project) {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const comps = project.components, byPn = new Map(comps.map((c, i) => [c.pn, { ...c, item: String(i + 1).padStart(2, "0") }]));
  const total = comps.reduce((n, c) => n + c.qty, 0);
  const openSheet = sheetViewer($("#sheet-dialog"), project.drawings.sheets);
  const img = (pn) => `img/components/${pn}.webp`;
  const dl = project.downloads || {}, pub = !!dl.cadPublic, size = (p) => dl.sizes?.[p];
  const fmt = (b) => (!b ? "" : b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
  const cadFile = (pn) => (pub ? dl.parts?.[pn] : null);

  /* --- gallery --- */
  $("#component-grid").innerHTML = [...byPn.values()].map((c) => `
    <article class="comp">
      <button class="comp-view" data-part="${c.pn}" aria-haspopup="dialog" aria-label="View ${c.name} in 3D"><img src="${img(c.pn)}" width="1200" height="900" loading="lazy" decoding="async" alt="${c.name}, rendered from CAD"></button>
      <div class="comp-meta"><span><b>${c.name}</b><br><span class="mono">${c.pn}</span></span><span class="qty">Qty ${c.qty}</span></div>
      <div class="comp-act"><button data-part="${c.pn}" aria-haspopup="dialog">View in 3D</button><button data-sheet="${c.sheet - 1}" aria-haspopup="dialog" aria-label="View the ${c.name} drawing">Drawing</button>${cadFile(c.pn) ? `<a href="${cadFile(c.pn)}" download aria-label="Download ${c.name} as a SOLIDWORKS part, ${fmt(size(cadFile(c.pn)))}">SLDPRT <span>${fmt(size(cadFile(c.pn)))}</span></a>` : ""}</div>
    </article>`).join("");

  /* --- downloads --- */
  const fileRow = (label, sub, path, kind) => `<tr><td><b>${label}</b>${sub ? `<span class="mono">${sub}</span>` : ""}</td><td class="fmt">${kind}</td><td class="size">${fmt(size(path))}</td><td><a class="link" href="${path}" download aria-label="Download ${label} (${kind}, ${fmt(size(path))})">Download</a></td></tr>`;
  const group = (t) => `<tr class="group"><th colspan="4" scope="rowgroup">${t}</th></tr>`;
  const dlBody = $("#file-body");
  if (dlBody) {
    dlBody.innerHTML = (pub ? group("CAD files") + fileRow("All SOLIDWORKS parts", `${comps.length} files`, dl.partsZip, "ZIP") + fileRow("Complete assembly", project.id, dl.step, "STEP")
        + group("SOLIDWORKS parts") + [...byPn.values()].map((c) => fileRow(c.name, c.pn, dl.parts[c.pn], "SLDPRT")).join("") : "")
      + group("Engineering drawings") + fileRow("Drawing package", `${project.drawings.sheets.length} sheets`, project.drawings.package, "PDF")
      + project.drawings.sheets.map((d) => fileRow(d.name, d.pn, d.pdf, "PDF")).join("");
    $("#downloads-intro").textContent = pub
      ? "Native SOLIDWORKS parts, the assembly as STEP, and the drawings as PDF. The STEP file opens in most CAD programs."
      : `The drawings as PDF, one file per sheet or all ${project.drawings.sheets.length} sheets together.`;
  }

  /* --- bill of materials --- */
  $("#bom-body").innerHTML = [...byPn.values()].map((c) => `
    <tr data-part="${c.pn}"><td class="mono">${c.item}</td><td class="mono pn">${c.pn}</td><td class="nm"><button data-part="${c.pn}" aria-haspopup="dialog">${c.name}</button></td>
    <td class="mat">${c.material}</td><td class="n">${c.qty}</td><td class="act"><button data-locate="${c.pn}" aria-label="Show ${c.name} in the 3D assembly">Show in 3D</button></td></tr>`).join("");
  $("#bom-foot").innerHTML = `<tr><td></td><td></td><td>${comps.length} unique components</td><td></td><td class="n">${total} installed</td><td></td></tr>`;

  /* --- drawings --- */
  $("#sheet-grid").innerHTML = project.drawings.sheets.map((d, i) => `
    <li class="sheet"><button data-sheet="${i}" aria-haspopup="dialog" aria-label="Open drawing ${d.pn}, ${d.name}"><span class="paper"><img src="${i ? d.thumb : d.image}" loading="lazy" decoding="async" alt=""></span></button>
    <div class="sheet-meta"><div><b>${d.name}</b><span class="mono">${d.pn}</span></div><a href="${d.pdf}" download aria-label="Download ${d.name} drawing as PDF">PDF</a></div></li>`).join("") + `
    <li class="sheet-all"><h3>Complete drawing package</h3><p>All ${project.drawings.sheets.length} sheets in one PDF.</p><a class="btn btn-line btn-sm" href="${project.drawings.package}" download>Download package</a></li>`;

  /* --- assembly viewer, created when it scrolls near --- */
  const box = $("#viewer"), stage = $(".stage", box), list = $(".parts", box); let viewer = null, pending = null;
  list.innerHTML = [...byPn.values()].map((c) => `<button data-pick="${c.pn}" aria-pressed="false"><span class="mono">${c.item}</span><b>${c.name}</b><i>×${c.qty}</i><small>${c.pn}</small></button>`).join("");
  const name = $("[data-r-name]", box), meta = $("[data-r-meta]", box), iso = $("[data-isolate]", box), slider = $("#explode"), pct = $("#explode-out");
  const onSelect = (pn, isolated) => {
    const c = byPn.get(pn);
    name.textContent = c ? c.name : project.title; meta.textContent = c ? `${c.pn}, ${c.qty} installed` : `${project.id}, ${comps.length} components, ${total} installed`;
    iso.disabled = !c; iso.setAttribute("aria-pressed", String(!!isolated)); $("[data-detail]", box).disabled = !c;
    $$("[data-pick]", list).forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.pick === pn)));
  };
  const fallback = (msg) => { $(".stage-note", stage).textContent = msg; box.classList.add("no-gl"); $$(".controls button, .controls input, .zoomers button, [data-pick]", box).forEach((b) => (b.disabled = true)); };
  const start = () => (pending ??= (async () => {
    try {
      const { ModelViewer, webglAvailable } = await import("./viewer.js");
      if (!webglAvailable()) return fallback("Interactive 3D needs WebGL, which this browser does not provide. Showing a still render.");
      viewer = new ModelViewer(stage, { src: project.model.src, explode: project.model.explode, onSelect, label: `Interactive 3D model of ${project.title}. Arrow keys rotate, plus and minus zoom, Escape clears the selection.` });
      await viewer.load(); stage.classList.add("ready"); $(".stage-note", stage).textContent = "Drag to rotate, right-drag to pan, click then scroll to zoom. Select a part to identify it.";
      if (matchMedia("(pointer: coarse)").matches) $(".stage-note", stage).textContent = "One finger rotates, two fingers pan and zoom. Tap a part to identify it.";
      window.__viewer = viewer;
    } catch (e) { console.warn("3D viewer unavailable:", e); viewer?.dispose(); viewer = null; fallback("The 3D model could not be loaded. Showing a still render."); }
  })());
  new IntersectionObserver((e, o) => { if (e.some((x) => x.isIntersecting)) { o.disconnect(); start(); } }, { rootMargin: "500px" }).observe(box);
  const setExplode = (v) => { slider.value = v; pct.textContent = `${v}%`; viewer?.setExplode(v / 100); };
  slider.addEventListener("input", () => setExplode(+slider.value)); slider.addEventListener("change", () => viewer?.reframe());
  box.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b || !viewer) return; const d = b.dataset;
    if (d.pick) { viewer.select(viewer.selected === d.pick ? null : d.pick); if (viewer.isolated) viewer.reframe(); }
    else if (d.view) viewer.setView(d.view);
    else if ("isolate" in d) { viewer.select(viewer.selected, { isolate: !viewer.isolated }); viewer.reframe(); }
    else if ("detail" in d) openPart(viewer.selected);
    else if ("zoom" in d) viewer.zoom(+d.zoom);
    else if ("assemble" in d) { setExplode(0); viewer.reframe(); }
    else if ("reset" in d) { setExplode(0); viewer.reset(); }
    else if ("fs" in d) document.fullscreenElement ? document.exitFullscreen() : box.requestFullscreen?.().catch(() => {});
  });
  if (!box.requestFullscreen) $("[data-fs]", box).hidden = true;
  const locate = async (pn) => { $("#model").scrollIntoView(); await start(); viewer?.select(pn); };

  /* --- component detail dialog --- */
  const dlg = wireDialog($("#part-dialog")), dStage = $(".stage", dlg), info = $("[data-body]", dlg); let mini = null, cur = null;
  const order = comps.map((c) => c.pn);
  async function openPart(pn) {
    const c = byPn.get(pn), d = project.drawings.sheets[c.sheet - 1]; cur = pn;
    if (document.fullscreenElement) await document.exitFullscreen();
    mini?.dispose(); mini = null; dStage.classList.remove("ready"); const still = $("img", dStage); still.src = img(pn); still.alt = `${c.name}, rendered from CAD`;
    info.innerHTML = `<p class="mono" style="color:var(--muted)">${c.pn}</p><h2 id="part-title">${c.name}</h2><p class="role">${c.role}</p>
      <dl class="spec"><div><dt>Installed quantity</dt><dd>${c.qty}</dd></div><div><dt>Material</dt><dd>${c.material}</dd></div>${c.specs.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>
      ${c.note ? `<p class="note">${c.note}</p>` : ""}
      <div class="draw"><button data-sheet="${c.sheet - 1}" aria-label="Open drawing ${c.pn}"><img src="${d.thumb}" alt="Drawing ${c.pn}, ${c.name}"></button></div>
      <div class="links"><a class="link" href="${d.pdf}" download>Download drawing (PDF)</a>${cadFile(pn) ? `<a class="link" href="${cadFile(pn)}" download>Download SOLIDWORKS part (${fmt(size(cadFile(pn)))})</a>` : ""}<button class="link" style="text-decoration-line:underline" data-locate="${c.pn}">Show in assembly</button></div>`;
    $(".info", dlg).scrollTop = 0; if (!dlg.open) dlg.showModal();
    try {
      const { ModelViewer, webglAvailable } = await import("./viewer.js"); if (cur !== pn || !dlg.open || !webglAvailable()) return;
      const m = (mini = new ModelViewer(dStage, { src: project.model.src, only: pn, pose: c.pose, label: `Interactive 3D model of ${c.name}` }));
      await m.load(); if (mini === m) dStage.classList.add("ready");
    } catch (e) { console.warn("Part viewer unavailable:", e); }
  }
  dlg.addEventListener("close", () => { mini?.dispose(); mini = null; cur = null; dStage.classList.remove("ready"); });
  const step = (n) => openPart(order[(order.indexOf(cur) + n + order.length) % order.length]);
  $("[data-prev]", dlg).onclick = () => step(-1); $("[data-next]", dlg).onclick = () => step(1);
  $$("[data-zoom]", dlg).forEach((b) => (b.onclick = () => mini?.zoom(+b.dataset.zoom)));
  $$("[data-pv]", dlg).forEach((b) => (b.onclick = () => mini?.setView(b.dataset.pv)));
  $("[data-pv-reset]", dlg).onclick = () => mini?.reset();
  const pfs = $("[data-pv-fs]", dlg);
  if (!dStage.requestFullscreen) pfs.hidden = true;
  pfs.onclick = () => (document.fullscreenElement ? document.exitFullscreen() : dStage.requestFullscreen?.().catch(() => {}));
  document.addEventListener("fullscreenchange", () => { pfs.textContent = document.fullscreenElement === dStage ? "Exit full screen" : "Full screen"; });

  document.addEventListener("click", (e) => {
    const s = e.target.closest("[data-sheet]"); if (s) return openSheet(+s.dataset.sheet);
    const l = e.target.closest("[data-locate]"); if (l) { dlg.close(); return locate(l.dataset.locate); }
    const p = e.target.closest("[data-part]"); if (p) openPart(p.dataset.part);
  });

  /* --- inline video: file is fetched on first play or chapter click --- */
  const film = $("#film");
  $$("[data-t]").forEach((b) => b.addEventListener("click", () => {
    const go = () => { film.currentTime = +b.dataset.t; film.play().catch(() => {}); };
    if (film.readyState >= 1) go(); else { film.addEventListener("loadedmetadata", go, { once: true }); film.load(); }
  }));

  /* --- chapter navigation highlight --- */
  const links = new Map($$(".chapters a").map((a) => [a.hash.slice(1), a])), bar = $(".chapters ol");
  const spy = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return; links.forEach((a) => a.removeAttribute("aria-current")); const a = links.get(e.target.id); a.setAttribute("aria-current", "true");
    if (bar.scrollWidth > bar.clientWidth) bar.scrollTo({ left: a.offsetLeft - 40, behavior: "smooth" });
  }), { rootMargin: "-30% 0px -65% 0px" });
  links.forEach((_, id) => spy.observe(document.getElementById(id)));
  onSelect(null);
}
