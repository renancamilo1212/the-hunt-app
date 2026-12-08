/* ---------- Weekly tasks ---------- */
const taskExp = L => L <= 82 ? 25 * L * L - 75 * L + 100 : L < 1000 ? Math.round(1994.008 * L) : 2 * L * L - 6 * L + 8;
tool('weekly', 'Calculators', 'Weekly tasks', `
<div class="calc"><div class="card"><h2>This week's tasks</h2>
  <div class="g2">
    <div><label for="wkL">Level</label><input id="wkL" type="number" min="1" value="500" data-keep></div>
    <div><label for="wkK">Kill task difficulty</label><select id="wkK" data-keep>${opts([['b', 'Beginner'], ['a', 'Adept'], ['e', 'Expert'], ['m', 'Master']], 'e')}</select></div>
    <div><label for="wkD">Delivery tasks done</label><input id="wkD" type="number" min="0" value="6" data-keep></div>
    <div><label for="wkKn">Kill tasks done</label><input id="wkKn" type="number" min="0" value="6" data-keep></div>
  </div>
  <label class="ctl" style="margin-top:12px"><input type="checkbox" id="wkX" data-keep> Weekly task expansion (9 of each instead of 6)</label>
  <p class="note">Each task gives exp right away; points and Soulseals arrive when the week resets on Monday. Points multiply ×2 at 4 tasks, ×3 at 8, ×5 at 12, ×8 at 16.</p>
</div><div class="card" id="wkOut"></div></div>`, () => {
  const L = Math.max(1, val('wkL')), cap = $('wkX').checked ? 9 : 6, d = Math.min(cap, Math.max(0, val('wkD'))), k = Math.min(cap, Math.max(0, val('wkKn'))), diff = $('wkK').value;
  const killCap = { b: 200000, a: 800000, e: 3000000, m: Infinity }[diff], killPts = { b: 25, a: 50, e: 100, m: 110 }[diff];
  const e1 = taskExp(L), ek = Math.min(e1, killCap), n = d + k, mult = n >= 16 ? 8 : n >= 12 ? 5 : n >= 8 ? 3 : n >= 4 ? 2 : 1, pts = (d * 75 + k * killPts) * mult;
  const nextAt = [4, 8, 12, 16].find(x => x > n);
  $('wkOut').innerHTML = `<div class="figs">${fig('Exp this week', gp(d * e1 + k * ek), 'gold')}${fig('Hunting task points', gp(pts))}${fig('Soulseals', gp(n))}</div>
   <table><tbody><tr><td>Exp per delivery task</td><td class="n">${gp(e1)}</td></tr><tr><td>Exp per kill task${ek < e1 ? ' (capped)' : ''}</td><td class="n">${gp(ek)}</td></tr><tr><td>Point multiplier</td><td class="n">×${mult}</td></tr>
   ${nextAt && nextAt <= cap * 2 ? `<tr><td>Next multiplier</td><td class="n gold">${nextAt - n} more task${nextAt - n > 1 ? 's' : ''} for ×${{ 4: 2, 8: 3, 12: 5, 16: 8 }[nextAt]}</td></tr>` : ''}</tbody></table>`;
});
