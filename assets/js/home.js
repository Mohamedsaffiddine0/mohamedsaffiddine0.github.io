/* Fills each project section of the homepage (data-project="<slug>") from data/projects.js. */
import { projects } from "../../data/projects.js?v=3";
const url = (p) => `projects/${p.slug}/`, link = (p, k, d) => url(p) + (p.links?.[k] ?? d);
const card = (p) => `
  <article class="project">
    <a class="project-visual" href="${url(p)}" tabindex="-1" aria-hidden="true">
      <img src="${p.image.src}" srcset="${p.image.small} 900w, ${p.image.src} ${p.image.width}w" sizes="(max-width: 900px) 100vw, 58vw"
        width="${p.image.width}" height="${p.image.height}" loading="lazy" decoding="async" alt="${p.image.alt}">
    </a>
    <div class="project-copy">
      <p class="project-id mono">${p.id}</p>
      <h3><a href="${url(p)}">${p.title}</a></h3>
      <p class="project-class">${p.classification}</p>
      <p class="project-sum">${p.summary}</p>
      ${p.finding ? `<p class="project-finding"><b>Key finding</b>${p.finding} <a class="link" href="${link(p, "finding", "#challenge")}">Read more</a></p>` : ""}
      <dl class="spec">${p.metrics.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>
      <div class="actions"><a class="btn btn-solid" href="${url(p)}">Read the case study</a><a class="link" href="${link(p, "model", "#model")}">Open the 3D model</a>${p.links?.film ? `<a class="link" href="${url(p)}${p.links.film}">Watch the assembly</a>` : ""}</div>
    </div>
  </article>`;
for (const host of document.querySelectorAll("[data-project]")) {
  const p = projects.find((q) => q.slug === host.dataset.project);
  if (p) host.innerHTML = card(p);
}
