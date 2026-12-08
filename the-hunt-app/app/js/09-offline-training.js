/* ---------- Offline training ---------- */
tool('offline', 'Calculators', 'Offline training', `
<div class="calc"><div class="card"><h2>Training statue / bed</h2>
  <div class="g2">
    <div><label for="ofV">Vocation</label><select id="ofV" data-keep>${opts(VOCS, 'knight')}</select></div>
    <div><label for="ofS">Skill</label><select id="ofS" data-keep>${opts(SKILLS, 'melee')}</select></div>
    <div><label for="ofC">Current skill</label><input id="ofC" type="number" min="0" value="90" data-keep></div>
    <div><label for="ofP">% left to next level</label><input id="ofP" type="number" min="0" max="100" step="0.01" value="50" data-keep></div>
    <div><label for="ofT">Target skill</label><input id="ofT" type="number" min="1" value="95" data-keep></div>
    <div><label for="ofR">Skill points per minute</label><input id="ofR" type="number" min="0.1" step="0.1" data-keep placeholder="wiki rate"></div>
  </div>
  <p class="note">Offline training gives the wiki's measured rates (per minute: melee/fist 15, shielding 15, distance 12, magic 30 mana) and trains shielding alongside. You can train 12 h at a time, and the pool refills 1 second for each second you're online or offline without training. Free accounts cap at 50 (30 magic).</p>
</div><div class="card" id="ofOut"></div></div>`, () => {
  const voc = $('ofV').value, k = $('ofS').value, cur = val('ofC'), T2 = Math.max(cur + 1, val('ofT')), left = Math.min(100, Math.max(0, val('ofP'))) / 100;
  const rate = val('ofR') || D.offlinePerMin[k], { pts } = skillPts(voc, k, cur, left, T2), mins = pts / rate, sessions = Math.ceil(mins / 720);
  $('ofOut').innerHTML = `<div class="figs">${fig('Offline time', dur(mins / 60), 'gold')}${fig('12 h sessions', gp(sessions))}${fig('Calendar time', dur(mins / 60 * 2))}</div>
   <p class="note">${gp(pts)} skill points at ${rate} per minute. Calendar time assumes you train 12 h and then spend 12 h refilling the pool (playing or offline without training).</p>`;
});
