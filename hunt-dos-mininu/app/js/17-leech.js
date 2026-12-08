/* ---------- Leech ---------- */
tool('leech', 'Calculators', 'Leech', `
<div class="calc"><div class="card"><h2>Leech on area hits</h2>
  <div class="g2"><div><label for="leD">Damage per creature</label><input id="leD" type="number" min="0" value="2400" data-keep></div>
  <div><label for="leP">Leech %</label><input id="leP" type="number" min="0" step="0.1" value="8" data-keep></div>
  <div><label for="leN">Creatures hit</label><input id="leN" type="number" min="1" value="5" data-keep></div></div>
  <p class="note">Per creature: ⌈damage × leech × (0.1N + 0.9) / N⌉, rounded up for each creature.</p>
</div><div class="card" id="leOut"></div></div>`, () => {
  const D2 = val('leD'), P = val('leP') / 100, N = Math.max(1, Math.round(val('leN'))), e = n => Math.ceil(D2 * P * (.1 * n + .9) / n);
  $('leOut').innerHTML = `<div class="figs">${fig('Per creature', gp(e(N)))}${fig('Total this hit', gp(e(N) * N), 'gold')}</div>
   <table><thead><tr><th>Creatures</th><th class="n">Per creature</th><th class="n">Total</th></tr></thead><tbody>${[1, 2, 3, 4, 5, 6, 8, 10].map(n => `<tr${n === N ? ' class="best"' : ''}><td>${n}</td><td class="n">${gp(e(n))}</td><td class="n">${gp(e(n) * n)}</td></tr>`).join('')}</tbody></table>`;
});
