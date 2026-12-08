/* ---------- Stamina ---------- */
const hm = s => { const m = String(s).match(/(\d+)\s*[:h.]\s*(\d+)?/); return m ? (+m[1]) * 60 + (+(m[2] || 0)) : NaN; };
tool('stamina', 'Calculators', 'Stamina', `
<div class="calc"><div class="card"><h2>Offline time to regenerate</h2>
  <div class="g2"><div><label for="stC">Current stamina (hh:mm)</label><input id="stC" value="36:20" data-keep></div>
  <div><label for="stT">Target stamina (hh:mm)</label><input id="stT" value="42:00" data-keep></div></div>
  <p class="note">Starts after 10 minutes offline. Up to 39:00: 1 minute per 3 minutes offline. 39:00 to 42:00 (bonus hours): 1 per 6.</p>
</div><div class="card" id="stOut"></div></div>`, () => {
  const c = Math.min(2520, hm($('stC').value)), t = Math.min(2520, hm($('stT').value));
  if (!(c >= 0 && t >= 0)) { $('stOut').innerHTML = '<p class="err">Use hh:mm, like 36:20.</p>'; return; }
  if (t <= c) { $('stOut').innerHTML = `<div class="figs">${fig('Offline needed', '0m', 'pos')}</div>`; return; }
  const norm = Math.max(0, Math.min(t, 2340) - c), bonus = Math.max(0, t - Math.max(c, 2340)), mins = 10 + norm * 3 + bonus * 6;
  const full = 10 + Math.max(0, 2340 - c) * 3 + Math.max(0, 2520 - Math.max(c, 2340)) * 6;
  $('stOut').innerHTML = `<div class="figs">${fig('Offline needed', dur(mins / 60), 'gold')}${fig('Ready at', at(mins / 60))}${fig('To full 42:00', dur(full / 60))}</div><p class="note">${gp(norm)} normal minutes × 3 + ${gp(bonus)} bonus minutes × 6 + 10 min delay.</p>`;
});
