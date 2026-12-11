/* ---------- Suggested gear: the best equipment per slot for your character's vocation and level ---------- */
let sgPx = store.get('sgPx', {}), sgMsg = '', sgBusy = false, sgPxBusy = false;
const sgK = n => n >= 1e6 ? +(n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + 'kk' : n >= 1e3 ? Math.round(n / 1e3) + 'k' : String(Math.round(n));
/* per-piece budget for a level: Cheap / Balanced / Expensive */
const sgBudget = (t, L) => t === 'cheap' ? Math.max(30e3, L * 1e3) : t === 'expensive' ? 0 : Math.max(200e3, L * 1e4); // 0 = no cap
/* price of an item on your world: TibiaMarket's 30-day average sell (or cheapest offer), else TibiaWiki's estimate */
const sgPrice = (it, w = mkW) => { const c = (sgPx[w] || {})[it.n.toLowerCase()]; if (c && (c.avg > 0 || c.so > 0)) return { p: c.avg || c.so, src: 'market' }; return it.p > 0 ? { p: it.p, src: 'wiki' } : { p: it.p || 0, src: '' }; };
const sgName = n => mkItems && mkItems.find(i => i.name.toLowerCase() === n.toLowerCase());
/* fetch prices for the likely candidates on your world (cached 3 days; TibiaMarket allows 5 requests a minute) */
async function sgFetchPx(items, w = mkW, force) {
  const c = sgPx[w] = sgPx[w] || {}, need = items.filter(it => { const x = c[it.name.toLowerCase()]; return force || !x || Date.now() - x.t > 3 * 864e5; });
  if (!need.length) return 0;
  for (let i = 0; i < need.length; i += 40) {
    const out = await mkValues(need.slice(i, i + 40).map(x => x.id), w);
    need.slice(i, i + 40).forEach(it => { const v = out[it.id]; c[it.name.toLowerCase()] = { so: v ? v.sell_offer : 0, avg: v ? v.month_average_sell : 0, t: Date.now() }; });
    store.set('sgPx', sgPx);
  }
  return need.length;
}
function sgAutoPx(voc, lvl, o) {
  if (sgPxBusy || !mkItems || !gear) return;
  const its = [...new Set(gearSuggest(voc, lvl, o).flatMap(s => s.top.map(x => x.it.n)))].map(sgName).filter(Boolean), w = mkW, c = sgPx[w] || {};
  if (!its.some(it => { const x = c[it.name.toLowerCase()]; return !x || Date.now() - x.t > 3 * 864e5; })) return;
  sgPxBusy = true; sgMsg = `Fetching ${esc(w)} market prices…`; rerun('mygear');
  sgFetchPx(its, w).then(() => { sgMsg = ''; }).catch(e => { sgMsg = 'Could not reach TibiaMarket: ' + errMsg(e) + '. Using TibiaWiki estimates.'; }).finally(() => { sgPxBusy = false; rerun('mygear'); });
}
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
  const px = it => { const p = sgPrice(it, w); return p.p > 0 ? `<span class="gold" title="${p.src === 'market' ? 'TibiaMarket 30-day average on ' + esc(w) : 'TibiaWiki estimate'}">~${sgK(p.p)}</span> <small class="note">${p.src === 'market' ? 'market' : 'wiki est.'}</small>` : p.p < 0 ? '<small class="note">price: negotiable</small>' : ''; };
  sgAutoPx(voc, lvl, { skill, take, price, unknownOk: true, n: 12 });
  const row = (it, best) => { const m = sgName(it.n);
    return `<div class="sgi${best ? ' best' : ''}">${m ? spr(m, 32) : wikiSpr(it.n, '', 32)}<div><b>${esc(it.n)}</b>${it.l ? ` <small class="note">lvl ${it.l}</small>` : ''} ${px(it)}<br><small class="note">${gearStats(it).join(' · ')}</small>${it.r ? `<br><small>${gearRes(it)}</small>` : ''}</div>
      <div class="sgb">${m ? `<button class="btn sm" data-sgm="${m.id}" title="Price on ${esc(w)}" aria-label="Market price of ${esc(it.n)}">Market</button>` : ''}<a class="btn sm" href="${esc(wikiUrl(it.n))}" target="_blank" rel="noopener" title="TibiaWiki">Wiki</a></div></div>`; };
  $('sgOut').innerHTML = now.map(s => { const up = (next.find(x => x.slot === s.slot) || { top: [] }).top.filter(x => (x.it.l || 0) > lvl && x.s > s.top[0].s).slice(0, 2);
    return `<div class="card"><h2>${s.slot}</h2>${s.top.map((x, i) => row(x.it, !i)).join('')}${up.length ? `<h4>Upgrades ahead</h4>${up.map(x => row(x.it)).join('')}` : ''}</div>`; }).join('') || '<div class="card"><p class="note">Nothing found for that vocation and level.</p></div>';
  $('sgOut').querySelectorAll('[data-sgm]').forEach(b => b.onclick = () => mkLook(+b.dataset.sgm, 'mygear'));
  bossFix($('sgOut')); wikiNeed(now.flatMap(s => s.top.map(x => x.it.n)).filter(n => !sgName(n)), () => rerun('mygear'));
  if (!mkItems && !sgBusy) { sgBusy = true; loadItems().then(() => rerun('mygear')).catch(() => {}).finally(() => { sgBusy = false; }); }
}, () => {
  $('sgRe').onclick = () => { gear = null; sgMsg = ''; gearLoad(true).catch(e => { sgMsg = errMsg(e); }).finally(() => rerun('mygear')); run('mygear'); };
  $('sgPx').onclick = async () => {
    try {
      await loadItems();
      const its = [...new Set([...$('sgOut').querySelectorAll('.sgi b')].map(b => b.textContent))].map(sgName).filter(Boolean);
      if (!its.length) return toast('None of these are on the Market');
      sgPxBusy = true; sgMsg = `Fetching ${esc(mkW)} prices…`; run('mygear');
      await sgFetchPx(its, mkW, true);
      sgMsg = `Prices from TibiaMarket (${esc(mkW)}), ${ukT(Date.now(), { hour: '2-digit', minute: '2-digit' })}.`;
    } catch (e) { sgMsg = 'Could not reach TibiaMarket: ' + errMsg(e); }
    sgPxBusy = false;
    run('mygear');
  };
});
