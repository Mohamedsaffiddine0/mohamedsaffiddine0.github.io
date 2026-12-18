/* Full-window drawing viewer: zoom, pan, pinch, previous/next, fullscreen, PDF download. */
import { wireDialog } from "./site.js";

export function sheetViewer(dialog, sheets) {
  wireDialog(dialog);
  const $ = (s) => dialog.querySelector(s), pane = $(".pan"), img = $(".pan img");
  let i = 0, s = 1, x = 0, y = 0, fit = 1; const ptr = new Map(); let last = null;
  const apply = () => { img.style.transform = `translate(${x}px, ${y}px) scale(${s})`; $("[data-pct]").textContent = `${Math.round((s / fit) * 100)}%`; };
  const reset = () => {
    const w = pane.clientWidth, h = pane.clientHeight, iw = img.naturalWidth, ih = img.naturalHeight; if (!iw || !w) return;
    fit = Math.min((w - 24) / iw, (h - 24) / ih); s = fit; x = (w - iw * s) / 2; y = (h - ih * s) / 2; apply();
  };
  const clamp = () => {
    const w = pane.clientWidth, h = pane.clientHeight, iw = img.naturalWidth * s, ih = img.naturalHeight * s;
    x = iw <= w ? (w - iw) / 2 : Math.min(12, Math.max(w - iw - 12, x)); y = ih <= h ? (h - ih) / 2 : Math.min(12, Math.max(h - ih - 12, y));
  };
  const zoom = (f, cx = pane.clientWidth / 2, cy = pane.clientHeight / 2) => {
    const n = Math.min(fit * 8, Math.max(fit, s * f)); x = cx - ((cx - x) * n) / s; y = cy - ((cy - y) * n) / s; s = n; clamp(); apply();
  };
  const show = (n) => {
    i = (n + sheets.length) % sheets.length; const d = sheets[i];
    $("h2").innerHTML = `<span class="mono">${d.pn}</span>${d.name}`; $("[data-count]").textContent = `${i + 1} / ${sheets.length}`;
    img.alt = `Engineering drawing ${d.pn}, ${d.name}`; img.style.visibility = "hidden"; img.src = d.image;
    const dl = $("[data-pdf]"); dl.href = d.pdf; dl.download = d.pdf.split("/").pop();
  };
  img.addEventListener("load", () => { img.style.visibility = ""; reset(); });
  new ResizeObserver(reset).observe(pane);
  const at = (e) => { const b = pane.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  pane.addEventListener("wheel", (e) => { e.preventDefault(); zoom(Math.exp(-e.deltaY * 0.0011), ...at(e)); }, { passive: false });
  pane.addEventListener("dblclick", (e) => (s > fit * 1.05 ? reset() : zoom(3, ...at(e))));
  pane.addEventListener("pointerdown", (e) => { pane.setPointerCapture(e.pointerId); ptr.set(e.pointerId, at(e)); last = null; });
  pane.addEventListener("pointermove", (e) => {
    if (!ptr.has(e.pointerId)) return; const p = at(e), o = ptr.get(e.pointerId); ptr.set(e.pointerId, p);
    if (ptr.size === 1) { x += p[0] - o[0]; y += p[1] - o[1]; clamp(); apply(); }
    else { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (last) zoom(d / last, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); last = d; }
  });
  for (const t of ["pointerup", "pointercancel"]) pane.addEventListener(t, (e) => { ptr.delete(e.pointerId); last = null; });
  $("[data-prev]").onclick = () => show(i - 1); $("[data-next]").onclick = () => show(i + 1);
  $("[data-in]").onclick = () => zoom(1.5); $("[data-out]").onclick = () => zoom(1 / 1.5); $("[data-fit]").onclick = reset;
  const fs = $("[data-fs]"); if (!dialog.requestFullscreen) fs.hidden = true;
  fs.onclick = () => (document.fullscreenElement ? document.exitFullscreen() : dialog.requestFullscreen().catch(() => {}));
  dialog.addEventListener("keydown", (e) => {
    const f = { ArrowLeft: () => show(i - 1), ArrowRight: () => show(i + 1), "+": () => zoom(1.5), "=": () => zoom(1.5), "-": () => zoom(1 / 1.5), 0: reset }[e.key];
    if (f) { e.preventDefault(); f(); }
  });
  dialog.addEventListener("close", () => document.fullscreenElement && document.exitFullscreen());
  return (n) => { dialog.showModal(); show(n); };
}
