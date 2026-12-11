/* ---------- Bestiary tracker: kills from your Hunting Session analysers (the client is never read) ---------- */
let besti = store.get('besti', { s: {}, base: {} }); // s: session start time → { raw name: kills }; base: creature → { n: in-game count, t: when you set it }
const bestiSave = () => { store.set('besti', besti); rerun('bestiary'); rerun('bosstiary'); rerun('prep'); };
function bestiAdd(t, kills) { // same session copied twice = replaced, not doubled
  if (!t || !kills || !Object.keys(kills).length) return;
  besti.s[t] = kills; bestiSave();
  const need = Object.keys(kills).filter(k => !crData[k]); if (need.length) crLoad(need).then(bestiSave).catch(() => {});
}
function bestiTotals() { // creature key → { name, kills, c }
  const out = {}, key = raw => { const c = crGet(raw); return c ? crKey(c.name) : crKey(raw); };
  Object.entries(besti.base).forEach(([k, b]) => { const c = crGet(k); out[k] = { name: c ? c.name : mkCap(k), kills: b.n, c, since: b.t }; });
  Object.entries(besti.s).forEach(([t, ks]) => Object.entries(ks).forEach(([raw, n]) => {
    const k = key(raw), c = crGet(raw), o = out[k] || (out[k] = { name: c ? c.name : mkCap(raw), kills: 0, c, since: 0 });
    if (!o.c && c) o.c = c; if (+t > (o.since || 0)) o.kills += n;
  }));
  return out;
}
function bestiCell(c) {
  const o = bestiTotals()[crKey(c.name)], need = bestiNeed(c), k = o ? o.kills : 0;
  if (!need) return k ? gp(k) + ' kills' : '–';
  const st = k >= need[2] ? 3 : k >= need[1] ? 2 : k >= need[0] ? 1 : 0;
  return `<span class="bst" title="${esc(c.diff)}${/very rare/i.test(c.occ) ? ', very rare' : ''}: ${need.slice(0, 3).join(' / ')} kills, ${need[3]} charm points">${st === 3 ? '<b class="pos">Done</b>' : `${gp(k)} / ${gp(need[st])}`}</span>`;
}
const bestiStage = (k, need) => k >= need[2] ? 3 : k >= need[1] ? 2 : k >= need[0] ? 1 : 0;
tool('bestiary', 'Trackers', 'Bestiary', `
${LOOT_HTML}
<h2 class="losec">Your kills</h2>
<p class="lead">Kills counted from the Hunting Session analysers you copy in Tibia (Killed Monsters). Set your in-game count once per creature so it starts from where you really are; new hunts add on top.</p>
<div class="cols"><div><div class="card" id="beTop"></div>
  <div class="card"><h2>Set an in-game count</h2><div class="g2"><div><label for="beN">Creature</label><input id="beN" list="beL" autocomplete="off"><datalist id="beL"></datalist></div>
  <div><label for="beK">Kills in your Bestiary now</label><input id="beK" type="number" min="0"></div></div>
  <div class="row" style="margin-top:10px"><button class="btn pri" id="beSet">Save</button></div><p class="note" id="beMsg"></p></div></div>
<div class="card" id="beOut"></div></div>`, () => {
  lootDraw();
  const tot = Object.values(bestiTotals()).filter(o => (o.kills > 0 || besti.base[crKey(o.name)]) && !(lootGet(o.name) || {}).bcls); // bosses are on the Bosstiary page
  const need = tot.filter(o => !o.c && !(crData[crKey(o.name)] || {}).miss).map(o => o.name);
  if (need.length && !bestiRun.busy) { bestiRun.busy = 1; crLoad(need).catch(() => {}).finally(() => { bestiRun.busy = 0; rerun('bestiary'); }); }
  if (prepNames && $('beL').childElementCount === 0) $('beL').innerHTML = prepNames.cr.map(n => `<option value="${esc(n)}">`).join('');
  else if (!prepNames && !prepNamesBusy) prepNamesLoad().then(() => rerun('bestiary')).catch(() => {});
  const rows = tot.map(o => { const nd = bestiNeed(o.c), st = nd ? bestiStage(o.kills, nd) : -1; return { ...o, nd, st, left: nd ? Math.max(0, nd[2] - o.kills) : Infinity, pct: nd ? Math.min(1, o.kills / nd[2]) : 0 }; })
    .sort((a, b) => (a.st === 3) - (b.st === 3) || b.pct - a.pct);
  const done = rows.filter(r => r.st === 3), pts = done.reduce((a, r) => a + r.nd[3], 0), next = rows.filter(r => r.st >= 0 && r.st < 3).sort((a, b) => a.left - b.left)[0];
  const sess = Object.keys(besti.s).length;
  $('beTop').innerHTML = `<h2>Progress</h2><div class="figs">${fig('Tracked', rows.length)}${fig('Completed', done.length, done.length ? 'pos' : '')}${fig('Charm points earned', gp(pts), 'gold')}</div>
    ${next ? `<p>Closest: <b class="gold">${esc(next.name)}</b>, ${gp(next.left)} kills to finish (+${next.nd[3]} charm points).</p>` : ''}
    <p class="note">${sess ? `${sess} hunting session${sess > 1 ? 's' : ''} counted.` : 'No sessions yet: in Tibia, open the Hunting Session analyser and click Copy to Clipboard after a hunt.'} Party Hunt analysers don't list kills.</p>`;
  $('beOut').innerHTML = rows.length ? `<h2>Creatures</h2><table><thead><tr><th></th><th>Creature</th><th class="n">Kills</th><th style="width:38%">Progress</th><th class="n">Charm</th><th></th></tr></thead><tbody>${rows.map(r => {
      const nd = r.nd, bar = nd ? `<div class="bbar2" title="Stages at ${nd.slice(0, 3).map(gp).join(' / ')}"><b style="width:${(r.pct * 100).toFixed(1)}%"></b>${[nd[0], nd[1]].map(s => `<i style="left:${(s / nd[2] * 100).toFixed(1)}%"></i>`).join('')}</div><small class="note">${r.st === 3 ? 'Complete' : `Stage ${r.st} of 3 · next at ${gp(nd[r.st])}`} · ${esc(r.c.diff)}${/very rare/i.test(r.c.occ) ? ' (very rare)' : ''}</small>` : `<small class="note">${(crData[crKey(r.name)] || {}).miss ? 'Not in the Bestiary' : 'Loading…'}</small>`;
      return `<tr><td style="width:36px">${wikiSpr(r.name, '', 32)}</td><td>${esc(r.name)}</td><td class="n">${gp(r.kills)}</td><td>${bar}</td><td class="n ${r.st === 3 ? 'pos' : ''}">${nd ? nd[3] : '–'}</td><td><button class="btn sm" data-prep="${esc(r.name)}">Prep</button></td></tr>`; }).join('')}</tbody></table>`
    : '<h2>Creatures</h2><p class="note">Nothing tracked yet.</p>';
  bossFix($('beOut')); wikiNeed(rows.map(r => r.name), () => rerun('bestiary'));
  $('beOut').querySelectorAll('[data-prep]').forEach(b => b.onclick = () => prepCreature(b.dataset.prep));
}, () => {
  lootInit();
  $('beSet').onclick = async () => {
    const n = $('beN').value.trim(), k = Math.max(0, +$('beK').value || 0); if (!n) return $('beN').focus();
    $('beMsg').textContent = 'Checking ' + n + ' on TibiaWiki…';
    let c = null; try { [c] = await crLoad([n]); } catch (e) {}
    const key = crKey(c ? c.name : n); besti.base[key] = { n: k, t: Date.now() }; bestiSave();
    $('beMsg').textContent = `${c ? c.name : n}: ${gp(k)} kills saved. Hunts from now on add to it.`; $('beN').value = ''; $('beK').value = '';
  };
});
const bestiRun = { busy: 0 };
