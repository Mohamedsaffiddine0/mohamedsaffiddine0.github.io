/*
 * Project index. The homepage is built from this list.
 * Add a project: create projects/<slug>/ and append an entry here.
 * Entries with an image are shown large, in this order; any others appear in a list beneath them.
 * links (optional): where "Read more" and "Open the 3D model" go on the project page.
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
  {
    slug: "tr150",
    id: "TR150",
    title: "Full-Suspension Mountain Bike",
    classification: "Mechanical design, CAD modeling and stress analysis",
    summary:
      "An original mountain bike with 150 mm of travel, designed in SOLIDWORKS. The project covers the frame, suspension linkage, brakes and shifting, with load calculations, stress analysis and drawings.",
    finding:
      "Seven checks failed in the first design, and each one led to a redesign. At the shock mount, the simulated landing stress fell from 401 to 94 MPa, against a limit of 200 MPa.",
    image: {
      src: "projects/tr150/assets/img/home-card.webp",
      small: "projects/tr150/assets/img/home-card-900.webp",
      width: 2050,
      height: 1537,
      alt: "Red full-suspension mountain bike with black fork, wheels and saddle, shown from the drive side",
    },
    links: { finding: "#mount", model: "#top" },
    metrics: [
      ["Unique parts", "151"],
      ["Installed pieces", "380"],
      ["Drawing sheets", "27"],
      ["Rear wheel travel", "150 mm"],
      ["CAD assembly", "Interactive 3D"],
    ],
  },
];
