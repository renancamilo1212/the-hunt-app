/* ---------- Exp share ---------- */
tool('share', 'Calculators', 'Exp share', `
<div class="calc"><div class="card"><h2>Who can share with you?</h2>
  <label for="shL">Your level</label><input id="shL" type="number" min="1" value="400" data-keep>
  <label for="shP">Party levels (comma separated)</label><input id="shP" value="312, 455, 380, 520" data-keep>
  <p class="note">Shared exp works when the lowest level is at least two thirds of the highest, and everyone is active and nearby.</p>
</div><div class="card" id="shOut"></div></div>`, () => {
  const L = val('shL'), lo = Math.ceil(L * 2 / 3), hi = Math.floor(L * 3 / 2);
  const ps = $('shP').value.split(/[,\s]+/).map(Number).filter(x => x > 0), all = [L, ...ps], mx = Math.max(...all), need = Math.ceil(mx * 2 / 3), ok = Math.min(...all) >= need;
  $('shOut').innerHTML = `<div class="figs">${fig('Lowest you can share with', gp(lo))}${fig('Highest you can share with', gp(hi))}</div>` + (ps.length ? `<p style="margin:0 0 8px"><b class="${ok ? 'pos' : 'neg'}">${ok ? 'This party can share exp.' : 'This party cannot share exp.'}</b> The highest level (${gp(mx)}) needs everyone at ${gp(need)} or above.</p>
   <table><thead><tr><th>Level</th><th>Status</th></tr></thead><tbody>${all.map(l => `<tr><td>${gp(l)}${l === L ? ' (you)' : ''}</td><td class="${l >= need ? 'pos' : 'neg'}">${l >= need ? 'in range' : 'too low by ' + gp(need - l)}</td></tr>`).join('')}</tbody></table>` : '');
});
