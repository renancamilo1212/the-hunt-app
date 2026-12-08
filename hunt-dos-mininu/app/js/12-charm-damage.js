/* ---------- Charm damage ---------- */
const ELEM = [['physical', 'Physical'], ['fire', 'Fire'], ['earth', 'Earth'], ['ice', 'Ice'], ['energy', 'Energy'], ['death', 'Death'], ['holy', 'Holy']];
tool('charmdmg', 'Calculators', 'Charm damage', `
<p class="lead">Which damage charm is best on this creature? Enter its HP and how much of each element it takes (from its Bestiary page), plus your own stats.</p>
<div class="calc"><div class="card"><h2>Creature and you</h2>
  <div class="g2"><div><label for="cdHp">Creature max HP</label><input id="cdHp" type="number" min="1" value="5000" data-keep></div>
  <div><label for="cdSt">Charm stage</label><select id="cdSt" data-keep>${opts([[1, 'Stage 1'], [2, 'Stage 2'], [3, 'Stage 3']], 2)}</select></div></div>
  <label>Damage taken % (100 = neutral)</label>
  <div class="g3">${ELEM.map(([k, n]) => `<div><label for="cd_${k}">${n}</label><input id="cd_${k}" type="number" value="100" data-keep></div>`).join('')}</div>
  <div class="g2"><div><label for="cdMyHp">Your max HP</label><input id="cdMyHp" type="number" min="0" value="4200" data-keep></div>
  <div><label for="cdMyMp">Your max mana</label><input id="cdMyMp" type="number" min="0" value="16000" data-keep></div>
  <div><label for="cdHit">Your average hit (per attack)</label><input id="cdHit" type="number" min="0" value="1800" data-keep></div>
  <div><label for="cdCc">Crit chance %</label><input id="cdCc" type="number" min="0" value="15" data-keep></div>
  <div><label for="cdCd">Crit extra damage %</label><input id="cdCd" type="number" min="0" value="60" data-keep></div></div>
</div><div class="card" id="cdOut"></div></div>`, () => {
  const HP = val('cdHp'), st = val('cdSt') - 1, r = k => val('cd_' + k) / 100, hit = val('cdHit'), cc = val('cdCc') / 100, cd = val('cdCd') / 100;
  const res = D.charms.filter(c => c[5] && c[5] !== 'carnage').map(c => {
    const p = parseFloat(c[3][st]) / 100; let dmg;
    switch (c[5]) {
      case 'overpower': dmg = p * .05 * val('cdMyHp') * r('physical'); break;
      case 'overflux': dmg = p * .025 * val('cdMyMp') * r('physical'); break;
      case 'lowblow': dmg = p * cd * hit; break;
      case 'savage': dmg = cc * p * hit; break;
      default: dmg = p * .05 * HP * r(c[5]);
    }
    return { n: c[0], dmg, how: c[5] };
  }).sort((a, b) => b.dmg - a.dmg);
  const max = Math.max(1, res[0].dmg);
  $('cdOut').innerHTML = `<div class="figs">${fig('Best charm', esc(res[0].n), 'gold')}${fig('Extra dmg per attack', gp(res[0].dmg))}</div>
   <table><thead><tr><th>Charm</th><th style="width:45%"></th><th class="n">Avg extra per attack</th></tr></thead><tbody>${res.map(x => `<tr${x === res[0] ? ' class="best"' : ''}><td>${esc(x.n)}</td><td><div class="bar"><i style="width:${x.dmg / max * 100}%"></i></div></td><td class="n">${gp(x.dmg)}</td></tr>`).join('')}</tbody></table>
   <p class="note">Element charms hit 5% of the creature's max HP × its damage taken %. Overpower uses 5% of your HP, Overflux 2.5% of your mana. Low Blow and Savage Blow need a weapon with critical hit and scale with your average hit. Carnage triggers on kills, so it isn't in this list.</p>`;
});
