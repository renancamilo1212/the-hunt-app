/* ================= TOOLS ================= */
const ico = (id, cls = 'ico') => `<span class="${cls}" aria-hidden="true"><img src="tibia/nav/${id}.png" alt=""></span>`; // Tibia client icons (CipSoft)
const T = [];
const tool = (id, group, name, html, run, extra) => T.push({ id, group, name, html, run, extra });
