/* ---------- Blessings ---------- */
tool('bless', 'Calculators', 'Blessings', `
<div class="calc"><div class="card"><h2>Blessing prices</h2>
  <label for="blL">Level</label><input id="blL" type="number" min="1" value="400" data-keep>
  <p class="note">Regular: 2,000 to level 30, 200 × (L − 20) to 119, then 20,000 + 75 × (L − 120). Enhanced: 30% more below 120, then 26,000 + 100 × (L − 120). Twist of Fate caps at 50,000.</p>
</div><div class="card" id="blOut"></div></div>`, () => {
  const L = Math.max(1, val('blL')), R = L <= 30 ? 2000 : L < 120 ? 200 * (L - 20) : 20000 + 75 * (L - 120), E = L <= 30 ? 2600 : L < 120 ? 260 * (L - 20) : 26000 + 100 * (L - 120), F = L <= 30 ? 2000 : L < 270 ? 200 * (L - 20) : 50000;
  const rows = [['Regular blessing (each)', R], ['Enhanced blessing (each)', E], ['Twist of Fate', F], ['5 regular', 5 * R], ['Blessing of the Inquisition (5 at once, +10%)', Math.round(5 * R * 1.1)], ['All 7 (5 regular + 2 enhanced)', 5 * R + 2 * E], ['All 7 + Twist of Fate', 5 * R + 2 * E + F]];
  $('blOut').innerHTML = `<div class="figs">${fig('All 7 + Twist of Fate', gp(5 * R + 2 * E + F), 'gold')}${fig('All 7', gp(5 * R + 2 * E))}</div><table><tbody>${rows.map(r => `<tr><td>${r[0]}</td><td class="n">${gp(r[1])}</td></tr>`).join('')}</tbody></table>`;
});
