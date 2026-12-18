/*
 * CJF-001 project data: components, drawings and 3D model settings.
 * Specs are transcribed from the drawing sheet named in `sheet`, except values marked "CAD",
 * which are measured from the supplied STEP assembly.
 */
const U = "Ø"; // diameter sign

export default {
  id: "CJF-001",
  title: "Automotive Scissor Jack",

  model: {
    src: "models/cjf-001.glb",
    // Visualization offsets in mm at 100 % explode, keyed by STEP occurrence id.
    explode: {
      J01: [0, 120, 0], J02: [0, -120, 0],
      J03: [75, 60, 0], J05: [-75, 60, 0], J07: [75, -60, 0], J08: [-75, -60, 0],
      J04: [0, 120, 105], J06: [0, 120, 105], J09: [0, -120, 105], J10: [0, -120, 105],
      J13: [-75, 0, 0], J11: [-75, 0, -65], J12: [-75, 0, 65], J19: [-75, -45, 12], J22: [-75, -45, -12],
      J16: [75, 0, 0], J14: [75, 0, -65], J15: [75, 0, 65], J20: [75, -45, 12], J21: [75, -45, -12],
      J17: [0, 0, 0], J18: [165, 0, 0],
    },
  },

  // Order = bill of materials item number.
  components: [
    {
      pn: "CJB-000", name: "Base Sheet", qty: 2, sheet: 2,
      role: "Formed steel sheet used for both the base and the top plate. The lifting arms pin to it at each end.",
      material: "AISI 1023 or St37-2 steel sheet",
      specs: [["Sheet thickness", "2.00 mm"], ["Pivot holes", `${U}8.00 H12`], ["Hole spacing", "50.00 ±0.30 mm"], ["General tolerance", "ISO 2768-cK"]],
    },
    {
      pn: "CJA-001", name: "Upper Lifting Arm", qty: 2, sheet: 3, pose: "part",
      role: "U-profile arm between the top plate and the screw nut or holder.",
      material: "St37-2 (S235JR) steel sheet",
      specs: [["Pivot spacing", "235.00 ±0.20 mm"], ["Pivot holes", `2× ${U}8.00 H11`], ["Inside width", "45.00 ±0.20 mm"], ["Sheet thickness", "2.00 ±0.10 mm"]],
    },
    {
      pn: "CJP-002", name: "Long Pivot Pin", qty: 4, sheet: 4, pose: "part",
      role: "Pins a lifting arm to a base sheet.",
      material: "AISI 1045, cold drawn",
      specs: [["Diameter", `${U}8.00 h9`], ["Length", "60.00 mm"], ["Retention grooves", "4, 0.70 ±0.10 mm wide"], ["Cylindricity", "0.05 mm"]],
    },
    {
      pn: "CJA-002", name: "Lower Lifting Arm", qty: 2, sheet: 5, pose: "part",
      role: "U-profile arm between the base and the screw nut or holder. It is narrower than the upper arm so the two nest at the carriers.",
      material: "St37-2 (S235JR) steel sheet",
      specs: [["Pivot spacing", "235.00 ±0.20 mm"], ["Pivot holes", `2× ${U}8.00 H11`], ["Outside width", "44.00 ±0.20 mm"], ["Sheet thickness", "2.00 ±0.10 mm"]],
    },
    {
      pn: "CJP-001", name: "Short Pivot Pin", qty: 4, sheet: 6, pose: "part",
      role: "Pins the lifting arms to the screw nut and holder.",
      material: "AISI 1045, cold drawn",
      specs: [["Shank diameter", `${U}8.00 h9`], ["Head diameter", `${U}12.00 mm`], ["Groove width", "3.00 ±0.10 mm"], ["Overall length", "14.50 mm (CAD)"]],
    },
    {
      pn: "CJS-002", name: "Screw Nut", qty: 1, sheet: 7,
      role: "Threaded carrier on the power screw. Turning the screw moves it along the thread.",
      material: "AISI 1045, cold drawn",
      specs: [["Modeled thread", "RH, 3 mm pitch, 12 mm major, 9 mm minor"], ["Body thickness", "15.00 ±0.20 mm"], ["Pin bores", `2× ${U}8.00 ±0.15 mm`], ["Retention taps", "2× M3-6H, 6.00 deep"]],
    },
    {
      pn: "CJS-003", name: "Screw Holder", qty: 1, sheet: 8,
      role: "Carries the plain journal of the power screw on the other side of the linkage.",
      material: "AISI 1045, cold drawn",
      specs: [["Journal bore", `${U}12.20 ±0.20 mm`], ["Body", `${U}20.00 ±0.20 × 40.00 ±0.30 mm`], ["Pin bores", `2× ${U}8.00 ±0.20 mm`], ["Retention port spacing", "34.00 ±0.30 mm"]],
    },
    {
      pn: "CJS-001", name: "Power Screw", qty: 1, sheet: 9,
      role: "The power screw controls the distance between the screw nut and holder. As they move closer together, the lifting arms raise the upper plate.",
      material: "AISI 4140, cold drawn",
      specs: [["Modeled thread", "RH, 3.00 mm pitch, 12.00 mm major, 8.50 mm root"], ["Journal length", "40.20 ±0.30 mm"], ["Handle hole", `${U}10.00 H11`], ["Overall length", "581.0 mm (CAD)"]],
    },
    {
      pn: "CJT-000", name: "Torque Handle", qty: 1, sheet: 10,
      role: "Bent rod that passes through the screw head and turns the screw by hand.",
      material: "AISI 316 stainless steel rod",
      specs: [["Rod diameter", `${U}9.00 h11`], ["Long leg", "154.50 ±0.50 mm"], ["Short leg", "84.50 ±0.30 mm"], ["Forming", "One 90° bend"]],
    },
    {
      pn: "CJS-004", name: "Socket Set Screw", qty: 4, sheet: 11,
      role: "Fitted in the retention taps of the screw nut and holder.",
      material: "AISI 1045, cold drawn",
      specs: [["Thread", "M3 × 0.5-6g, right hand"], ["Modeled crest diameter", `${U}2.98 mm`], ["Overall length", "6.00 mm (CAD)"], ["General tolerance", "ISO 2768-mK"]],
    },
  ],

  drawings: {
    package: "drawings/CJF-001_Drawing-Package.pdf",
    sheets: [
      ["CJF-001", "General Assembly", "01_CJF-001_General-Assembly"],
      ["CJB-000", "Base Sheet", "02_CJB-000_Base-Sheet"],
      ["CJA-001", "Upper Lifting Arm", "03_CJA-001_Upper-Lifting-Arm"],
      ["CJP-002", "Long Pivot Pin", "04_CJP-002_Long-Pivot-Pin"],
      ["CJA-002", "Lower Lifting Arm", "05_CJA-002_Lower-Lifting-Arm"],
      ["CJP-001", "Short Pivot Pin", "06_CJP-001_Short-Pivot-Pin"],
      ["CJS-002", "Screw Nut", "07_CJS-002_Screw-Nut"],
      ["CJS-003", "Screw Holder", "08_CJS-003_Screw-Holder"],
      ["CJS-001", "Power Screw", "09_CJS-001_Power-Screw"],
      ["CJT-000", "Torque Handle", "10_CJT-000_Torque-Handle"],
      ["CJS-004", "Socket Set Screw", "11_CJS-004_Socket-Set-Screw"],
    ].map(([pn, name, file], i) => ({ no: i + 1, pn, name, pdf: `drawings/${file}.pdf`, image: `drawings/${file}.webp`, thumb: `drawings/${file}_thumb.webp` })),
  },
};
