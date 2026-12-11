/* ---------- Creature library (top of the Bestiary page): every creature, its loot and measured drop chances ----------
   Data: app/loot-data.js, made by tools/build-loot.js from TibiaWiki. Chance = kills that dropped it / kills players counted. */
const LOOT_R = ['', 'always', 'common', 'uncommon', 'semi-rare', 'rare', 'very rare'];
const lootAll = (window.LOOT ? window.LOOT.c : []).map(([name, hp, exp, cls, diff, occ, boss, kills, ver, rc, d, bx]) => ({ name, bcls: bx ? bx[0] : '', cd: bx ? bx[1] : 0, k: name.toLowerCase(), hp, exp, cls, diff, occ, boss: !!boss, kills, ver, rc: !!rc,
  drops: d.map(([i, a, r, p]) => ({ item: window.LOOT.items[i], a, r: LOOT_R[r] || '', p: p < 0 ? null : p })) }));
const lootGet = n => lootAll.find(c => c.k === String(n || '').toLowerCase().trim()) || null;
const lootPct = p => p >= 99.95 ? '100%' : p >= 10 ? p.toFixed(1) + '%' : p >= 1 ? p.toFixed(2) + '%' : p >= .1 ? p.toFixed(2) + '%' : p > 0 ? p.toFixed(3) + '%' : '0%';
/* kills needed to have seen at least one, with that certainty (0.9 = 90%) */
const lootKills = (p, sure) => p >= 100 ? 1 : p > 0 ? Math.ceil(Math.log(1 - sure) / Math.log(1 - p / 100)) : Infinity;
/* creatures by name, then creatures dropping a matching item (best chance first) → [{ c, d }] */
function lootFind(q, f = {}) {
  q = String(q || '').toLowerCase().trim();
  const L = lootAll.filter(c => (f.set === 'all' || (f.set === 'boss' ? c.boss : f.set === 'bosst' ? !!c.bcls : !!c.diff)) && (!f.bcls || c.bcls === f.bcls) && (!f.cls || c.cls === f.cls) && (!f.diff || c.diff === f.diff));
  if (!q) return { names: L.map(c => ({ c })), items: [] };
  const rank = c => c.k === q ? 0 : c.k.startsWith(q) ? 1 : c.k.includes(' ' + q) ? 2 : 3;
  const names = L.filter(c => c.k.includes(q)).sort((a, b) => rank(a) - rank(b) || a.k.localeCompare(b.k)).map(c => ({ c }));
  const items = q.length < 3 ? [] : L.flatMap(c => c.drops.filter(d => d.item.toLowerCase().includes(q)).map(d => ({ c, d })));
  const ex = x => x.d.item.toLowerCase() === q ? 0 : 1;
  items.sort((a, b) => ex(a) - ex(b) || (b.d.p ?? -1) - (a.d.p ?? -1) || LOOT_R.indexOf(a.d.r || 'very rare') - LOOT_R.indexOf(b.d.r || 'very rare'));
  return { names, items };
}
let lootPick = '', lootN = 40;
const LOOT_HTML = `<div class="card" id="loCard"><h2>Creatures &amp; drops</h2>
  <div class="lofil"><div><label for="loQ">Creature or item</label><input id="loQ" type="search" placeholder="e.g. Demon, or Magic Plate Armor" autocomplete="off"></div>
  <div><label for="loSet">Show</label><select id="loSet"><option value="besti">Bestiary creatures</option><option value="boss">Bosses</option><option value="all">Everything</option></select></div>
  <div><label for="loCls">Class</label><select id="loCls"></select></div><div><label for="loDiff">Difficulty</label><select id="loDiff"></select></div></div>
  <div class="cols lo"><div id="loList"></div><div id="loOut"></div></div></div>`;
