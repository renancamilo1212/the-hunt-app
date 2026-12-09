/* ---------- Boosted hunt: where to hunt today's boosted creature (TibiaWiki hunting places) ---------- */
let bhData = store.get('bhData', {}), bhBusy = '', bhErr = '', bhErrN = '', bhPick = '';
const bhRe = () => { rerun('boosthunt'); rerun('prep'); }; // Hunt prep shows the same spots
const wikiClean = v => String(v || '').replace(/\{\{Mapper Coords[^}]*\}\}/gi, '').replace(/\[https?:\/\/\S+\s*([^\]]*)\]/g, '').replace(/https?:\/\/\S+/g, '').replace(/\(\s*(?:enter|here|or|and|\s)*\)/gi, '').replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/<br\s*\/?>/gi, ' ').replace(/\{\{[^}]*\}\}|<[^>]+>|'''?/g, '').replace(/\s+/g, ' ').replace(/\s+([,.)])/g, '$1').replace(/[,\s]*\b(?:and|or)[\s.,]*$/i, '').trim();
function wikiBox(src) { const f = {}; String(src).replace(/^[ \t]*\|[ \t]*([a-z_0-9]+)[ \t]*=[ \t]*(.*)$/gm, (m, a, b) => { if (!(a in f)) f[a] = b.trim(); }); return f; }
async function bhLoad(name, force) {
  const c = bhData[name]; if (!force && c && Date.now() - c.t < 20 * 36e5) return c;
  if (bhBusy) return; bhBusy = name; bhErr = ''; bhErrN = ''; bhRe();
  try {
    const W = 'https://tibia.fandom.com/api.php?format=json&formatversion=2&action=query', places = [];
    let cont = '';
    for (let k = 0; k < 4; k++) { // every page linking to the creature, kept if it is in Category:Hunting Places
      const j = await getJ(`${W}&generator=backlinks&gbltitle=${encodeURIComponent(name)}&gblnamespace=0&gbllimit=500&prop=categories&cllimit=max&clcategories=Category:Hunting_Places${cont}`);
      ((j.query && j.query.pages) || []).forEach(p => { if (p.categories && p.categories.length) places.push(p.title); });
      if (!j.continue || !j.continue.gblcontinue) break; cont = '&gblcontinue=' + encodeURIComponent(j.continue.gblcontinue);
    }
    const pages = [];
    for (let i = 0; i < places.length && i < 50; i += 25) {
      const j = await getJ(`${W}&prop=revisions&rvprop=content|timestamp&rvslots=main&titles=${encodeURIComponent(places.slice(i, i + 25).join('|'))}`);
      (j.query.pages || []).forEach(p => { if (p.revisions) pages.push({ title: p.title, src: p.revisions[0].slots.main.content, ts: p.revisions[0].timestamp }); });
    }
    const cj = await getJ(`${W}&prop=revisions&rvprop=content&rvslots=main&redirects=1&titles=${encodeURIComponent(name)}`), cp = cj.query.pages[0], cf = wikiBox(cp.revisions ? cp.revisions[0].slots.main.content : '');
    const re = new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
    const spots = pages.map(p => { const f = wikiBox(p.src), n = (p.src.match(re) || []).length;
      return { name: f.name ? wikiClean(f.name) : p.title, page: p.title, city: wikiClean(f.city), where: wikiClean(f.location).replace(/[.,\s]+$/, ''), voc: wikiClean(f.vocation),
        lk: +wikiClean(f.lvlknights) || 0, lp: +wikiClean(f.lvlpaladins) || 0, lm: +wikiClean(f.lvlmages) || 0, exp: +f.expstar || 0, loot: +f.lootstar || 0,
        best: ['bestloot', 'bestloot2', 'bestloot3'].map(k => wikiClean(f[k])).filter(Boolean), n, named: p.title.toLowerCase().includes(name.toLowerCase()), ts: Date.parse(p.ts) || 0 }; });
    bhData[name] = { t: Date.now(), spots, cr: { hp: wikiClean(cf.hp), exp: wikiClean(cf.exp), cls: wikiClean(cf.bestiaryclass), diff: wikiClean(cf.bestiarylevel), occ: wikiClean(cf.occurrence), charm: wikiClean(cf.charmpoints || ''), where: wikiClean(cf.location) } };
    Object.keys(bhData).forEach(k => { if (Date.now() - bhData[k].t > 7 * 864e5) delete bhData[k]; }); store.set('bhData', bhData);
  } catch (e) { bhErr = errMsg(e); bhErrN = name; }
  bhBusy = ''; bhRe();
}
const ytUrl = q => 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q);
const wikiUrl = t => 'https://tibia.fandom.com/wiki/' + encodeURIComponent(t.replace(/ /g, '_'));
const stars = n => n > 0 ? `<span class="stars" title="${n} of 5">${'★'.repeat(n)}<i>${'★'.repeat(Math.max(0, 5 - n))}</i></span>` : '<span class="note">–</span>';
/* your own Hunt history at a spot (matched by name) */
function huntMine(name, hs = store.get('hunts', [])) { const k = name.toLowerCase(), m = hs.filter(h => h.spawn && (h.spawn.toLowerCase().includes(k) || k.includes(h.spawn.toLowerCase())) && h.hours > 0); if (!m.length) return null; const hrs = m.reduce((a, h) => a + h.hours, 0); return { n: m.length, ph: m.reduce((a, h) => a + h.profit, 0) / hrs, xh: m.filter(h => h.xp).reduce((a, h) => a + h.xp, 0) / Math.max(1e-9, m.filter(h => h.xp).reduce((a, h) => a + h.hours, 0)) }; }
const spotRec = (s, V) => V === 'knight' || V === 'monk' ? s.lk || s.lp || s.lm : V === 'paladin' ? s.lp || s.lk || s.lm : s.lm || s.lp || s.lk; // TibiaWiki's level for a vocation
/* spots for a creature ranked for a level and vocation (Boosted hunt and Hunt prep) */
function bhRank(d, L, V) {
  const rec = s => spotRec(s, V);
  const hs = store.get('hunts', []), mine = s => huntMine(s.name, hs);
  // same solo margin as Suggested hunts: 2 comfortable solo, 0 tough solo (fine as a duo), -1 long outgrown, -2/-4 under the wiki level
  return d.spots.map(s => { const r = rec(s), S = r ? hsSoloLv(r, V, kept.hsC || 'normal') : 0, fit = !r ? 0 : L >= S ? (L > S * 2.2 ? -1 : 2) : L >= r ? 0 : L >= r * .85 ? -2 : -4, my = mine(s);
    return { s, r, S, fit, my, score: (s.named ? 10 : 0) + Math.min(s.n, 10) * .8 + (s.exp + s.loot) * .5 + fit * 1.5 + (my ? 2 : 0) }; }).sort((a, b) => b.score - a.score);
}
const bhTable = (rows, V) => `<table><thead><tr><th>Spot</th><th class="n">Level</th><th>Exp</th><th>Loot</th><th>Your history</th></tr></thead><tbody>${rows.map((x, i) => `<tr${i ? '' : ' class="best"'}${x.fit < 0 && x.fit < -1 ? ' style="opacity:.55"' : ''}>
      <td><b>${esc(x.s.name)}</b>${x.s.city ? ` <small class="note">· ${esc(x.s.city)}</small>` : ''}${x.s.where ? `<br><small class="note">${esc(x.s.where.slice(0, 110))}</small>` : ''}${x.s.best.length ? `<br><small class="note">Best loot: ${esc(x.s.best.join(', '))}</small>` : ''}<div class="lnk"><a class="btn sm yt" href="${esc(ytUrl(`tibia ${x.s.name} hunt ${V}`))}" target="_blank" rel="noopener" title="YouTube videos of ${esc(x.s.name)} (opens your browser)">▶ Watch</a><a class="btn sm" href="${esc(wikiUrl(x.s.page))}" target="_blank" rel="noopener" title="TibiaWiki page: map, creatures, tips">Wiki</a><button class="btn sm pri" data-pp="${esc(x.s.page)}" title="What to wear and hit with here">Prep</button></div></td>
      <td class="n">${x.r ? `<span class="${x.fit > 0 ? 'pos' : x.fit < -1 ? 'neg' : ''}">${x.r}+</span><br><small class="note">solo ~${x.S}</small>` : '–'}${x.fit < -1 ? '<br><small class="neg">too high</small>' : x.fit === 0 && x.r ? '<br><small class="note">tough solo, fine as a duo</small>' : x.fit === -1 ? '<br><small class="note">low for you</small>' : ''}</td>
      <td>${stars(x.s.exp)}</td><td>${stars(x.s.loot)}</td>
      <td>${x.my ? `<b class="${x.my.ph < 0 ? 'neg' : 'pos'}">${gp(x.my.ph)}/h</b><br><small class="note">${x.my.n} hunt${x.my.n > 1 ? 's' : ''}${x.my.xh > 0 ? ` · ${gp(x.my.xh)} exp/h` : ''}</small>` : '<small class="note">–</small>'}</td></tr>`).join('')}</tbody></table>`;
tool('boosthunt', 'Live', 'Boosted hunt', `
<p class="lead">Where to hunt today's boosted creature (more exp and loot, faster respawn until server save). Spots come from TibiaWiki's hunting places, ranked for your level and vocation, with your own Hunt history where you've been before.</p>
<div class="cols"><div><div class="card" id="bhTop"></div>
  <div class="card"><h2>You</h2><div class="g2">
  <div><label for="bhV">Vocation</label><select id="bhV" data-keep>${opts(VOCS, 'knight')}</select></div>
  <div><label for="bhL">Level</label><input id="bhL" type="number" min="1" value="300" data-keep></div></div>
  <div class="row" id="bhChars" style="margin-top:8px"></div></div></div>
<div class="card" id="bhOut"></div></div>`, () => {
  const c = boosted && boosted.c, name = bhPick || (c && c.name);
  if (!name) { $('bhTop').innerHTML = '<p class="note">Loading today\'s boosted creature…</p>'; $('bhOut').innerHTML = ''; if (!boostBusy) loadBoosted(); return; }
  const d = bhData[name]; if ((!d || Date.now() - d.t > 20 * 36e5) && !bhBusy && bhErrN !== name) bhLoad(name);
  wikiNeed([name], () => rerun('boosthunt'));
  const cr = d && d.cr;
  $('bhTop').innerHTML = `<div class="tiph">${wikiSpr(name, c && c.name === name ? c.image_url : '', 64)}<div><b style="font-size:16px">${esc(name)}</b><br><small>${c && c.name === name ? 'Boosted until server save, ' + until(nextSS()) : 'Not boosted today'}</small></div></div>
    ${cr ? `<div class="figs">${fig('Hit points', esc(cr.hp || '?'))}${fig('Exp', esc(cr.exp || '?'), 'gold')}${cr.cls ? fig('Bestiary', esc(cr.cls)) : ''}${cr.diff ? fig('Difficulty', esc(cr.diff)) : ''}${cr.charm ? fig('Charm points', esc(cr.charm)) : ''}</div>` : ''}
    <div class="row">${bhPick && !(c && c.name === bhPick) ? '<button class="btn sm pri" id="bhBack">Back to today’s boosted</button>' : ''}<button class="btn sm" id="bhRef">Refresh from TibiaWiki</button><a class="btn sm yt" href="${esc(ytUrl(`tibia ${name} hunt`))}" target="_blank" rel="noopener">▶ Videos of ${esc(name)}</a><a class="btn sm" href="${esc(wikiUrl(name))}" target="_blank" rel="noopener">Wiki</a></div>`;
  if ($('bhBack')) $('bhBack').onclick = () => { bhPick = ''; run('boosthunt'); };
  $('bhRef').onclick = () => { bhErr = bhErrN = ''; bhLoad(name, true); };
  const known = Object.values(chars).filter(x => x.level).slice(0, 8);
  $('bhChars').innerHTML = known.length ? '<small class="note" style="width:100%">Fill from a character:</small>' + known.map(x => `<button class="btn sm" data-bc="${esc(x.name)}">${esc(x.name)} (${x.level})</button>`).join('') : '';
  $('bhChars').querySelectorAll('[data-bc]').forEach(b => b.onclick = () => { const x = Object.values(chars).find(v => v.name === b.dataset.bc), v = /knight/i.test(x.voc) ? 'knight' : /paladin/i.test(x.voc) ? 'paladin' : /sorc/i.test(x.voc) ? 'sorcerer' : /druid/i.test(x.voc) ? 'druid' : /monk/i.test(x.voc) ? 'monk' : $('bhV').value;
    $('bhL').value = x.level; $('bhV').value = v; kept.bhL = String(x.level); kept.bhV = v; store.set('inputs', kept); run('boosthunt'); });
  if (bhBusy) { $('bhOut').innerHTML = `<h2>Hunting spots</h2><p class="note">Looking up ${esc(name)} on TibiaWiki…</p>`; return; }
  if (bhErr && bhErrN === name) { $('bhOut').innerHTML = `<h2>Hunting spots</h2><p class="err">Could not reach TibiaWiki: ${bhErr}</p>`; return; }
  if (!d) { $('bhOut').innerHTML = '<h2>Hunting spots</h2><p class="note">Loading…</p>'; return; }
  const L = Math.max(1, val('bhL')), V = $('bhV').value, rows = bhRank(d, L, V);
  $('bhOut').innerHTML = `<h2>Hunting spots for ${esc(name)} <small class="note">${rows.length} on TibiaWiki</small></h2>
    ${rows.length ? bhTable(rows, V) : '<p class="note">TibiaWiki lists no hunting place for it. Check its creature page for where it spawns.</p>'}
    ${cr && cr.where ? `<h4>Where it lives (TibiaWiki)</h4><p class="note">${esc(cr.where.slice(0, 600))}</p>` : ''}
    <p class="note">Ranked by how much the spot is about ${esc(name)} (spots named after it first), its exp and loot rating, and whether your level fits the recommendation for ${esc(V)}s. Ratings are TibiaWiki's (1–5 stars); pages last edited ${d.spots.length ? ukT(Math.max(...d.spots.map(s => s.ts)), { day: '2-digit', month: 'short', year: 'numeric' }) : '–'} at the newest. Fetched ${ukT(d.t)}.</p>`;
  $('bhOut').querySelectorAll('[data-pp]').forEach(b => b.onclick = () => prepSpot(b.dataset.pp));
}, () => {});

/* background: hourly market refresh while any price alert is set */
setInterval(() => {
  if (!Object.keys(mkAl).length || mkBusy) return;
  const c = mkVals[mkW]; if (!c || Date.now() - c.t > 36e5) { const miss = Object.keys(mkAl).map(Number).filter(id => !mkWatch.includes(id)); if (miss.length) { mkWatch.push(...miss); store.set('mkWatch', mkWatch); } mkRefresh(); }
}, 5 * 6e4);


/* background: alerts and live countdowns */
setInterval(() => {
  checkBosses(); checkRems();
  if (fr.length && Date.now() - frLast > 3 * 6e4) pollFriends();
  ['daily', 'boss', 'timers'].forEach(id => { if (onNow(id)) run(id); });
}, 20000);
setTimeout(() => { checkBosses(); checkRems(); if (fr.length) pollFriends(); }, 3000);
