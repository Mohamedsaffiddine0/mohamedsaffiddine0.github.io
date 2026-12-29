/* Builds the project section of the homepage from data/projects.js. */
import { projects } from "../../data/projects.js";
const host = document.querySelector("#project-list"), large = projects.filter((p) => p.image), rest = projects.filter((p) => !p.image);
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
      <div class="actions"><a class="btn btn-solid" href="${url(p)}">Read the case study</a><a class="link" href="${link(p, "model", "#model")}">Open the 3D model</a></div>
    </div>
  </article>`;
if (projects.length) {
  host.innerHTML = large.map(card).join("") + (rest.length ? `<div class="more-projects">${rest.map((p) => `<a href="${url(p)}"><span class="mono">${p.id}</span><span><b>${p.title}</b><br>${p.summary}</span><span class="link">View</span></a>`).join("")}</div>` : "");
}
