/* ---------- Suggested gear: the best equipment per slot for your character's vocation and level ---------- */
let sgPx = store.get('sgPx', {}), sgMsg = '', sgBusy = false;
const sgName = n => mkItems && mkItems.find(i => i.name.toLowerCase() === n.toLowerCase());
tool('mygear', 'Planners', 'Suggested gear', `
<p class="lead">The best equipment in every slot for your vocation and level, from TibiaWiki's item data: weapon damage, armor, skill and magic level bonuses, protections and imbuement slots. Your character from the top bar fills it in.</p>
<div class="card"><div class="g4">
  <div><label for="sgV">Vocation</label><select id="sgV" data-keep>${opts(VOCS, 'knight')}</select></div>
  <div><label for="sgL">Level</label><input id="sgL" type="number" min="1" value="300" data-keep></div>
  <div id="sgWw"><label for="sgW">Weapon skill</label><select id="sgW" data-keep>${opts([['sword', 'Sword'], ['axe', 'Axe'], ['club', 'Club']], 'sword')}</select></div>
  <div><label for="sgM">Tune protections for</label><select id="sgM" data-keep>${opts([['gen', 'General hunting'], ['prep', 'My Hunt prep target']], 'gen')}</select></div></div>
  <div class="row" style="margin-top:10px"><label class="ctl"><input type="checkbox" id="sgN" data-keep> Also show upgrades up to 100 levels ahead</label><span style="flex:1"></span>
  <button class="btn sm" id="sgPx">Market prices</button><button class="btn sm" id="sgRe">Refresh item data</button></div>
  <p class="note" id="sgHd"></p></div>
<div id="sgOut" class="sgrid"></div>`, () => {
  if (!gear && !gearBusy) gearLoad().catch(e => { sgMsg = errMsg(e); rerun('mygear'); });
  const voc = $('sgV').value, lvl = +$('sgL').value || 0, skill = $('sgW').value;
  $('sgWw').hidden = voc !== 'knight';
  let take = null, tgt = '';
  if ($('sgM').value === 'prep') { const l = (typeof prepList === 'function' && prepList()) || []; const mx = l.length ? prepMix(l.map(x => ({ c: x.c, w: x.w }))) : null; if (mx && mx.n) { take = Object.fromEntries(mx.take); tgt = prepSel.kind === 'spot' ? prepSel.page : l.map(x => x.n).join(', '); } }
  $('sgHd').innerHTML = `${me && me.name ? `For <b class="gold">${esc(me.name)}</b> (from the top bar). ` : 'Set your character in the top bar and this fills itself in. '}${$('sgM').value === 'prep' ? (tgt ? `Protections weighted for <b>${esc(tgt)}</b>.` : 'No Hunt prep target yet: using general protections.') : ''} ${sgMsg}`;
  if (!gear) { $('sgOut').innerHTML = `<div class="card"><p class="note">${gearProg || 'Loading the equipment list from TibiaWiki (once, about a minute, kept for two weeks)…'}</p></div>`; return; }
  const now = gearSuggest(voc, lvl, { skill, take, n: 3 }), next = $('sgN').checked ? gearSuggest(voc, lvl + 100, { skill, take, n: 6 }) : [];
  const w = mkW, px = n => { const p = (sgPx[w] || {})[n.toLowerCase()]; return p ? `<span class="gold">${p.so > 0 ? gp(p.so) : 'no offers'}</span>` : ''; };
  const row = (it, best) => { const m = sgName(it.n);
    return `<div class="sgi${best ? ' best' : ''}">${m ? spr(m, 32) : wikiSpr(it.n, '', 32)}<div><b>${esc(it.n)}</b>${it.l ? ` <small class="note">lvl ${it.l}</small>` : ''} ${px(it.n)}<br><small class="note">${gearStats(it).join(' · ')}</small>${it.r ? `<br><small>${gearRes(it)}</small>` : ''}</div>
      <a class="btn sm" href="${esc(wikiUrl(it.n))}" target="_blank" rel="noopener" title="TibiaWiki">Wiki</a></div>`; };
  $('sgOut').innerHTML = now.map(s => { const up = (next.find(x => x.slot === s.slot) || { top: [] }).top.filter(x => (x.it.l || 0) > lvl && x.s > s.top[0].s).slice(0, 2);
    return `<div class="card"><h2>${s.slot}</h2>${s.top.map((x, i) => row(x.it, !i)).join('')}${up.length ? `<h4>Upgrades ahead</h4>${up.map(x => row(x.it)).join('')}` : ''}</div>`; }).join('') || '<div class="card"><p class="note">Nothing found for that vocation and level.</p></div>';
  bossFix($('sgOut')); wikiNeed(now.flatMap(s => s.top.map(x => x.it.n)).filter(n => !sgName(n)), () => rerun('mygear'));
  if (!mkItems && !sgBusy) { sgBusy = true; loadItems().then(() => rerun('mygear')).catch(() => {}).finally(() => { sgBusy = false; }); }
}, () => {
  $('sgRe').onclick = () => { gear = null; sgMsg = ''; gearLoad(true).catch(e => { sgMsg = errMsg(e); }).finally(() => rerun('mygear')); run('mygear'); };
  $('sgPx').onclick = async () => {
    try {
      await loadItems();
      const names = [...$('sgOut').querySelectorAll('.sgi b')].map(b => b.textContent), its = [...new Set(names.map(sgName).filter(Boolean))];
      if (!its.length) return toast('None of these are on the Market');
      sgMsg = `Fetching ${esc(mkW)} prices…`; run('mygear');
      const out = {};
      for (let i = 0; i < its.length; i += 40) Object.assign(out, await mkValues(its.slice(i, i + 40).map(x => x.id)));
      const w = sgPx[mkW] = sgPx[mkW] || {}; its.forEach(it => { const v = out[it.id]; w[it.name.toLowerCase()] = { so: v ? v.sell_offer : 0, t: Date.now() }; }); store.set('sgPx', sgPx);
      sgMsg = `Cheapest sell offers on ${esc(mkW)}, ${ukT(Date.now(), { hour: '2-digit', minute: '2-digit' })}.`;
    } catch (e) { sgMsg = 'Could not reach TibiaMarket: ' + errMsg(e); }
    run('mygear');
  };
});
