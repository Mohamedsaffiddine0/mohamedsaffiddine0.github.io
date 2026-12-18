/* Builds the project section of the homepage from data/projects.js. */
import { projects } from "../../data/projects.js";
const host = document.querySelector("#project-list"), [first, ...rest] = projects;
const url = (p) => `projects/${p.slug}/`;
if (first) {
  host.innerHTML = `
  <article class="project">
    <a class="project-visual" href="${url(first)}" tabindex="-1" aria-hidden="true">
      <img src="${first.image.src}" srcset="${first.image.small} 900w, ${first.image.src} ${first.image.width}w" sizes="(max-width: 900px) 100vw, 58vw"
        width="${first.image.width}" height="${first.image.height}" loading="lazy" decoding="async" alt="${first.image.alt}">
    </a>
    <div class="project-copy">
      <p class="project-id mono">${first.id}</p>
      <h3><a href="${url(first)}">${first.title}</a></h3>
      <p class="project-class">${first.classification}</p>
      <p class="project-sum">${first.summary}</p>
      ${first.finding ? `<p class="project-finding"><b>Key finding</b>${first.finding} <a class="link" href="${url(first)}#challenge">Read more</a></p>` : ""}
      <dl class="spec">${first.metrics.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>
      <div class="actions"><a class="btn btn-solid" href="${url(first)}">Read the case study</a><a class="link" href="${url(first)}#model">Open the 3D model</a></div>
    </div>
  </article>` + (rest.length ? `<div class="more-projects">${rest.map((p) => `<a href="${url(p)}"><span class="mono">${p.id}</span><span><b>${p.title}</b><br>${p.summary}</span><span class="link">View</span></a>`).join("")}</div>` : "");
}
