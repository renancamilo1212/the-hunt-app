/* ---------- Suggested gear: the best equipment per slot for your character's vocation and level ---------- */
let sgPx = store.get('sgPx', {}), sgMsg = '', sgBusy = false, sgPxBusy = false;
const sgK = n => n >= 1e6 ? +(n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + 'kk' : n >= 1e3 ? Math.round(n / 1e3) + 'k' : String(Math.round(n));
/* per-piece budget for a level: Cheap / Balanced / Expensive */
const sgBudget = (t, L) => t === 'cheap' ? Math.max(30e3, L * 1e3) : t === 'expensive' ? 0 : Math.max(200e3, L * 1e4); // 0 = no cap
const sgName = n => mkItems && mkItems.find(i => i.name.toLowerCase() === n.toLowerCase());
/* Price of an item on your world, best source first: your own screenshot when it is newer than TibiaMarket's scan; TibiaMarket's 30-day average
   (or cheapest offer) on your world, however old; other worlds; TibiaWiki. Other worlds only fill gaps: checked against real price history,
   a 75-day-old price from the same world was typically 2–4% off, fresh prices from other worlds 15–22%. */
function sgPick(mine, c, est, wiki) {
  const mk = !c ? 0 : c.avg > 0 ? c.avg : c.so > 0 ? c.so : 0;
  if (mine && (!mk || !c.at || mine.t > c.at)) return { p: mine.p, src: 'you', t: mine.t };
  if (mk) return { p: mk, src: 'market', t: c.at || 0 };
  if (est && est.p > 0) return { p: est.p, src: 'worlds', t: 0 };
  return { p: wiki || 0, src: wiki > 0 ? 'wiki' : '', t: 0 };
}
let sgEst = store.get('sgEst', {}), sgFail = 0;
const sgPrice = (it, w = mkW) => { const n = it.n.toLowerCase(), m = sgName(it.n); return sgPick(m && myBuy(m.id, w), (sgPx[w] || {})[n], (sgEst[w] || {})[n], it.p); };
const sgMed = a => { a = [...a].sort((x, y) => x - y); return a.length % 2 ? a[a.length >> 1] : Math.round(Math.sqrt(a[a.length / 2 - 1] * a[a.length / 2])); };
const sgOld = (c, n) => { const x = c[n]; return !x || x.at == null || Date.now() - x.t > 3 * 864e5; }; // not fetched in the last 3 days
const sgGap = (w, n) => { const x = (sgPx[w] || {})[n], e = (sgEst[w] || {})[n]; return x && !(x.avg > 0 || x.so > 0) && (!e || Date.now() - e.t > 14 * 864e5); }; // no price on your world
/* fetch prices for the likely candidates on your world (cached 3 days), then estimate the missing ones from the 3 most recently scanned worlds */
async function sgFetchPx(items, w = mkW, force) {
  const c = sgPx[w] = sgPx[w] || {}, key = it => it.name.toLowerCase(), need = items.filter(it => force || sgOld(c, key(it)));
  for (let i = 0; i < need.length; i += 40) {
    const part = need.slice(i, i + 40), out = await mkValues(part.map(x => x.id), w);
    part.forEach(it => { const v = out[it.id]; c[key(it)] = { so: v ? v.sell_offer : 0, avg: v ? v.month_average_sell : 0, at: v && v.time ? v.time * 1000 : 0, t: Date.now() }; });
    store.set('sgPx', sgPx);
  }
  const gaps = items.filter(it => sgGap(w, key(it))); if (!gaps.length) return;
  await mkSlot();
  const when = x => Date.parse(/Z|[+]\d/.test(x.last_update) ? x.last_update : x.last_update + 'Z') || 0;
  const ws = (await getJ(MK + 'world_data')).filter(x => x.name !== w).sort((x, y) => when(y) - when(x)).slice(0, 3).map(x => x.name), got = {};
  for (const o of ws) for (let i = 0; i < gaps.length; i += 40) {
    const part = gaps.slice(i, i + 40), out = await mkValues(part.map(x => x.id), o);
    part.forEach(it => { const v = out[it.id], p = v && (v.month_average_sell > 0 ? v.month_average_sell : v.sell_offer); if (p > 0) (got[key(it)] = got[key(it)] || []).push(p); });
  }
  const e = sgEst[w] = sgEst[w] || {}; gaps.forEach(it => { const l = got[key(it)]; e[key(it)] = { p: l ? sgMed(l) : 0, t: Date.now() }; }); store.set('sgEst', sgEst);
}
function sgAutoPx(voc, lvl, o) {
  if (sgPxBusy || !mkItems || !gear || Date.now() - sgFail < 6e5) return; // after a failure, leave it 10 minutes
  const its = [...new Set(gearSuggest(voc, lvl, o).flatMap(s => s.top.map(x => x.it.n)))].map(sgName).filter(Boolean), w = mkW, c = sgPx[w] || {};
  if (!its.some(it => sgOld(c, it.name.toLowerCase()) || sgGap(w, it.name.toLowerCase()))) return;
  sgPxBusy = true; sgMsg = `Fetching ${esc(w)} market prices…`; rerun('mygear');
  sgFetchPx(its, w).then(() => { sgMsg = ''; }).catch(e => { sgFail = Date.now(); sgMsg = 'Could not reach TibiaMarket: ' + errMsg(e) + '. Using the prices already known.'; }).finally(() => { sgPxBusy = false; rerun('mygear'); });
}
/* where a price came from and how old it is */
const sgSrc = p => p.src === 'you' ? 'your screenshot, ' + agoS(p.t) : p.src === 'market' ? 'market' + (p.t ? ', ' + agoS(p.t) : '') : p.src === 'worlds' ? 'guess from other worlds' : 'wiki guess';
/* worth a screenshot: no price from your world in the last 7 days (14 for your own screenshots) */
const sgWants = (p, now = Date.now()) => !((p.src === 'you' && now - p.t < 14 * 864e5) || (p.src === 'market' && now - p.t < 7 * 864e5));
tool('mygear', 'Planners', 'Suggested gear', `
<p class="lead">The best equipment in every slot for your vocation and level, from TibiaWiki's item data: weapon damage, armor, skill and magic level bonuses, protections and imbuement slots. Your character from the top bar fills it in.</p>
<div class="card"><div class="g4">
  <div><label for="sgV">Vocation</label><select id="sgV" data-keep>${opts(VOCS, 'knight')}</select></div>
  <div><label for="sgL">Level</label><input id="sgL" type="number" min="1" value="300" data-keep></div>
  <div id="sgWw"><label for="sgW">Weapon skill</label><select id="sgW" data-keep>${opts([['sword', 'Sword'], ['axe', 'Axe'], ['club', 'Club']], 'sword')}</select></div>
  <div><label for="sgT">Budget</label><select id="sgT" data-keep>${opts([['cheap', 'Cheap'], ['balanced', 'Balanced'], ['expensive', 'Expensive']], 'balanced')}</select></div>
  <div><label for="sgM">Tune protections for</label><select id="sgM" data-keep>${opts([['gen', 'General hunting'], ['prep', 'My Hunt prep target']], 'gen')}</select></div></div>
  <div class="row" style="margin-top:10px"><label class="ctl"><input type="checkbox" id="sgN" data-keep> Also show upgrades up to 100 levels ahead</label><span style="flex:1"></span>
  <button class="btn sm" id="sgPx">Refresh prices</button><button class="btn sm" id="sgRe">Refresh item data</button></div>
  <p class="note" id="sgHd"></p></div>
<details class="card sgneed" id="sgNeed" hidden></details>
<div id="sgOut" class="sgrid"></div>`, () => {
  if (!gear && !gearBusy) gearLoad().catch(e => { sgMsg = errMsg(e); rerun('mygear'); });
  const voc = $('sgV').value, lvl = +$('sgL').value || 0, skill = $('sgW').value;
  $('sgWw').hidden = voc !== 'knight';
  let take = null, tgt = '';
  if ($('sgM').value === 'prep') { const l = (typeof prepList === 'function' && prepList()) || []; const mx = l.length ? prepMix(l.map(x => ({ c: x.c, w: x.w }))) : null; if (mx && mx.n) { take = Object.fromEntries(mx.take); tgt = prepSel.kind === 'spot' ? prepSel.page : l.map(x => x.n).join(', '); } }
  $('sgHd').innerHTML = `${({ cheap: 'Cheap', balanced: 'Balanced', expensive: 'Expensive' })[$('sgT').value]}: ${$('sgT').value === 'expensive' ? 'no price cap' : 'up to ~' + sgK(sgBudget($('sgT').value, +$('sgL').value || 0)) + ' a piece'}. Collector items (Golden Helmet, The Epiphany…) are never suggested. ${me && me.name ? `For <b class="gold">${esc(me.name)}</b> (from the top bar). ` : 'Set your character in the top bar and this fills itself in. '}${$('sgM').value === 'prep' ? (tgt ? `Protections weighted for <b>${esc(tgt)}</b>.` : 'No Hunt prep target yet: using general protections.') : ''} ${sgMsg}`;
  if (!gear) { $('sgOut').innerHTML = `<div class="card"><p class="note">${gearProg || 'Loading the equipment list from TibiaWiki (once, about a minute, kept for two weeks)…'}</p></div>`; return; }
  const tier = $('sgT').value, w = mkW, price = it => sgPrice(it, w).p, base = { skill, take, price, budget: sgBudget(tier, lvl), unknownOk: tier === 'expensive' };
  const now = gearSuggest(voc, lvl, { ...base, n: 3 }), next = $('sgN').checked ? gearSuggest(voc, lvl + 100, { ...base, budget: sgBudget(tier, lvl + 100), n: 6 }) : [];
  const px = it => { const p = sgPrice(it, w); return p.p > 0 ? `<span class="gold">~${sgK(p.p)}</span> <small class="note${p.src === 'you' ? ' pos' : ''}">${sgSrc(p)}</small>` : p.p < 0 ? '<small class="note">price: negotiable</small>' : ''; };
  sgAutoPx(voc, lvl, { skill, take, price, unknownOk: true, n: 12 });
  const row = (it, best) => { const m = sgName(it.n);
    return `<div class="sgi${best ? ' best' : ''}">${m ? spr(m, 32) : wikiSpr(it.n, '', 32)}<div><b>${esc(it.n)}</b>${it.l ? ` <small class="note">lvl ${it.l}</small>` : ''} ${px(it)}<br><small class="note">${gearStats(it).join(' · ')}</small>${it.r ? `<br><small>${gearRes(it)}</small>` : ''}</div>
      <div class="sgb">${m ? `<button class="btn sm" data-sgm="${m.id}" title="Price on ${esc(w)}" aria-label="Market price of ${esc(it.n)}">Market</button>` : ''}<a class="btn sm" href="${esc(wikiUrl(it.n))}" target="_blank" rel="noopener" title="TibiaWiki">Wiki</a></div></div>`; };
  const seen = [];
  $('sgOut').innerHTML = now.map(s => { const up = (next.find(x => x.slot === s.slot) || { top: [] }).top.filter(x => (x.it.l || 0) > lvl && x.s > s.top[0].s).slice(0, 2); seen.push(...s.top.map(x => x.it), ...up.map(x => x.it));
    return `<div class="card"><h2>${s.slot}</h2>${s.top.map((x, i) => row(x.it, !i)).join('')}${up.length ? `<h4>Upgrades ahead</h4>${up.map(x => row(x.it)).join('')}` : ''}</div>`; }).join('') || '<div class="card"><p class="note">Nothing found for that vocation and level.</p></div>';
  $('sgOut').querySelectorAll('[data-sgm]').forEach(b => b.onclick = () => mkLook(+b.dataset.sgm, 'mygear'));
  const nd = $('sgNeed'), want = [...new Set(seen)].map(it => ({ it, m: sgName(it.n), p: sgPrice(it, w) })).filter(x => x.m && sgWants(x.p));
  nd.hidden = !(window.desk && window.desk.shotLatest) || !want.length || sgPxBusy;
  nd.innerHTML = `<summary>${want.length} item${want.length > 1 ? 's' : ''} could use a fresh ${esc(w)} price</summary><p class="note">In Tibia, open one in the Market and press your screenshot hotkey, on its offers or Details. The app reads the price and the item drops off this list.</p><div class="sgw">${want.map(x => `<button class="btn sm" data-sgm="${x.m.id}">${spr(x.m, 24)}<span>${esc(x.it.n)}<small class="note">${x.p.p > 0 ? '~' + sgK(x.p.p) + ' · ' + sgSrc(x.p) : 'no price'}</small></span></button>`).join('')}</div>`;
  nd.querySelectorAll('[data-sgm]').forEach(b => b.onclick = () => mkLook(+b.dataset.sgm, 'mygear')); sprFix(nd);
  bossFix($('sgOut')); wikiNeed(now.flatMap(s => s.top.map(x => x.it.n)).filter(n => !sgName(n)), () => rerun('mygear'));
  if (!mkItems && !sgBusy) { sgBusy = true; loadItems().then(() => rerun('mygear')).catch(() => {}).finally(() => { sgBusy = false; }); }
}, () => {
  $('sgRe').onclick = () => { gear = null; sgMsg = ''; gearLoad(true).catch(e => { sgMsg = errMsg(e); }).finally(() => rerun('mygear')); run('mygear'); };
  $('sgPx').onclick = async () => {
    try {
      await loadItems();
      const its = [...new Set([...$('sgOut').querySelectorAll('.sgi b')].map(b => b.textContent))].map(sgName).filter(Boolean);
      if (!its.length) return toast('None of these are on the Market');
      sgPxBusy = true; sgFail = 0; sgMsg = `Fetching ${esc(mkW)} prices…`; run('mygear');
      await sgFetchPx(its, mkW, true);
      sgMsg = `Prices from TibiaMarket (${esc(mkW)}), ${ukT(Date.now(), { hour: '2-digit', minute: '2-digit' })}.`;
    } catch (e) { sgMsg = 'Could not reach TibiaMarket: ' + errMsg(e); }
    sgPxBusy = false;
    run('mygear');
  };
});
