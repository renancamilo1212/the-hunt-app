/* ---------- Exaltation Forge ---------- */
const FG = { 1: [25e3], 2: [75e4, 5e6], 3: [4e6, 1e7, 2e7], 4: [8e6, 2e7, 4e7, 65e6, 1e8, 25e7, 75e7, 25e8, 8e9, 15e9] }; // fusion gold, tier t -> t+1
const FCF = [55e6, 11e7, 17e7, 3e8, 875e6, 235e7, 695e7, 2125e7, 5e10, 125e9]; // convergence fusion gold, by target tier 1..10
const FCT = [65e6, 165e6, 375e6, 8e8, 2e9, 525e7, 145e8, 425e8, 1e11, 3e11]; // convergence transfer gold, by target tier
const FCORE = [1, 2, 5, 10, 15, 25, 35, 50, 60, 85]; // exalted cores for a transfer, by target tier
const FSTRAT = [['0', 'No cores'], ['s', '1 core: 65% success'], ['p', '1 core: halve tier loss'], ['sp', '2 cores: both']];
function forgePlan(cls, to, P, CP, pick) { // expected resources to build one item of each tier, counting failed fusions
  const z = () => ({ items: 0, gold: 0, dust: 0, cores: 0 }), V = [{ ...z(), items: 1 }], steps = [], value = v => v.items * P + v.gold + v.cores * CP;
  for (let t = 0; t < to && FG[cls][t] != null; t++) {
    const lo = t ? V[t - 1] : z(), g = FG[cls][t];
    const cands = FSTRAT.filter(s => pick === 'best' || s[0] === pick).map(([k, name]) => {
      const sc = k.includes('s'), pc = k.includes('p'), p = sc ? .65 : .5, f = pc ? .5 : 1, v = z();
      for (const key in v) v[key] = 2 * V[t][key] + (1 - p) / p * f * (V[t][key] - lo[key]); // failures cost (1-p)/p tries, each drops one item a tier with chance f
      v.gold += g / p; v.dust += 100 / p; v.cores += (sc + pc) / p;
      return { k, name, p, v };
    }).sort((a, b) => value(a.v) - value(b.v));
    V.push(cands[0].v); steps.push({ t: t + 1, ...cands[0] });
  }
  return { steps, value };
}
let fgItems = [];
tool('forge', 'Calculators', 'Forge', `
<p class="lead">Expected cost to fuse an item up to a tier, counting failed attempts, and what a tier transfer costs. Prices are yours to set, or pull them from the Market.</p>
<div class="cols"><div class="card"><h2>Fusion</h2>
  <div class="g2"><div><label for="fgI">Item (optional)</label><input id="fgI" list="fgList" placeholder="Fills class, enables Market price" data-keep></div>
  <div><label for="fgK">Classification</label><select id="fgK" data-keep>${opts([[4, 'Class 4 (up to tier 10)'], [3, 'Class 3 (tier 3)'], [2, 'Class 2 (tier 2)'], [1, 'Class 1 (tier 1)']], 4)}</select></div>
  <div><label for="fgT">Target tier</label><input id="fgT" type="number" min="1" max="10" value="3" data-keep></div>
  <div><label for="fgS">Exalted cores</label><select id="fgS" data-keep>${opts([['best', 'Cheapest each step'], ...FSTRAT], 'best')}</select></div>
  <div><label for="fgP">Item price (tier 0)</label><input id="fgP" type="number" min="0" step="1000" value="1000000" data-keep></div>
  <div><label for="fgCP">Exalted core price</label><input id="fgCP" type="number" min="0" step="1000" value="150000" data-keep></div></div>
  <div class="row" style="margin-top:10px"><button class="btn sm" id="fgMk">Use Market prices</button></div><p class="note" id="fgMsg"></p><datalist id="fgList"></datalist>
  <p class="note">Each fusion: two identical items + 100 dust + gold. 50% success, 65% with a core. A fail drops one item a tier (destroyed at tier 0); a core halves that chance. Lucky bonus effects are ignored, so real costs end up a little lower. Numbers from TibiaWiki.</p>
</div><div><div class="card" id="fgOut"></div>
  <div class="card"><h2>Transfer</h2><label for="fgTS">Source item tier</label><input id="fgTS" type="number" min="1" max="10" value="3" data-keep><div id="fgTr"></div></div></div></div>`, () => {
  const cls = +$('fgK').value, max = FG[cls].length, to = Math.min(max, Math.max(1, Math.round(val('fgT')))), P = val('fgP'), CP = val('fgCP');
  const { steps, value } = forgePlan(cls, to, P, CP, $('fgS').value), last = steps[steps.length - 1].v;
  let conv = '';
  if (cls === 4) { let c = { items: 1, gold: 0, dust: 0 }; for (let t = 0; t < to; t++) c = { items: 2 * c.items, gold: 2 * c.gold + FCF[t], dust: 2 * c.dust + 130 };
    conv = `<p class="note">Convergence fusion instead (class 4, any two same-slot items, never fails): ${gp(c.items)} items + ${gp(c.gold)} gold + ${gp(c.dust)} dust = <b>${gp(c.items * P + c.gold)}</b>.</p>`; }
  $('fgOut').innerHTML = `<h2>Tier ${to}${to < val('fgT') ? ` <small class="note">(class ${cls} caps at ${max})</small>` : ''}</h2>
    <div class="figs">${fig('Expected total', gp(value(last)), 'gold')}${fig('Items used', last.items.toFixed(1))}${fig('Gold fees', gp(last.gold))}${fig('Dust', gp(last.dust))}${fig('Cores', last.cores.toFixed(1))}</div>
    <table><thead><tr><th>Tier</th><th>Cores</th><th class="n">Tries</th><th class="n">Items</th><th class="n">Gold fees</th><th class="n">Total value</th></tr></thead><tbody>${steps.map(s => `<tr><td>${s.t - 1} → ${s.t}</td><td>${esc(s.name)}</td><td class="n">${(1 / s.p).toFixed(2)}</td><td class="n">${s.v.items.toFixed(1)}</td><td class="n">${gp(s.v.gold)}</td><td class="n">${gp(value(s.v))}</td></tr>`).join('')}</tbody></table>${conv}`;
  const n = Math.min(10, Math.max(1, Math.round(val('fgTS')))), rows = [];
  if (n >= 2 && FG[cls][n - 1] != null) rows.push(['Regular transfer', `tier ${n - 1}`, FG[cls][n - 1], FCORE[n - 2], 100]);
  if (cls === 4) rows.push(['Convergence transfer', `tier ${n}`, FCT[n - 1], FCORE[n - 1], 160]);
  $('fgTr').innerHTML = rows.length ? `<table><thead><tr><th>Method</th><th>New item gets</th><th class="n">Gold</th><th class="n">Cores</th><th class="n">Dust</th><th class="n">Total value</th></tr></thead><tbody>${rows.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td><td class="n">${gp(r[2])}</td><td class="n">${r[3]}</td><td class="n">${r[4]}</td><td class="n">${gp(r[2] + r[3] * CP)}</td></tr>`).join('')}</tbody></table><p class="note">The receiving item must be tier 0 and the same classification; the source item is destroyed. Convergence works across slots (class 4 only).</p>` : `<p class="note">Class ${cls} items can't transfer that tier.</p>`;
}, () => {
  const pickItem = () => { const it = fgItems.find(i => i.name.toLowerCase() === $('fgI').value.trim().toLowerCase()); if (it) { $('fgK').value = it.cls; kept.fgK = String(it.cls); store.set('inputs', kept); run('forge'); } return it; };
  loadItems().then(a => { fgItems = a.filter(i => i.cls > 0); $('fgList').innerHTML = fgItems.map(i => `<option value="${esc(i.name)}">`).join(''); }).catch(() => {});
  $('fgI').addEventListener('change', pickItem);
  $('fgMk').onclick = async () => {
    const it = pickItem(), ids = [37110, ...(it ? [it.id] : [])];
    $('fgMsg').textContent = `Fetching ${mkW} prices…`;
    try { const v = await mkValues(ids), pr = x => x ? (x.sell_offer > 0 ? x.sell_offer : x.month_average_sell) : 0, set = (id, n) => { if (n > 0) { $(id).value = n; kept[id] = String(n); } };
      set('fgCP', pr(v[37110])); if (it) set('fgP', pr(v[it.id])); store.set('inputs', kept);
      $('fgMsg').textContent = `Lowest ${mkW} sell offers${it ? '' : ' (pick an item to price it too)'}. Change world in Market prices.`; run('forge'); }
    catch (e) { $('fgMsg').innerHTML = 'Could not reach TibiaMarket: ' + errMsg(e); }
  };
});
