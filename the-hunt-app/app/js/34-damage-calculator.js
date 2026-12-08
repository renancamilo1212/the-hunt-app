/* ---------- Damage calculator (TibiaWiki formulae, approximate) ---------- */
const DM_SP = { // [name, uses, minX, minY, maxX, maxY]  ml spells: lvl/5 + ml*x + y
  sorcerer: [['Strike spells', 'ml', 1.403, 8, 2.203, 13], ['Sudden Death (rune)', 'ml', 4.605, 28, 7.395, 46], ['Great Fireball / Avalanche (rune)', 'ml', 1.2, 7, 2.8, 17], ['Thunderstorm / Stone Shower (rune)', 'ml', 1, 6, 2.6, 16], ['Fireball / Icicle (rune)', 'ml', 1.81, 10, 3, 18], ['Fire Wave', 'ml', 1.25, 4, 2, 12]],
  druid: [['Strike spells', 'ml', 1.403, 8, 2.203, 13], ['Sudden Death (rune)', 'ml', 4.605, 28, 7.395, 46], ['Avalanche (rune)', 'ml', 1.2, 7, 2.8, 17], ['Ice Wave', 'ml', .81, 4, 2, 12], ['Icicle (rune)', 'ml', 1.81, 10, 3, 18], ['Intense Healing', 'ml', 3.184, 20, 5.59, 35], ['Ultimate Healing (rune)', 'ml', 7.22, 44, 12.79, 79]],
  paladin: [['Divine Missile', 'ml', 1.79, 11, 3, 18], ['Holy Missile (rune)', 'ml', 1.79, 11, 3.75, 24], ['Strong Ethereal Spear', 'es', 0, 0, 0, 0], ['Light Healing', 'ml', 1.4, 8, 1.795, 11]],
  knight: [['Fierce Berserk', 'fb', 0, 0, 0, 0], ['Berserk', 'bz', 0, 0, 0, 0], ['Groundshaker', 'gs', 0, 0, 0, 0], ['Whirlwind Throw', 'wt', 0, 0, 0, 0]],
  monk: [['Strike spells (approx.)', 'ml', 1.403, 8, 2.203, 13]],
};
function dmCalc(o) { // o: {lvl, voc, ml, skill, atk, stance, cc, ce}
  const S = Math.floor((Math.sqrt(2 * o.lvl + 2025) + 5) / 10), B = Math.floor((o.lvl + 1000) / S) + 50 * S - 450, L5 = Math.floor(o.lvl / 5);
  const w = o.stance === 'off' ? Math.floor(6 / 5 * o.atk) : o.stance === 'def' ? Math.ceil(3 / 5 * o.atk) : o.atk, melee = B + Math.floor(w * (o.skill + 4) / 28);
  const dist = Math.floor(1.2 * o.atk * (o.skill + 4) / 28) + B, crit = 1 + o.cc / 100 * o.ce / 100;
  const sk = o.skill, at = o.atk, sp = (DM_SP[o.voc] || []).map(([n, k, a, b, c, d]) => {
    let lo, hi;
    if (k === 'ml') { lo = L5 + o.ml * a + b; hi = L5 + o.ml * c + d; }
    else if (k === 'fb') { lo = 1.1 * (sk + 2 * at) + L5; hi = 3 * (sk + 2 * at) + L5; }
    else if (k === 'bz') { lo = .5 * (sk + at) + L5; hi = 1.5 * (sk + at) + L5; }
    else if (k === 'gs') { lo = .5 * (sk + at) + L5; hi = 1.1 * (sk + at) + L5; }
    else if (k === 'wt') { lo = (sk + at) / 3 + L5; hi = (sk + at) + L5; }
    else if (k === 'es') { lo = (sk + 25) / 3 + L5; hi = (sk + 25) + L5; }
    return { n, lo: Math.round(lo), hi: Math.round(hi), avg: (lo + hi) / 2 };
  });
  return { S, B, melee, dist, crit, sp };
}
const dmIn = s => `<div class="g2">
  <div><label for="dm${s}V">Vocation</label><select id="dm${s}V" data-keep>${opts(VOCS, 'knight')}</select></div>
  <div><label for="dm${s}L">Level</label><input id="dm${s}L" type="number" min="1" value="${s === 'A' ? 500 : 550}" data-keep></div>
  <div><label for="dm${s}M">Magic level</label><input id="dm${s}M" type="number" min="0" value="12" data-keep></div>
  <div><label for="dm${s}S">Weapon skill</label><input id="dm${s}S" type="number" min="0" value="120" data-keep></div>
  <div><label for="dm${s}W">Weapon attack</label><input id="dm${s}W" type="number" min="0" value="52" data-keep></div>
  <div><label for="dm${s}F">Stance</label><select id="dm${s}F" data-keep>${opts([['off', 'Offensive'], ['bal', 'Balanced'], ['def', 'Defensive']], 'off')}</select></div>
  <div><label for="dm${s}C">Crit chance %</label><input id="dm${s}C" type="number" min="0" max="100" step="0.5" value="10" data-keep></div>
  <div><label for="dm${s}E">Crit extra damage %</label><input id="dm${s}E" type="number" min="0" step="1" value="10" data-keep></div></div>`;
