/* ---------- Market prices ---------- */
let mkItems = null, mkLast = 0, mkW = store.get('mkWorld', 'Antica'), mkWatch = store.get('mkWatch', [37110, 22118, 9058, 3366]), mkVals = store.get('mkVals', {}), mkMsg = '', mkBusy = false;
/* display names: TibiaWiki's spelling when it is the same item name, otherwise Title Case with the small words kept small */
const SMALLW = new Set(['of', 'the', 'and', 'a', 'an', 'in', 'on', 'to', 'for', 'with', 'from', 'at', 'by']);
function itemName(n, wiki) {
  const w = String(wiki || '').replace(/\s*\([^)]*\)\s*$/, '');
  if (w && w.toLowerCase() === String(n).toLowerCase()) return w;
  return String(n).replace(/[A-Za-z][\w']*/g, (m, i) => i && SMALLW.has(m.toLowerCase()) ? m.toLowerCase() : m[0].toUpperCase() + m.slice(1));
}
async function loadItems(force) {
  if (mkItems && !force) return mkItems;
  const npcs = (l, dir) => (l || []).filter(n => !n.currency_object_type_id && n.price > 0).sort((p, q) => dir * (q.price - p.price)).map(n => [n.name, n.location, n.price]).filter((n, i, l) => l.findIndex(x => x[0] === n[0] && x[2] === n[2]) === i);
  const raw = window.desk && window.desk.marketItems ? await window.desk.marketItems(force) : (await getJ(MK + 'item_metadata')).map(x => { // same shape main.js builds (Android app)
    const buy = npcs(x.npc_buy, 1), sell = npcs(x.npc_sell, -1), b = buy[0];
    return [x.id, x.name, x.tier > 0 ? x.tier : 0, b ? b[2] : 0, b ? b[0] + ', ' + b[1] : '', x.category || '', wikiPath(x.wiki_name), buy.slice(0, 6), sell.slice(0, 4), x.wiki_name || '']; });
  return mkItems = raw.map(([id, name, cls, npc, npcAt, cat, spr, buy, sell, wiki]) => ({ id, name: itemName(name, wiki), cls, npc, npcAt, cat, spr, buy: buy || [], sell: sell || [], wiki: wiki || '' }));
}
/* hover card: full detail for an item in the search hits or the watchlist */
const mkOne = {}; let mkTipId = 0, mkTipT = 0, mkLookId = 0, mkLookBusy = 0, mkLookErr = '', mkLookFrom = '';
const ago = t => { const m = Math.max(0, (Date.now() - t) / 6e4); return m < 60 ? Math.round(m) + ' min ago' : m < 2880 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' days ago'; };
const mkCap = n => n.replace(/(^|[\s-])([a-z])/g, (m, a, b) => a + b.toUpperCase());
function mkTipVals(id) { const c = mkVals[mkW], o = mkOne[mkW + ':' + id]; return o && (!c || !c.v[id] || o.t > c.t) ? o.v : c && c.v[id]; }
function mkTipHtml(id) {
  const it = mkItem(id); if (!it) return '';
  const v = mkTipVals(id), row = (k, a, b) => `<tr><th>${k}</th><td class="n">${a}</td><td class="n">${b}</td></tr>`, kk = n => !(n > 0) ? '–' : n >= 1e6 ? +(n / 1e6).toFixed(n >= 1e8 ? 0 : 2) + 'kk' : n >= 1e4 ? +(n / 1e3).toFixed(n >= 1e5 ? 0 : 1) + 'k' : gp(n), rng = (lo, hi) => lo > 0 || hi > 0 ? `${kk(lo)} – ${kk(hi)}` : '–';
  const npcL = (l, now) => l.filter(([n, , p], i) => l.findIndex(x => x[0] === n && x[2] === p) === i).map(([n, loc, p]) => `<li><span>${esc(n)}<small> · ${esc(n === 'Rashid' ? 'today ' + rashid(now) : loc)}</small></span><b>${gp(p)}</b></li>`).join('');
  const now = Date.now(), flip = v && v.sell_offer > 0 && v.buy_offer > 0 ? v.sell_offer - v.buy_offer : 0;
  let mk; const me = myP(id), ms = myS(id), meRow = (me ? `<p class="note"><b class="gold">Your screenshot</b> ${ago(me.t)}: buy now ${mp(me.sell)} · sell now ${mp(me.buy)}</p>` : '') + (ms ? `<p class="note"><b class="gold">In-game statistics</b> (30 days, read ${ago(ms.t)}):</p>${statTbl(ms)}` : '');
  if (!v) mk = `<p class="note">${(mkTipId === id && mkTipT) || (mkLookId === id && mkLookBusy) ? 'Fetching ' + esc(mkW) + ' prices…' : 'No ' + esc(mkW) + ' prices yet.'}</p>`;
  else if (!(v.sell_offer > 0 || v.buy_offer > 0 || v.month_sold > 0 || v.month_bought > 0)) mk = `<p class="note">Nobody trades this on ${esc(mkW)} right now.</p>`;
  else mk = `<table class="tipt"><thead><tr><th></th><th class="n">Sell offers</th><th class="n">Buy offers</th></tr></thead><tbody>
    ${row('Now', `${mp(v.sell_offer)}${v.sell_offers ? `<small> (${v.sell_offers})</small>` : ''}`, `${mp(v.buy_offer)}${v.buy_offers ? `<small> (${v.buy_offers})</small>` : ''}`)}
    ${row('Today avg', mp(v.day_average_sell), mp(v.day_average_buy))}
    ${row('Today range', rng(v.day_lowest_sell, v.day_highest_sell), rng(v.day_lowest_buy, v.day_highest_buy))}
    ${row('Month avg', mp(v.month_average_sell), mp(v.month_average_buy))}
    ${row('Month range', rng(v.month_lowest_sell, v.month_highest_sell), rng(v.month_lowest_buy, v.month_highest_buy))}
    ${row('Traded today', gp(v.day_sold) + ' sold', gp(v.day_bought) + ' bought')}
    ${row('Traded month', gp(v.month_sold) + ' sold', gp(v.month_bought) + ' bought')}</tbody></table>
    <p class="note">${flip > 0 ? `Gap between offers: <b class="gold">${gp(flip)}</b> each (before market fee). ` : ''}${v.active_traders ? `${v.active_traders} active trader${v.active_traders > 1 ? 's' : ''}. ` : ''}Data ${v.time ? ago(v.time * 1000) : ''}.</p>`;
  return `<div class="tiph">${spr(it, 64)}<div><b>${esc(mkCap(it.name))}</b><small>${esc(it.cat)}${it.cls ? ` · class ${it.cls}` : ''} · #${it.id}</small></div></div>
    ${!it.wiki ? '' : lookC[it.wiki] ? lookText(it, lookC[it.wiki].f) : '<div class="look note">Loading item details…</div>'}
    <h4>Market · ${esc(mkW)}</h4>${meRow}${mk}${histSvg(id)}${mkAl[id] ? `<p class="note">⚑ Alert: ${mkAl[id].lo ? 'buy now ≤ ' + gp(mkAl[id].lo) : ''}${mkAl[id].lo && mkAl[id].hi ? ' · ' : ''}${mkAl[id].hi ? 'sell now ≥ ' + gp(mkAl[id].hi) : ''}</p>` : ''}
    ${it.buy.length ? `<h4>NPCs who buy it</h4><ul class="tipn">${npcL(it.buy, now)}</ul>` : '<h4>NPCs who buy it</h4><p class="note">None.</p>'}
    ${it.sell.length ? `<h4>NPCs who sell it</h4><ul class="tipn">${npcL(it.sell, now)}</ul>` : ''}`;
}
/* in-game look text ("You see …") built from the item's TibiaWiki infobox */
const lookC = store.get('looks', {}), lookP = {};
function lookGet(it) {
  const k = it.wiki; if (!k) return Promise.resolve(null);
  const c = lookC[k]; if (c && Date.now() - c.t < 30 * 864e5) return Promise.resolve(c.f);
  return lookP[k] || (lookP[k] = getJ(`https://tibia.fandom.com/api.php?action=query&prop=revisions&rvprop=content&rvslots=main&format=json&formatversion=2&redirects=1&titles=${encodeURIComponent(k)}`).then(j => {
    const pg = j.query.pages[0], src = pg.revisions ? pg.revisions[0].slots.main.content : '', f = {};
    src.replace(/^\|\s*([a-z_]+)\s*=\s*(.*)$/gm, (m, a, b) => { b = b.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/\{\{[^}]*\}\}|<[^>]+>|'''?/g, '').trim(); if (b && b !== '?' && b !== '--' && !/^(droppedby|history|notes|sounds|value|sellto|buyfrom|npcvalue|npcprice)$/.test(a)) f[a] = b; });
    lookC[k] = { t: Date.now(), f }; store.set('looks', lookC); return f;
  }).finally(() => { delete lookP[k]; }));
}
function lookText(it, f) {
  const yes = v => /^yes$/i.test(v || ''), stack = yes(f.stackable), n = f.actualname || it.name.toLowerCase();
  const par = [], el = ['physical', 'fire', 'ice', 'energy', 'earth', 'death', 'holy'].filter(e => f[e + '_attack']).map(e => `${f[e + '_attack']} ${e}`);
  if (f.volume) par.push('Vol:' + f.volume);
  if (f.range) par.push('Range:' + f.range);
  if (f.attack) par.push('Atk:' + f.attack + (el.length ? ' physical + ' + el.join(' + ') : ''));
  else if (el.length) par.push('Atk:' + el.join(' + '));
  if (f.atk_mod) par.push('Atk' + (/^[+-]/.test(f.atk_mod) ? '' : '+') + f.atk_mod);
  if (f.hit_mod) par.push('Hit%' + (/^[+-]/.test(f.hit_mod) ? '' : '+') + f.hit_mod);
  if (f.defense) par.push('Def:' + f.defense + (f.defensemod ? ' ' + f.defensemod : ''));
  if (f.armor) par.push('Arm:' + f.armor);
  if (f.attrib) par.push(f.attrib);
  if (f.resist) par.push('protection ' + f.resist);
  const L = [`You see ${(f.article || 'a') + ' '}${n}${par.length ? ` (${par.join(', ')})` : ''}${f.charges ? ` that has ${f.charges} charges left` : ''}${f.duration ? ` that will expire in ${f.duration}` : ''}.`];
  if (f.vocrequired || f.levelrequired) L.push(`It can only be wielded properly by ${f.vocrequired || 'players'}${f.levelrequired ? ` of level ${f.levelrequired} or higher` : ''}.`);
  if (+f.imbueslots > 0) L.push(`Imbuements: (${Array(+f.imbueslots).fill('Empty Slot').join(', ')}).`);
  if (f.upgradeclass) L.push(`Classification: ${f.upgradeclass} Tier: 0.`);
  if (f.weight) L.push(`It weighs ${f.weight} oz.`);
  if (f.flavortext) L.push(f.flavortext);
  const extra = [f.damagerange && `Damage ${f.damagerange}${f.damagetype ? ' ' + f.damagetype.toLowerCase() : ''}`, f.manacost && `${f.manacost} mana per shot`, f.hands && f.weapontype && `${f.hands}-handed ${f.weapontype.toLowerCase()}`, f.slot && `Slot: ${f.slot}`].filter(Boolean);
  return `<div class="look">${L.map(esc).join('<br>')}</div>${extra.length ? `<p class="note">${esc(extra.join(' · '))}</p>` : ''}`;
}
function mkTipShow(el) {
  let tip = $('mkTip'); if (!tip) { tip = document.createElement('div'); tip.id = 'mkTip'; tip.className = 'mktip'; tip.setAttribute('role', 'tooltip'); document.body.appendChild(tip); }
  const id = +el.dataset.mk; mkTipId = id;
  const place = () => { tip.innerHTML = mkTipHtml(id); sprFix(tip); tip.hidden = false;
    const r = el.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight, vw = innerWidth, vh = innerHeight;
    let x = r.right + 10; if (x + w > vw - 8) x = Math.max(8, r.left - w - 10);
    tip.style.left = x + 'px'; tip.style.top = Math.max(8, Math.min(r.top, vh - h - 8)) + 'px'; };
  place();
  const itm = mkItem(id); if (itm && itm.wiki && !lookC[itm.wiki]) lookGet(itm).catch(() => { lookC[itm.wiki] = { t: Date.now() - 29 * 864e5, f: {} }; }).finally(() => { if (mkTipId === id && !tip.hidden) place(); });
  if (!mkTipVals(id)) { const k = mkW + ':' + id; mkTipT = 1; place();
    mkValues([id]).then(o => { mkOne[k] = { t: Date.now(), v: o[id] || {} }; }).catch(() => { mkOne[k] = { t: Date.now(), v: null }; }).finally(() => { mkTipT = 0; if (mkTipId === id && !tip.hidden) place(); }); }
}
function mkTipHide() { mkTipId = 0; const t = $('mkTip'); if (t) t.hidden = true; }
let mkHov = null;
document.addEventListener('mouseover', e => { const el = e.target.closest && e.target.closest('[data-mk]'); if (el === mkHov) return; clearTimeout(mkTipShow.t); mkHov = el; if (!el) return mkTipHide(); mkTipShow.t = setTimeout(() => el.isConnected && mkTipShow(el), 250); });
document.addEventListener('focusin', e => { const el = e.target.closest && e.target.closest('[data-mk]'); if (el) mkTipShow(el); else mkTipHide(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') mkTipHide(); });
document.addEventListener('scroll', mkTipHide, true);
/* TibiaMarket has no wiki name for ~100 items (the plasma rings…): guess TibiaWiki's title from the name, small words lower case */
const wikiTitle = n => String(n || '').replace(/[^\s]+/g, (w, i) => i && /^(of|the|and|a|an|in|on|to|from|with|for|at|by)$/i.test(w) ? w.toLowerCase() : w[0].toUpperCase() + w.slice(1));
/* the only Market items whose TibiaWiki picture isn't where the name says (all 5,070 checked Dec 2026); the bath tub kit has no picture yet */
const SPR_FIX = { sai: 'Sai', 'noble bath tub kit': 'Bath Tub', "claw of 'the noxious spawn'": "Claw of 'The Noxious Spawn'" }; // tools/check-sprites.js finds new ones monthly
const sprOf = it => { if (!it) return ''; const fix = it.name && SPR_FIX[it.name.toLowerCase()]; return fix && typeof wikiPath === 'function' ? wikiPath(fix) : it.spr || (it.name && typeof wikiPath === 'function' ? wikiPath(wikiTitle(it.name)) : ''); };
const spr = (it, sz = 32) => sprOf(it) ? `<img class="spr" src="https://static.wikia.nocookie.net/tibia/images/${sprOf(it)}/revision/latest?path-prefix=en" width="${sz}" height="${sz}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<span class="spr" style="width:${sz}px;height:${sz}px"></span>`;
const sprFix = root => root.querySelectorAll('img.spr').forEach(i => i.onerror = () => { i.style.visibility = 'hidden'; });
const mkItem = id => mkItems && mkItems.find(i => i.id === id);
async function mkSlot() { // TibiaMarket allows 5 requests a minute
  const at = Math.max(Date.now(), mkLast + 12500), wait = at - Date.now(); mkLast = at; // book the slot now, so requests made together queue up
  if (wait > 0) await new Promise(r => setTimeout(r, wait));
}
async function mkValues(ids, world = mkW) {
  await mkSlot();
  const out = {}; (await getJ(`${MK}market_values?server=${encodeURIComponent(world)}&item_ids=${ids.join(',')}`)).forEach(v => out[v.id] = v); return out;
}
async function loadWorlds() {
  const c = store.get('worlds', null); if (c && Date.now() - c.t < 3 * 864e5) return c.list;
  const list = (await getJ(TD + 'worlds')).worlds.regular_worlds.map(w => w.name).sort(); store.set('worlds', { t: Date.now(), list }); return list;
}
async function mkRefresh() {
  if (mkBusy || !mkWatch.length) return; mkBusy = true; mkMsg = 'Fetching prices…'; rerun('market');
  try { const v = await mkValues(mkWatch); mkVals[mkW] = { t: Date.now(), v }; store.set('mkVals', mkVals); mkMsg = '';
    Object.entries(v).forEach(([id, x]) => { if (x && x.time) histAdd(mkW, +id, x.time * 1000, x.sell_offer, x.buy_offer, 'm'); }); mkCheckAlerts(); }
  catch (e) { mkMsg = 'Could not reach TibiaMarket: ' + errMsg(e); }
  mkBusy = false; rerun('market');
}
const mp = n => n > 0 ? gp(n) : '–';
/* one item's price card at the top of Market prices, opened from another tab (Suggested gear's Market button) */
async function mkLookFetch() {
  const id = mkLookId, w = mkW, it = mkItem(id), seq = mkLookBusy = Date.now() + Math.random(); mkLookErr = '';
  if (it && it.wiki && !lookC[it.wiki]) lookGet(it).catch(() => { lookC[it.wiki] = { t: Date.now() - 29 * 864e5, f: {} }; }).finally(() => rerun('market'));
  try { const o = await mkValues([id], w); mkOne[w + ':' + id] = { t: Date.now(), v: o[id] || {} }; }
  catch (e) { if (seq === mkLookBusy) mkLookErr = 'Could not reach TibiaMarket: ' + errMsg(e); }
  if (seq === mkLookBusy) { mkLookBusy = 0; rerun('market'); }
}
function mkLook(id, from) {
  mkLookId = id; mkLookFrom = from || ''; mkTipHide();
  const c = mkOne[mkW + ':' + id]; mkLookBusy = 0; mkLookErr = ''; if (!c || !c.v || Date.now() - c.t > 30 * 6e4) mkLookFetch(); // before show(): the rate limit lets the first request straight through
  show('market'); run('market');
  for (let e = $('mkLook'); e; e = e.parentElement) e.scrollTop = 0;
}
function mkLookDraw() {
  const b = $('mkLook'), it = mkLookId && mkItem(mkLookId); b.hidden = !it; if (!it) { b.innerHTML = ''; return; }
  const src = T.find(t => t.id === mkLookFrom), on = mkWatch.includes(it.id), v = mkTipVals(it.id), my = myBuy(it.id), est = ((sgEst[mkW] || {})[it.name.toLowerCase()] || {}).p, none = !mkLookBusy && !my && v && !(v.sell_offer > 0 || v.month_average_sell > 0), old = v && v.time && Date.now() - v.time * 1000 > 7 * 864e5 && !none && !(my && my.t > v.time * 1000);
  b.innerHTML = `<div class="row" style="margin-bottom:10px">${src ? `<button class="btn sm" id="mkLkB">← ${esc(src.name)}</button>` : ''}<span style="flex:1"></span><button class="btn sm" id="mkLkW"${on ? ' disabled' : ''}>${on ? 'On your watchlist ✓' : 'Add to watchlist'}</button><button class="btn sm" id="mkLkR"${mkLookBusy ? ' disabled' : ''}>Refresh</button><button class="btn sm" id="mkLkX" aria-label="Close this price">✕</button></div>${mkLookErr ? `<p class="err">${esc(mkLookErr)}</p>` : ''}${old ? `<p class="err">Old prices: TibiaMarket last updated this on ${esc(mkW)} ${ago(v.time * 1000)}. Check in game before buying.</p>` : ''}${none && est > 0 ? `<p class="note">No price known on ${esc(mkW)}. Other worlds sell it for about <b class="gold">${gp(est)}</b>: a rough guess, prices differ a lot between worlds.</p>` : ''}<div class="mktip mklook">${mkTipHtml(it.id)}</div>`;
  if (src) $('mkLkB').onclick = () => show(src.id);
  $('mkLkW').onclick = () => { if (!mkWatch.includes(mkLookId)) { mkWatch.unshift(mkLookId); store.set('mkWatch', mkWatch); } mkMsg = ''; run('market'); mkRefresh(); };
  $('mkLkR').onclick = () => { mkLookFetch(); run('market'); };
  $('mkLkX').onclick = () => { mkLookId = 0; run('market'); };
  sprFix(b);
}
