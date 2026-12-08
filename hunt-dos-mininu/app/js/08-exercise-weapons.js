/* ---------- Exercise weapons ---------- */
function skillPts(voc, k, cur, leftPct, target) {
  const b = D.vocB[voc][k], A = D.skillA[k], C = D.skillC[k], need = lv => A * Math.pow(b, lv - C);
  let pts = need(cur) * leftPct; for (let l = cur + 1; l < target; l++) pts += need(l);
  return { pts, need };
}
tool('exercise', 'Calculators', 'Exercise weapons', `
<div class="calc"><div class="card"><h2>How many weapons?</h2>
  <div class="g2">
    <div><label for="exV">Vocation</label><select id="exV" data-keep>${opts(VOCS, 'druid')}</select></div>
    <div><label for="exS">Skill</label><select id="exS" data-keep>${opts(SKILLS, 'ml')}</select></div>
    <div><label for="exC">Current skill</label><input id="exC" type="number" min="0" value="80" data-keep></div>
    <div><label for="exP">% left to next level</label><input id="exP" type="number" min="0" max="100" step="0.01" value="60" data-keep></div>
    <div><label for="exT">Target skill</label><input id="exT" type="number" min="1" value="90" data-keep></div>
    <div><label for="exW">Weapon</label><select id="exW" data-keep>${opts([['reg', 'Exercise (500 charges)'], ['dur', 'Durable (1,800)'], ['last', 'Lasting (14,400)']], 'last')}</select></div>
  </div>
  <div class="ctl" style="margin-top:12px"><label class="ctl" style="margin:0"><input type="checkbox" id="exD" data-keep> House dummy (+10%)</label><label class="ctl" style="margin:0"><input type="checkbox" id="exE" data-keep> Double skill event</label></div>
  <div class="g2"><div><label for="exPr">Gold price per weapon</label><input id="exPr" type="number" min="0" placeholder="NPC price" data-keep></div>
  <div><label for="exTc">Tibia Coin value in gold</label><input id="exTc" type="number" min="0" value="40000" data-keep></div></div>
  <p class="note">Per charge: melee/fist 7.2 hits, distance 2.16 hits, shielding 14.4 blocks, magic 600 mana. One charge every 2 seconds.</p>
</div><div class="card" id="exOut"></div></div>`, () => {
  const voc = $('exV').value, k = $('exS').value, cur = val('exC'), T2 = Math.max(cur + 1, val('exT')), left = Math.min(100, Math.max(0, val('exP'))) / 100;
  const [wn, ch, npc, tc] = D.exWeapons[$('exW').value], price = val('exPr') || npc, tcGold = tc * val('exTc');
  const { pts, need } = skillPts(voc, k, cur, left, T2);
  const mult = ($('exD').checked ? 1.1 : 1) * ($('exE').checked ? 2 : 1), perW = ch * D.exPerCharge[k] * mult, n = pts / perW, buy = Math.ceil(n);
  const unit = k === 'ml' ? 'mana' : k === 'shield' ? 'blocks' : 'hits';
  $('exOut').innerHTML = `<div class="figs">${fig(wn + ' weapons', n < 10 ? n.toFixed(2) : gp(buy), 'gold')}${fig('Gold cost', gp(buy * price))}${fig('Training time', dur(n * ch * 2 / 3600))}</div>
   <p class="note" style="margin-top:0">${gp(pts)} ${unit} from ${cur} to ${T2}. One weapon gives ${gp(perW)} ${unit}. Buying with Tibia Coins instead: ${gp(buy * tc)} TC ≈ ${gp(buy * tcGold)} gold, so ${tcGold < price ? '<b class="gold">coins are cheaper</b>' : '<b class="gold">gold is cheaper</b>'}.</p>
   <div class="scroll"><table><thead><tr><th>Level</th><th class="n">${unit}</th><th class="n">Weapons</th><th class="n">Gold</th></tr></thead><tbody>${Array.from({ length: Math.min(15, T2 - cur) }, (_, i) => cur + i).map(l => { const p = need(l) * (l === cur ? left : 1); return `<tr><td>${l} → ${l + 1}</td><td class="n">${gp(p)}</td><td class="n">${(p / perW).toFixed(2)}</td><td class="n">${gp(p / perW * price)}</td></tr>`; }).join('')}</tbody></table></div>`;
});
