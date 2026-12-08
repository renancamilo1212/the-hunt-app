/* ---------- Imbuements ---------- */
let prices = store.get('prices', {});
tool('imbue', 'Calculators', 'Imbuements', `
<p class="lead">Fill in market prices for the items (they're remembered). For Vampirism, Void and Strike it compares buying the items with trading Gold Tokens at Yana (2 tokens per tier).</p>
<div class="calc"><div class="card"><h2>Imbuement</h2>
  <div class="g2"><div><label for="imN">Imbuement</label><select id="imN" data-keep>${opts(D.imbues.map((m, i) => [i, `${m[0]} (${m[1]})`]), 0)}</select></div>
  <div><label for="imT">Tier</label><select id="imT" data-keep>${opts([[0, 'Basic'], [1, 'Intricate'], [2, 'Powerful']], 2)}</select></div>
  <div><label for="imTok">Gold Token market price</label><input id="imTok" type="number" min="0" value="45000" data-keep></div>
  <div><label for="imQty">How many imbuements</label><input id="imQty" type="number" min="1" value="1" data-keep></div></div>
  <div id="imItems" style="margin-top:12px"></div>
</div><div class="card" id="imOut"></div></div>`, () => {
  const m = D.imbues[val('imN')], tier = val('imT'), tok = val('imTok'), q = Math.max(1, val('imQty'));
  const groups = [m[3], m[4], m[5]].slice(0, tier + 1);
  $('imItems').innerHTML = `<table><thead><tr><th>Item</th><th class="n">Qty</th><th class="n">Price each</th></tr></thead><tbody>${groups.flat().map(([n, it]) => `<tr><td>${imIt(it)}</td><td class="n">${n}</td><td class="n"><input type="number" min="0" data-price="${esc(it)}" value="${prices[it] ?? ''}" placeholder="0"></td></tr>`).join('')}</tbody></table><div class="row" style="margin-top:8px"><button class="btn sm" id="imMk">Use Market prices</button></div>${imMsg ? `<p class="note">${imMsg}</p>` : ''}`;
  sprFix($('imItems')); $('imMk').onclick = imMarket;
  $('imItems').querySelectorAll('[data-price]').forEach(e => e.onchange = () => { prices[e.dataset.price] = +e.value || 0; store.set('prices', prices); run('imbue'); });
  let total = 0; const lines = groups.map((g, i) => {
    const market = g.reduce((s, [n, it]) => s + n * (prices[it] || 0), 0), token = m[6] ? 2 * tok : Infinity, best = Math.min(market, token);
    total += best; return { i, market, token, best, useTok: token < market };
  });
  const fee = D.imbueFee[tier], each = total + fee;
  $('imOut').innerHTML = `<div class="figs">${fig(`${D.tierNames[tier]} ${esc(m[0])}`, gp(each * q), 'gold')}${fig('Per hour (20 h)', gp(each / 20))}</div>
   <p class="note" style="margin-top:0">${esc(m[1])} ${esc(m[2][tier])}. Shrine fee ${gp(fee)}${q > 1 ? `, ×${q} imbuements` : ''}.</p>
   <table><thead><tr><th>Item set</th><th class="n">Market</th>${m[6] ? '<th class="n">2 Gold Tokens</th>' : ''}<th>Best</th></tr></thead><tbody>${lines.map(l => `<tr class="best"><td>${D.tierNames[l.i]} items</td><td class="n">${gp(l.market)}</td>${m[6] ? `<td class="n">${gp(l.token)}</td>` : ''}<td>${l.useTok ? 'Trade tokens' : 'Buy items'}</td></tr>`).join('')}</tbody></table>
   ${lines.some(l => !l.market) ? '<p class="note">Some item prices are empty, so their cost counts as 0.</p>' : ''}`;
});
