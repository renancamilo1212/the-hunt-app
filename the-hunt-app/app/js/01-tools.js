/* ================= TOOLS ================= */
const ICO_WIKI = { boosthunt: 'f/f9/Strengthened_Icon.gif', hunts: '6/6c/Frozen_Starlight.gif', quests: 'b/b5/Parchment.gif' }; // TibiaWiki sprites, loaded like every other wiki sprite; the local icon stands in offline
const ico = (id, cls = 'ico') => `<span class="${cls}" aria-hidden="true"><img src="${ICO_WIKI[id] ? `https://static.wikia.nocookie.net/tibia/images/${ICO_WIKI[id]}/revision/latest?path-prefix=en` : `tibia/nav/${id}.png`}" alt=""${ICO_WIKI[id] ? ` referrerpolicy="no-referrer"${id === 'boosthunt' ? ' style="width:18px;height:18px;image-rendering:pixelated"' : ''} data-fb="tibia/nav/${id}.png"` : ''}></span>`; // Tibia client icons (CipSoft)
document.addEventListener('error', e => { const i = e.target; if (i && i.dataset && i.dataset.fb) { i.src = i.dataset.fb; delete i.dataset.fb; } }, true); // offline: back to the local icon
const T = [];
const tool = (id, group, name, html, run, extra) => T.push({ id, group, name, html, run, extra });