tool('damage', 'Calculators', 'Damage calculator', `
<p class="lead">Compare two setups side by side: a level-up, a better weapon, more crit. Uses TibiaWiki's formulae; spell numbers are older community formulae, so treat them as a rough guide, not exact.</p>
<div class="cols even"><div class="card"><h2>Setup A</h2>${dmIn('A')}</div><div class="card"><h2>Setup B</h2>${dmIn('B')}<div class="row" style="margin-top:8px"><button class="btn sm" id="dmCp">Copy A into B</button></div></div></div>
<div class="card" id="dmOut"></div>`, () => {
  const get = s => ({ voc: $(`dm${s}V`).value, lvl: Math.max(1, val(`dm${s}L`)), ml: val(`dm${s}M`), skill: val(`dm${s}S`), atk: val(`dm${s}W`), stance: $(`dm${s}F`).value, cc: val(`dm${s}C`), ce: val(`dm${s}E`) });
  const a = get('A'), b = get('B'), A = dmCalc(a), Bc = dmCalc(b);
  const diff = (x, y) => { if (!(x > 0)) return ''; const d = (y / x - 1) * 100; return `<span class="${d > .05 ? 'pos' : d < -.05 ? 'neg' : 'note'}">${d > 0 ? '+' : ''}${d.toFixed(1)}%</span>`; };
  const row = (n, x, y, f = gp) => `<tr><td>${n}</td><td class="n">${f(x)}</td><td class="n">${f(y)}</td><td class="n">${diff(x, y)}</td></tr>`;
  const names = [...new Set([...A.sp.map(s => s.n), ...Bc.sp.map(s => s.n)])];
  $('dmOut').innerHTML = `<h2>Results</h2><table><thead><tr><th></th><th class="n">A</th><th class="n">B</th><th class="n">B vs A</th></tr></thead><tbody>
    ${row('Level/ML damage bonus', A.B, Bc.B)}
    ${row('Melee attack value (≈ max hit)', A.melee, Bc.melee)}
    ${row('Distance average hit', A.dist, Bc.dist)}
    ${row('Crit multiplier (average)', A.crit, Bc.crit, v => '×' + v.toFixed(3))}
    ${row('Melee with crits (average)', A.melee * A.crit, Bc.melee * Bc.crit)}
    ${names.map(n => { const x = A.sp.find(s => s.n === n), y = Bc.sp.find(s => s.n === n); return `<tr><td>${esc(n)}</td><td class="n">${x ? `${gp(x.lo)}–${gp(x.hi)}` : '–'}</td><td class="n">${y ? `${gp(y.lo)}–${gp(y.hi)}` : '–'}</td><td class="n">${x && y ? diff(x.avg * A.crit, y.avg * Bc.crit) : ''}</td></tr>`; }).join('')}</tbody></table>
    <p class="note">Before creature resistances, armour, imbuements, wheel and proficiency bonuses. Spell ranges use the old formulae (level/5 + magic level × factor), which CipSoft has tweaked since, so compare A vs B rather than trusting the raw numbers. "B vs A" for spells includes crits.</p>`;
}, () => {
  $('dmCp').onclick = () => { ['V', 'L', 'M', 'S', 'W', 'F', 'C', 'E'].forEach(k => { const v = $('dmA' + k).value; $('dmB' + k).value = v; kept['dmB' + k] = v; }); store.set('inputs', kept); run('damage'); };
});
