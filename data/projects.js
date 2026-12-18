/*
 * Project index. The homepage is built from this list.
 * Add a project: create projects/<slug>/ and append an entry here.
 * The first entry is shown large; any others appear in a list beneath it.
 * All paths are relative to the site root.
 */
export const projects = [
  {
    slug: "automotive-scissor-jack",
    id: "CJF-001",
    title: "Automotive Scissor Jack",
    classification: "Mechanical design, CAD modeling and assembly",
    summary:
      "A scissor jack with a horizontal power screw and four lifting arms. I modeled the ten components in SOLIDWORKS, assembled them, and prepared an eleven-sheet drawing set.",
    finding:
      "An interference check showed both arm pairs overlapping where they meet at the plates. I traced the cause to the arm and plate geometry and outlined the fix.",
    image: {
      src: "projects/automotive-scissor-jack/img/exploded.webp",
      small: "projects/automotive-scissor-jack/img/exploded-900.webp",
      width: 2000,
      height: 1500,
      alt: "Exploded view of the scissor jack showing plates, four orange lifting arms, pins, power screw and yellow handle",
    },
    metrics: [
      ["Unique components", "10"],
      ["Installed instances", "22"],
      ["Engineering drawing sheets", "11"],
      ["CAD assembly", "Interactive 3D"],
      ["Assembly and motion visualization", "44 s animation"],
    ],
  },
];