function lootOpen(name) { show('bestiary'); $('loQ').value = ''; $('loSet').value = 'all'; $('loCls').value = $('loDiff').value = ''; lootPick = name; lootDraw(); $('loCard').scrollIntoView({ block: 'start' }); }
function lootDraw() {
  if (!$('loList')) return;
  if (!lootAll.length) { $('loList').innerHTML = '<p class="note">The creature data file is missing.</p>'; return; }
  const q = $('loQ').value, r = lootFind(q, { set: $('loSet').value, cls: $('loCls').value, diff: $('loDiff').value }), tot = bestiTotals();
  const pc = (c, d) => d.p > 0 ? (c.kills < 300 ? '~' : '') + lootPct(d.p) : d.r || '?';
  const row = ({ c, d }) => { const t = tot[c.k], nd = bestiNeed(c), done = t && nd && t.kills >= nd[2];
    return `<button class="lorow" data-lo="${esc(c.name)}" aria-pressed="${c.name === lootPick}">${wikiSpr(c.name, '', 32)}<span><b>${esc(c.name)}</b><small>${d ? esc(d.item) : [c.diff || (c.boss ? 'Boss' : ''), c.hp && gp(c.hp) + ' hp', c.exp && gp(c.exp) + ' exp'].filter(Boolean).map(esc).join(' · ')}</small></span><em class="${done ? 'pos' : d ? 'gold' : ''}">${d ? esc(pc(c, d)) : done ? 'Done' : t && t.kills && nd ? `${gp(t.kills)} / ${gp(nd[2])}` : ''}</em></button>`; };
  const nm = r.names.slice(0, lootN), it = r.items.slice(0, lootN);
  $('loList').innerHTML = (r.names.length ? `<h4>${q.trim() ? 'Creatures' : 'All'} (${gp(r.names.length)})</h4>${nm.map(row).join('')}` : '') + (r.items.length ? `<h4>Dropped by (${gp(r.items.length)})</h4>${it.map(row).join('')}` : '')
    + (!r.names.length && !r.items.length ? '<p class="note">Nothing found. Try "Everything" under Show.</p>' : '') + (r.names.length > lootN || r.items.length > lootN ? '<button class="btn sm" id="loMore">Show more</button>' : '');
  $('loList').querySelectorAll('[data-lo]').forEach(b => b.onclick = () => { lootPick = b.dataset.lo; lootDraw(); if (matchMedia('(max-width:900px)').matches) $('loOut').scrollIntoView({ block: 'start' }); });
  const more = $('loMore'); if (more) more.onclick = () => { lootN += 60; lootDraw(); };
  const c = lootGet(lootPick); $('loOut').innerHTML = c ? lootHtml(c, q) : '<p class="note">Pick a creature to see what it drops. Search for an item to see who drops it.</p>';
  $('loOut').querySelectorAll('[data-prep]').forEach(b => b.onclick = () => prepCreature(b.dataset.prep));
  $('loOut').querySelectorAll('[data-item]').forEach(b => b.onclick = () => { $('loQ').value = b.dataset.item; lootN = 40; lootDraw(); $('loCard').scrollIntoView({ block: 'start' }); });
  bossFix($('loCard'));
  wikiNeed([...nm, ...it].map(x => x.c.name).concat(c ? [c.name, ...c.drops.map(d => d.item)] : []), lootDraw);
}
/* the drop table, shared with the Bosstiary */
function lootDrops(c, q) {
  const few = c.kills > 0 && c.kills < 300, old = parseInt(c.ver, 10) < 12, hi = String(q || '').toLowerCase().trim();
  const rows = c.drops.map(d => { const k50 = d.p > 0 ? lootKills(d.p, .5) : 0, k90 = d.p > 0 ? lootKills(d.p, .9) : 0;
    return `<tr${hi.length > 2 && d.item.toLowerCase().includes(hi) ? ' class="best"' : ''}><td style="width:36px">${wikiSpr(d.item, '', 32)}</td><td><button class="lolink" data-item="${esc(d.item)}" title="Who else drops it">${esc(d.item)}</button>${d.a ? ` <small class="note">${esc(d.a)}</small>` : ''}</td><td class="n">${d.p > 0 ? `<b>${few ? '~' : ''}${lootPct(d.p)}</b>` : `<small class="note">${d.r ? esc(d.r) : c.kills ? `none in ${gp(c.kills)}` : 'unknown'}</small>`}</td><td class="n">${k50 ? gp(k50) : '–'}</td><td class="n">${k90 ? gp(k90) : '–'}</td></tr>`; }).join('');
  return `${c.drops.length ? `<table><thead><tr><th></th><th>Drop</th><th class="n">Chance</th><th class="n" title="Kills until you have a 50% chance of at least one">50% by</th><th class="n" title="Kills until you have a 90% chance of at least one">90% by</th></tr></thead><tbody>${rows}</tbody></table>
    <p class="note">${c.kills ? `Measured over ${gp(c.kills)} ${c.rc ? 'reward chests' : 'kills'} logged by players on TibiaWiki (game version ${esc(c.ver)}${old ? ', so it may be out of date' : ''}).${few ? ' <b class="neg">Small sample: rare drops are a rough guess.</b>' : ''}` : 'Nobody has logged kill counts for this one, so there are only TibiaWiki\'s rarity words.'} "50% by" = kills until you\'re as likely as not to have seen one. CipSoft doesn\'t publish the real chances.</p>` : '<p class="note">TibiaWiki lists no loot for this one.</p>'}`;
}
function lootHtml(c, q) {
  const nd = bestiNeed(c), t = bestiTotals()[c.k];
  const facts = [c.cls, c.diff, c.occ, c.boss ? 'Boss' : ''].filter(Boolean).map(esc).join(' · ');
  return `<div class="lohead">${wikiSpr(c.name, '', 64)}<div><h2>${esc(c.name)}</h2><p class="note">${[facts, c.hp && gp(c.hp) + ' hp', c.exp && gp(c.exp) + ' exp'].filter(Boolean).join(' · ')}</p>${nd ? `<p class="note">Bestiary: ${nd.slice(0, 3).map(gp).join(' / ')} kills, ${nd[3]} charm points${t && t.kills ? ` · you have <b class="gold">${gp(t.kills)}</b>` : ''}</p>` : ''}</div><button class="btn sm" data-prep="${esc(c.name)}">Prep</button></div>
    ${lootDrops(c, q)}`;
}
function lootInit() {
  const uniq = k => [...new Set(lootAll.map(c => c[k]).filter(Boolean))];
  $('loCls').innerHTML = opts([['', 'Any'], ...uniq('cls').sort().map(x => [x, x])], '');
  $('loDiff').innerHTML = opts([['', 'Any'], ...Object.keys(BESTI).map(x => [x, x])], '');
  const go = () => { lootN = 40; lootDraw(); };
  $('loQ').addEventListener('input', go); ['loSet', 'loCls', 'loDiff'].forEach(i => $(i).addEventListener('change', go));
}
