/* ---------- Levelling ---------- */
tool('level', 'Calculators', 'Levelling', `
<div class="calc"><div class="card"><h2>How long to level?</h2>
  <div class="g2"><div><label for="lvL">Current level</label><input id="lvL" type="number" min="1" value="250" data-keep></div>
  <div><label for="lvP">% of level done</label><input id="lvP" type="number" min="0" max="99.99" step="0.01" value="35" data-keep></div>
  <div><label for="lvT">Target level</label><input id="lvT" type="number" min="2" value="300" data-keep></div>
  <div><label for="lvH">Exp per hour</label><input id="lvH" type="number" min="0" step="100000" value="4500000" data-keep></div></div>
</div><div class="card" id="lvOut"></div></div>`, () => {
  const L = Math.max(1, val('lvL')), P = val('lvP'), T2 = Math.max(L + 1, val('lvT')), H = val('lvH'), cur = expAt(L) + (expAt(L + 1) - expAt(L)) * P / 100, need = expAt(T2) - cur;
  const step = Math.max(1, Math.ceil((T2 - L) / 10)), rows = []; for (let l = L + 1; l <= T2; l += step) rows.push(l); if (rows[rows.length - 1] !== T2) rows.push(T2);
  $('lvOut').innerHTML = `<div class="figs">${fig('Exp needed', gp(need))}${fig('Time', H ? dur(need / H) : '–', 'gold')}${fig('Next level in', gp(expAt(L + 1) - cur))}</div>
   <table><thead><tr><th>Level</th><th class="n">Total exp</th><th class="n">From now</th><th class="n">Time</th></tr></thead><tbody>${rows.map(l => `<tr><td>${l}</td><td class="n">${gp(expAt(l))}</td><td class="n">${gp(expAt(l) - cur)}</td><td class="n">${H ? dur((expAt(l) - cur) / H) : '–'}</td></tr>`).join('')}</tbody></table>`;
});
