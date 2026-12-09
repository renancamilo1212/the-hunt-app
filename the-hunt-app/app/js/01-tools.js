/* ================= TOOLS ================= */
const ICO_WIKI = { boosthunt: 'f/f9/Strengthened_Icon.gif', hunts: '6/6c/Frozen_Starlight.gif', quests: 'b/b5/Parchment.gif', mygear: '6/60/Golden_Helmet.gif', exercise: '2/29/Exercise_Bow.gif', friends: 'e/e4/Outfit_Citizen_Male.gif' }; // TibiaWiki sprites, loaded like every other wiki sprite; the local icon stands in offline
const ico = (id, cls = 'ico') => `<span class="${cls}" aria-hidden="true"><img src="${ICO_WIKI[id] ? `https://static.wikia.nocookie.net/tibia/images/${ICO_WIKI[id]}/revision/latest?path-prefix=en` : `tibia/nav/${id}.png`}" alt=""${ICO_WIKI[id] ? ` referrerpolicy="no-referrer"${id === 'boosthunt' ? ' style="width:18px;height:18px;image-rendering:pixelated"' : ''} data-fb="tibia/nav/${id}.png"${id === 'friends' ? ' data-cyc' : ''}` : ''}></span>`; // Tibia client icons (CipSoft)
document.addEventListener('error', e => { const i = e.target; if (i && i.dataset && i.dataset.fb) { i.src = i.dataset.fb; delete i.dataset.fb; delete i.dataset.cyc; } }, true); // offline: back to the local icon
/* Friends online: its icon walks through Tibia outfits (TibiaWiki sprites) */
const ICO_OUTFITS = ['e/e4/Outfit_Citizen_Male', 'f/fd/Outfit_Hunter_Female', '6/63/Outfit_Mage_Male', 'd/d6/Outfit_Knight_Male', '8/80/Outfit_Nobleman_Male', 'd/db/Outfit_Summoner_Female', '0/0b/Outfit_Barbarian_Male', '0/00/Outfit_Warrior_Female', 'd/d5/Outfit_Demon_Hunter_Male', 'a/a7/Outfit_Assassin_Male', '6/62/Outfit_Pirate_Male', 'a/ae/Outfit_Norseman_Male'];
let icoCyc = 0;
setInterval(() => { const im = document.querySelectorAll('img[data-cyc]'); if (!im.length || document.hidden) return; icoCyc = (icoCyc + 1) % ICO_OUTFITS.length; im.forEach(i => { i.src = 'https://static.wikia.nocookie.net/tibia/images/' + ICO_OUTFITS[icoCyc] + '.gif/revision/latest?path-prefix=en'; }); }, 2500);
const T = [];
const tool = (id, group, name, html, run, extra) => T.push({ id, group, name, html, run, extra });
