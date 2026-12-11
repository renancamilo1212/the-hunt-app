/* ---------- Hunt prep: what hits you, what they're weak to, and what to bring ---------- */
let prepSel = store.get('prepSel', { kind: 'mix', list: [] }), prepBusy = '', prepErr = '';
const prepSave = () => store.set('prepSel', prepSel);
function prepSpot(page) { prepSel = { kind: 'spot', page, list: [] }; prepErr = ''; prepSave(); show('prep'); rerun('prep'); }
function prepCreature(name, add) {
  if (!add || prepSel.kind !== 'mix') prepSel = { kind: 'mix', list: [] };
  if (!prepSel.list.some(x => crKey(x.n) === crKey(name))) prepSel.list.push({ n: name, w: 1 });
  prepErr = ''; prepSave(); show('prep'); rerun('prep');
}
const imbCost = (name, tier = 2) => { // Market prices you've fetched in Imbuements; null if any are missing
  const m = D.imbues.find(x => x[0] === name); if (!m) return null; let t = D.imbueFee[tier];
  for (let g = 0; g <= tier; g++) for (const [q, it] of m[3 + g]) { const p = prices[it]; if (!(p > 0)) return null; t += q * p; }
  return t;
};
const elBar = (e, v, max, txt) => `<div class="elb"><span class="eln">${elIco(e)}${ELN[e]}</span><span class="elt"><b style="width:${Math.max(2, Math.min(100, v / max * 100)).toFixed(1)}%;background:${ELC[e]}"></b></span><span class="elv">${txt}</span></div>`;
function prepList() { // [{ n, w, c }] for what's selected
  if (prepSel.kind === 'spot') { const s = spotData[crKey(prepSel.page)]; return s ? s.cs.map(x => ({ n: x.n, w: x.w, c: crGet(x.n) })) : null; }
  return prepSel.list.map(x => ({ n: x.n, w: x.w, c: crGet(x.n) }));
}
tool('prep', 'Live', 'Hunt prep', `
<p class="lead">Pick a creature or a hunting spot. You get the damage you'll take, what they're weak to, and what to bring: protection imbuements, gear, attack element and charms. Data from TibiaWiki.</p>
<div class="card"><div class="row"><input id="ppQ" list="ppL" placeholder="Creature or hunting spot, e.g. Dragon Lord or Brimstone Bug Caves" autocomplete="off" style="flex:1;min-width:14em"><datalist id="ppL"></datalist>
  <button class="btn pri" id="ppGo">Prep</button><button class="btn" id="ppAdd" title="Add the creature to the current list instead of starting a new one">Add to mix</button></div>
  <div id="ppHead"></div></div>
<div id="ppOut"></div>`, () => {
  if (!prepNames && !prepNamesBusy) prepNamesLoad().then(() => rerun('prep')).catch(() => {});
  if (prepNames && $('ppL').childElementCount === 0) $('ppL').innerHTML = [...prepNames.sp.map(n => `<option value="${esc(n)}">Hunting spot</option>`), ...prepNames.cr.map(n => `<option value="${esc(n)}">Creature</option>`)].join('');
  if (!gear && !gearBusy) gearLoad().then(() => rerun('prep')).catch(() => {});
  const head = $('ppHead'), out = $('ppOut');
  if (prepSel.kind === 'spot' && !spotData[crKey(prepSel.page)]) {
    if (!prepBusy && !prepErr) { prepBusy = 'spot'; spotLoad(prepSel.page).catch(e => { prepErr = errMsg(e); }).finally(() => { prepBusy = ''; rerun('prep'); }); }
    head.innerHTML = prepErr ? `<p class="err">${prepErr}</p>` : `<p class="note">Reading ${esc(prepSel.page)} on TibiaWiki…</p>`; out.innerHTML = ''; return;
  }
  const list = prepList() || [];
  if (!list.length && prepSel.kind === 'spot') { const s = spotData[crKey(prepSel.page)]; head.innerHTML = `<div class="pph"><div><b class="hname">${esc(s.name)}</b><small class="note">${esc(s.city || '')}</small></div><div class="row"><a class="btn sm" href="${esc(wikiUrl(s.page))}" target="_blank" rel="noopener">Wiki</a></div></div><p class="note">TibiaWiki doesn't list the creatures for this spot, so there's nothing to prep from. Its wiki page may say more, or prep the creatures one by one.</p>`; out.innerHTML = ''; return; }
  if (!list.length) { head.innerHTML = '<p class="note">Nothing picked yet. Try a spot from Boosted hunt ("Prep") or type a creature.</p>'; out.innerHTML = ''; return; }
  const miss = list.filter(x => !x.c && !(crData[crKey(x.n)] || {}).miss).map(x => x.n);
  if (miss.length && !prepBusy && !prepErr) { prepBusy = 'cr'; crLoad(miss).catch(e => { prepErr = errMsg(e); }).finally(() => { prepBusy = ''; rerun('prep'); }); }
  wikiNeed(list.map(x => x.n), () => rerun('prep'));
  const sp = prepSel.kind === 'spot' ? spotData[crKey(prepSel.page)] : null, title = sp ? sp.name : list.length === 1 ? list[0].n : 'Custom mix';
  const voc = (me && me.voc) || kept.ppV || 'knight', lvl = (me && me.level) || 0;
  head.innerHTML = `<div class="pph"><div><b class="hname">${esc(title)}</b><small class="note">${sp ? `${esc(sp.city || '')}${sp.lk ? ` · Level ${voc === 'knight' ? sp.lk : voc === 'paladin' ? sp.lp : sp.lm}+ for ${voc}s` : ''}` : `${list.length} creature${list.length > 1 ? 's' : ''}`}${me ? ` · advice for ${esc(me.name)}${lvl ? ', level ' + lvl : ''} ${esc(voc)}` : ''}</small></div>
    <div class="row"><button class="btn sm" id="ppPin">Pin to overlay</button>${sp ? `<a class="btn sm" href="${esc(wikiUrl(sp.page))}" target="_blank" rel="noopener">Wiki</a><a class="btn sm yt" href="${esc(ytUrl('tibia ' + sp.name + ' hunt'))}" target="_blank" rel="noopener">▶ Videos</a>` : ''}</div></div>
    <div class="chips">${list.map((x, i) => `<span class="chip${x.c && x.c.boss ? ' boss' : ''}">${wikiSpr(x.n, '', 24)}${esc(x.c ? x.c.name : x.n)}${x.c && x.c.boss ? ' <small>boss</small>' : ''}${x.w > 1 ? ` <small>×${x.w}</small>` : ''}${prepSel.kind === 'mix' ? `<button class="x" data-rm="${i}" aria-label="Remove ${esc(x.n)}">×</button>` : ''}</span>`).join('')}</div>
    ${prepErr ? `<p class="err">${prepErr} <button class="btn sm" id="ppRetry">Retry</button></p>` : prepBusy ? '<p class="note">Reading creatures on TibiaWiki…</p>' : ''}`;
  bossFix(head);
  head.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { prepSel.list.splice(+b.dataset.rm, 1); prepSave(); run('prep'); });
  if ($('ppRetry')) $('ppRetry').onclick = () => { prepErr = ''; run('prep'); };
  const w = list.map(x => ({ c: x.c, w: x.c && x.c.boss && list.length > 1 ? x.w * .2 : x.w }));
  const mix = prepMix(w); if (!mix.n) { out.innerHTML = ''; $('ppPin').disabled = true; return; }
  const a = prepAdvice(mix, voc, lvl), mt = mix.take[0] ? mix.take[0][1] : 1;
  $('ppPin').onclick = () => { store.set('prepPin', { name: title, take: mix.take.slice(0, 3).map(([e, v]) => [e, Math.round(v)]), prot: a.prot.map(p => p.imb), best: a.best && a.best[0], bestV: a.best && Math.round(a.best[1]), charm: a.charm && ECHARM[a.charm[0]], dchar: a.dchar }); toast('Pinned to the compact overlay'); if (window.miniDraw) miniDraw(); };
  const cost = n => { const c = imbCost(n); return c ? `<small class="note">${gp(c)} gp powerful</small>` : '<small class="note">price: fetch in Imbuements</small>'; };
  const gearHtml = !gear ? `<p class="note">${gearProg || 'Loading the equipment list from TibiaWiki (once, kept for two weeks)…'}</p>`
    : a.gear.length ? `<table class="ppg"><tbody>${a.gear.map(s => `<tr><th>${s.slot}</th><td>${s.top.map(({ it }) => `<div class="gi"><span>${esc(it.n)}</span> <small class="note">${gearRes(it)}${it.l ? ' · lvl ' + it.l : ''}</small></div>`).join('')}</td></tr>`).join('')}</tbody></table>`
    : '<p class="note">No gear with matching protection for your vocation and level.</p>';
  // one creature picked: where to hunt it, ranked like Boosted hunt for your vocation and level
  const one = prepSel.kind === 'mix' && list.length === 1 ? (list[0].c ? list[0].c.name : list[0].n) : '', spL = lvl || +kept.bhL || 100;
  let spotsHtml = '';
  if (one) {
    const d = bhData[one];
    if ((!d || Date.now() - d.t > 20 * 36e5) && !bhBusy && bhErrN !== one) setTimeout(() => bhLoad(one));
    const all = d ? bhRank(d, spL, voc) : [], rows = all.slice(0, 5);
    spotsHtml = `<div class="card"><h2>Where to hunt ${esc(one)} <small class="note">${d ? `${rows.length < all.length ? `best ${rows.length} of ${all.length}` : all.length} on TibiaWiki · level ${spL} ${esc(voc)}` : ''}</small></h2>
      ${bhErrN === one ? `<p class="err">Could not reach TibiaWiki: ${bhErr}</p>` : !d ? `<p class="note">Looking up hunting places on TibiaWiki…</p>`
      : rows.length ? bhTable(rows, voc) + (all.length > rows.length ? `<div class="row"><button class="btn sm" id="ppAllSp">See all ${all.length} spots</button></div>` : '')
      : `<p class="note">TibiaWiki lists no hunting place for it.${d.cr && d.cr.where ? ' Where it lives: ' + esc(d.cr.where.slice(0, 300)) : ''}</p>`}</div>`;
  }
  out.innerHTML = spotsHtml + `<div class="cols even"><div class="card"><h2>Damage you take</h2>${mix.take.map(([e, v]) => elBar(e, v, mt, Math.round(v) + '%')).join('') || '<p class="note">TibiaWiki lists no damage for these.</p>'}
      <p class="note">Share of each creature's biggest hits by element, mixed by how often they appear${list.some(x => x.c && x.c.boss) && list.length > 1 ? ' (bosses count less)' : ''}.</p></div>
    <div class="card"><h2>They take extra from</h2>${mix.weak.map(([e, v]) => elBar(e, v, 150, `<span class="${v > 100 ? 'pos' : v < 100 ? 'neg' : ''}">${Math.round(v)}%</span>`)).join('')}
      <p class="note">100% = normal damage. Above is a weakness, below is a resistance.</p></div></div>
  <div class="cols even"><div class="card"><h2>Wear</h2>
      ${a.prot.length ? `<h4>Protection imbuements</h4>${a.prot.map(p => `<div class="adv"><b>${p.imb}</b> <span class="note">vs ${ELN[p.e].toLowerCase()} (${Math.round(p.v)}% of their damage)</span> ${cost(p.imb)}</div>`).join('')}` : '<p class="note">No element worth an imbuement slot: their damage is mostly physical.</p>'}
      ${a.physHeavy ? '<p class="note">Mostly physical: armor and shielding matter more than elemental protection.</p>' : ''}
      ${a.mana ? '<p class="note">Mana drain: bring mana potions, Void Inversion charm helps.</p>' : ''}${a.life ? '<p class="note">Life drain: no gear protects against it, heal early.</p>' : ''}
      <h4>Gear with that protection</h4>${gearHtml}
      <div class="row"><button class="btn sm" id="ppImb">Open Imbuements</button><button class="btn sm" id="ppMy">Full gear for this hunt</button>${gear ? '<button class="btn sm" id="ppGear">Refresh gear list</button>' : ''}</div></div>
    <div class="card"><h2>Hit with</h2>
      ${a.best ? `<div class="adv big2">${elIco(a.best[0], 'eli big')}<b>${ELN[a.best[0]]}</b> <span class="note">${Math.round(a.best[1])}% damage</span></div>` : ''}
      ${voc === 'sorcerer' || voc === 'druid' ? `<p class="note">${a.best ? `${ELN[a.best[0]]} spells and runes${a.best[0] === 'physical' ? '' : ''}.` : ''} Wand/rod of that element if you can.</p>` : a.elemImb ? `<div class="adv">Weapon imbuement: <b>${a.elemImb.imb}</b> <span class="note">(${ELN[a.elemImb.e].toLowerCase()} ${Math.round(a.elemImb.v)}% vs physical ${Math.round(Object.fromEntries(mix.weak).physical)}%)</span> ${cost(a.elemImb.imb)}</div>` : '<p class="note">Keep it physical: no element beats it here. Use Strike (crit) or Vampirism instead.</p>'}
      <h4>Charms</h4>
      ${a.charm ? `<div class="adv">Offence: <b>${ECHARM[a.charm[0]]}</b> <span class="note">(${ELN[a.charm[0]].toLowerCase()} ${Math.round(a.charm[1])}%)</span></div>` : ''}
      <div class="adv">Defence: <b>${a.dchar}</b> <span class="note">${a.dchar === 'Parry' ? 'mostly physical hits, reflect them' : 'mixed elements: dodge them'}</span></div>
      ${a.avoid.length ? `<h4>Avoid</h4><p class="note">${a.avoid.map(([e, v]) => `${ELN[e]} (${Math.round(v)}%)`).join(', ')}: they resist it.</p>` : ''}
      <div class="row"><button class="btn sm" id="ppCd">Open in Charm damage</button></div></div></div>
  <div class="card"><h2>Creatures</h2><table><thead><tr><th></th><th>Creature</th><th class="n">HP</th><th class="n">Exp</th><th>Hits with</th><th>Weak to</th><th>Bestiary</th></tr></thead><tbody>
    ${list.map(x => { const c = x.c; if (!c) return `<tr><td></td><td>${esc(x.n)}</td><td colspan="5" class="note">${(crData[crKey(x.n)] || {}).miss ? 'not on TibiaWiki' : 'loading…'}</td></tr>`;
      const hits = Object.entries(c.dmg).sort((p, q) => q[1] - p[1]).slice(0, 3).map(([e, v]) => `<span style="color:${ELC[e]}">${ELN[e].toLowerCase()} ${gp(v)}</span>`).join(', ');
      const wk = Object.entries(c.weak).filter(([, v]) => v > 100).sort((p, q) => q[1] - p[1]).slice(0, 2).map(([e, v]) => `<span style="color:${ELC[e]}">${ELN[e].toLowerCase()} ${v}%</span>`).join(', ');
      return `<tr><td style="width:36px">${wikiSpr(c.name, '', 32)}</td><td>${c.boss ? bossName(c.name) + ' <small class="note">boss</small>' : esc(c.name)}</td><td class="n">${gp(c.hp)}</td><td class="n">${gp(c.exp)}</td><td>${hits || '–'}</td><td>${wk || '–'}</td><td>${bestiCell(c)}</td></tr>`; }).join('')}</tbody></table></div>`;
  bossFix(out);
  out.querySelectorAll('[data-pp]').forEach(x => x.onclick = () => prepSpot(x.dataset.pp));
  if ($('ppAllSp')) $('ppAllSp').onclick = () => { bhPick = one; kept.bhL = String(spL); kept.bhV = voc; store.set('inputs', kept); ['bhL', 'bhV'].forEach(k => { const e = $(k); if (e) e.value = kept[k]; }); show('boosthunt'); rerun('boosthunt'); };
  $('ppImb').onclick = () => { const p = a.prot[0]; if (p) { const i = D.imbues.findIndex(m => m[0] === p.imb); kept.imN = String(i); kept.imT = '2'; store.set('inputs', kept); const e = $('imN'); if (e) { e.value = i; $('imT').value = 2; } } show('imbue'); rerun('imbue'); };
  $('ppMy').onclick = () => { kept.sgM = 'prep'; store.set('inputs', kept); const e = $('sgM'); if (e) e.value = 'prep'; show('mygear'); rerun('mygear'); };
  if ($('ppGear')) $('ppGear').onclick = () => { gear = null; gearLoad(true).then(() => rerun('prep')).catch(e => { prepErr = errMsg(e); rerun('prep'); }); run('prep'); };
  $('ppCd').onclick = () => { mix.weak.forEach(([e, v]) => { kept['cd_' + e] = String(Math.round(v)); const i = $('cd_' + e); if (i) i.value = Math.round(v); }); store.set('inputs', kept); show('charmdmg'); rerun('charmdmg'); };
}, () => {
  const go = add => { const v = $('ppQ').value.trim(); if (!v) return $('ppQ').focus();
    const isSpot = prepNames && prepNames.sp.some(n => n.toLowerCase() === v.toLowerCase()), isCr = prepNames && prepNames.cr.some(n => n.toLowerCase() === v.toLowerCase());
    $('ppQ').value = '';
    if (isSpot && !add) prepSpot(prepNames.sp.find(n => n.toLowerCase() === v.toLowerCase()));
    else prepCreature(isCr ? prepNames.cr.find(n => n.toLowerCase() === v.toLowerCase()) : mkCap(v), add);
  };
  $('ppGo').onclick = () => go(false); $('ppAdd').onclick = () => go(true);
  $('ppQ').onkeydown = ev => { if (ev.key === 'Enter') go(false); };
  $('ppQ').addEventListener('sugpick', () => go(false)); // picking from the list preps it straight away
});
