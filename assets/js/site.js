/* Behaviour shared by every page: mobile menu, dialogs, video dialog. */
const toggle = document.querySelector(".nav-toggle"), menu = document.querySelector(".nav nav");
const setMenu = (open) => { menu.classList.toggle("open", open); toggle.setAttribute("aria-expanded", String(open)); toggle.textContent = open ? "Close" : "Menu"; };
toggle?.addEventListener("click", () => setMenu(!menu.classList.contains("open")));
menu?.addEventListener("click", (e) => e.target.closest("a") && setMenu(false));
addEventListener("keydown", (e) => { if (e.key === "Escape" && menu?.classList.contains("open")) { setMenu(false); toggle.focus(); } });

/** Any dialog closes from [data-close] or a click on its backdrop. */
export function wireDialog(d) {
  d.addEventListener("click", (e) => { if (e.target === d || e.target.closest("[data-close]")) d.close(); });
  return d;
}

/* [data-copy] copies its value to the clipboard; the status element beside it confirms. */
for (const b of document.querySelectorAll("[data-copy]")) {
  const out = b.parentElement.querySelector("[role=status]");
  b.addEventListener("click", async () => {
    let ok = true;
    try { await navigator.clipboard.writeText(b.dataset.copy); }
    catch { const t = Object.assign(document.createElement("textarea"), { value: b.dataset.copy }); document.body.append(t); t.select(); ok = document.execCommand("copy"); t.remove(); }
    if (!out) return;
    out.textContent = ok ? "Copied" : "Copy failed. Select the address instead.";
    clearTimeout(b.timer); b.timer = setTimeout(() => (out.textContent = ""), 2500);
  });
}

/* [data-film="#id"] opens a video dialog. The file is requested only then, and never autoplays sound. */
for (const b of document.querySelectorAll("[data-film]")) {
  const d = wireDialog(document.querySelector(b.dataset.film)), v = d.querySelector("video");
  b.addEventListener("click", (e) => { e.preventDefault(); if (!v.src) v.src = v.dataset.src; d.showModal(); v.focus(); });
  d.addEventListener("close", () => v.pause());
}
