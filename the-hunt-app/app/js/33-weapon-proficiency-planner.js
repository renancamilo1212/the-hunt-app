/* ---------- Weapon proficiency planner ---------- */
const PF_SK = { 1: 'Magic Level', 6: 'Shielding', 7: 'Distance Fighting', 8: 'Sword Fighting', 9: 'Club Fighting', 10: 'Axe Fighting', 11: 'Fist Fighting' };
const PF_EL = { 1: 'Physical', 8: 'Fire', 16: 'Earth', 32: 'Energy', 64: 'Ice', 128: 'Holy', 256: 'Death', 1048576: 'Healing' };
const PF_SP = {"1":"Light Healing","2":"Intense Healing","13":"Energy Wave","19":"Fire Wave","21":"Sudden Death","22":"Energy Beam","23":"Great Energy Beam","24":"Hell's Core","43":"Strong Ice Wave","56":"Wrath of Nature","57":"Strong Ethereal Spear","59":"Front Sweep","61":"Brutal Strike","62":"Annihilation","80":"Berserk","84":"Heal Friend","87":"Force Strike","88":"Energy Strike","89":"Flame Strike","105":"Fierce Berserk","106":"Groundshaker","107":"Whirlwind Throw","112":"Ice Strike","113":"Terra Strike","118":"Eternal Winter","119":"Rage of the Skies","120":"Terra Wave","121":"Ice Wave","122":"Divine Missile","123":"Wound Cleansing","124":"Divine Caldera","125":"Divine Healing","141":"Inflict Wound","148":"Physical Strike","150":"Strong Flame Strike","153":"Strong Terra Strike","154":"Ultimate Flame Strike","155":"Ultimate Energy Strike","156":"Ultimate Ice Strike","157":"Ultimate Terra Strike","158":"Intense Wound Cleansing","169":"Apprentice's Strike","173":"Chill Out","177":"Buzz","178":"Scorch","238":"Divine Dazzle","240":"Great Fire Wave","258":"Divine Grenade","260":"Great Death Beam","261":"Executioner's Throw","263":"Ice Burst","264":"Avatar of Steel","265":"Avatar of Light","266":"Avatar of Storm","267":"Avatar of Nature","268":"Divine Empowerment","270":"Lesser Ethereal Spear","271":"Lesser Front Sweep","283":"Avatar of Balance","287":"Flurry of Blows","288":"Chained Penance","289":"Greater Flurry of Blows","290":"Mystic Repulse","292":"Greater Tiger Clash","293":"Devastating Knockout","294":"Sweeping Takedown","301":"Thousand Fist Blows","302":"Divine Barrage","303":"Ethereal Barrage","310":"Death Echo","316":"Shield Slam","318":"Forked Thorns"};
const PF_AUG = { 2: 'base damage', 3: 'healing', 14: 'life leech', 15: 'mana leech', 16: 'critical extra damage', 17: 'critical hit chance' };
const PF_BEST = ['Amphibic', 'Aquatic', 'Bird', 'Construct', 'Demon', 'Dragon', 'Elemental', 'Fey', 'Giant', 'Human', 'Humanoid', 'Lycanthrope', 'Magical', 'Mammal', 'Plant', 'Reptile', 'Slime', 'Undead', 'Vermin', 'Extra Dimensional', 'Inkborn'];
const PF_XP = { std: [1750, 25e3, 1e5, 4e5, 2e6, 8e6, 3e7, 6e7, 9e7], kn: [1250, 2e4, 8e4, 3e5, 15e5, 6e6, 2e7, 4e7, 6e7], xb: [600, 8e3, 3e4, 15e4, 65e4, 25e5, 1e7, 2e7, 3e7] };
const PF_KILL = [['Harmless', 1], ['Trivial', 30], ['Easy', 70], ['Medium', 100], ['Hard', 165], ['Challenging', 240], ['Bosstiary: Bane', 500], ['Bosstiary: Archfoe', 5000], ['Bosstiary: Nemesis', 15000]];
const pfPc = v => { const x = v * 100, r = Math.round(x); return Math.abs(x - r) < 1e-6 ? r : x.toFixed(2); };
const pfSk = p => PF_SK[p.SkillId] || 'skill', pfEl = p => PF_EL[p.ElementId != null ? p.ElementId : p.DamageType] || '';
function pfText(p) {
  const v = p.Value, P = pfPc(v);
  switch (p.Type) {
    case 0: return `+${v} attack`; case 1: return `+${v} defence`; case 2: return `+${v} defence modifier`;
    case 3: return `+${v} ${pfSk(p)}`; case 4: return `+${v} ${pfEl(p)} Magic Level`;
    case 5: return `${p.AugmentType === 6 ? `${v < 0 ? v : '-' + v}s cooldown` : `+${P}% ${PF_AUG[p.AugmentType] || 'bonus'}`} for ${PF_SP[p.SpellId] || 'spell #' + p.SpellId}`;
    case 6: return `+${P}% damage against ${p.BestiaryName || 'a creature class'}`;
    case 7: return `+${P}% damage against bosses and Sinister Embraced`;
    case 8: return `+${P}% critical hit chance`;
    case 9: return `+${P}% critical extra hit chance for ${pfEl(p)} spells and runes`;
    case 10: return `+${P}% critical hit chance for offensive runes`;
    case 11: return `+${P}% critical hit chance for auto-attacks`;
    case 12: return `+${P}% critical extra damage`;
    case 13: return `+${P}% critical extra damage for ${pfEl(p)} spells and runes`;
    case 14: return `+${P}% critical extra damage for offensive runes`;
    case 15: return `+${P}% critical extra damage for auto-attacks`;
    case 16: return `+${P}% mana leech`; case 17: return `+${P}% life leech`;
    case 18: return `+${v} mana on hit`; case 19: return `+${v} hit points on hit`;
    case 20: return `+${v} mana on kill`; case 21: return `+${v} hit points on kill`;
    case 22: return `+${v} damage at range ${p.Range}`; case 23: return `+${P}% hit chance`; case 24: return `+${v} range`;
    case 25: return `+${P}% of your ${pfSk(p)} as extra damage for auto-attacks`;
    case 26: return `+${P}% of your ${pfSk(p)} as extra damage for your spells`;
    case 27: return `+${P}% of your ${pfSk(p)} as extra healing for your spells`;
    case 28: return `+${P}% damage against targets above 95% hit points`;
    case 29: return `+${P}% damage against targets below 30% hit points`;
    case 30: return `+${P}% armor penetration`; case 31: return `+${P}% ${pfEl(p)} pierce`;
    case 32: return `Offensive spells have a ${pfPc(p.Probability || 0)}% chance to fire a homing missile that deals ${pfEl(p)} damage equal to ${pfPc(p.Multiplier || 0)}% of your level`;
    case 33: return `+${P}% of your highest combat skill as extra damage for auto-attacks`;
  }
  return `Perk type ${p.Type}`;
}
/* icon: [sheet, 0-based index] from the client's weapon-mastery sheets (CipSoft art) */
const PF_GEN = { 0: 0, 1: 1, 2: 2, 7: 3, 8: 4, 10: 5, 11: 6, 12: 7, 14: 8, 15: 9, 17: 10, 16: 11, 19: 12, 18: 13, 21: 14, 20: 15, 22: 16, 23: 17, 24: 18, 28: 19, 29: 20, 30: 21 };
const PF_SKI = { 8: 0, 10: 1, 9: 2, 11: 3, 1: 4, 6: 5, 7: 6 }, PF_MLI = { 8: 0, 64: 1, 16: 2, 32: 3, 256: 4, 128: 5, 1048576: 6 }, PF_ELI = { 1: 0, 8: 1, 32: 2, 16: 3, 64: 4, 256: 5, 128: 6 };
function pfIcon(p) {
  const s = (f, i) => i == null || i < 0 ? '' : `<span class="pfi" style="background-image:url('tibia/prof/${f}.png');background-position:-${i * 32}px 0"></span>`, e = PF_ELI[p.ElementId != null ? p.ElementId : p.DamageType];
  if (p.Type in PF_GEN) return s('icons-weaponmastery', PF_GEN[p.Type]);
  switch (p.Type) {
    case 3: return s('icons-weaponmastery-offensiveBonusSkill', PF_SKI[p.SkillId]);
    case 4: return s('icon-weaponsmastery-specializedMagicLevel', PF_MLI[p.DamageType]);
    case 25: return s('icons-weaponmastery-gainExtraDamageAutoAttack', PF_SKI[p.SkillId]);
    case 33: return s('icons-weaponmastery-gainExtraDamageAutoAttack', 8);
    case 26: return s('icons-weaponmastery-gainExtraDamageSpells', PF_SKI[p.SkillId]);
    case 27: return s('icons-weaponmastery-gainExtraHealingSpells', PF_SKI[p.SkillId]);
    case 9: return s('icons-weaponmastery-criticalHitChanceElement', e);
    case 13: return s('icons-weaponmastery-criticalExtraDamageElement', e);
    case 31: return s('icons-weaponmastery-elementalPiercing', e);
    case 32: return s('icons-weaponmastery-homingMissile', e);
    case 6: return s('icons-weaponmastery-damagaAgainstBestiary', PF_BEST.indexOf(p.BestiaryName));
    case 5: { const n = PF_SP[p.SpellId]; return n ? `<span class="pfi">${wikiSpr(n, '', 32)}</span>` : ''; }
  }
  return '';
}
let pfData = null, pfSrc = '', pfErr = '', pfPick = store.get('profPick', {});
const pfName = n => n.replace(/^(Sword|Axe|Club|Caster|Fist|Distance|Rod|Wand) (1H|2H) /, '').replace(/^Throw - /, '');
const pfKind = n => /crossbow/i.test(n) ? 'xb' : /\b(Sword|Axe|Club)\b/.test(n) && !/Caster|Rod|Wand/.test(n) ? 'kn' : 'std';
async function pfLoad() {
  try { const r = window.desk && window.desk.profData ? await window.desk.profData() : { src: 'bundled', data: await (await fetch('prof-data.json')).json() };
    pfData = r.data.filter(x => x.Levels && x.Levels.length).sort((a, b) => a.Name.localeCompare(b.Name)); pfSrc = r.src; }
  catch (e) { pfErr = errMsg(e); }
  run('prof');
}
tool('prof', 'Planners', 'Weapon proficiency', `
<p class="lead">Pick one perk per level for any weapon, see the summary, and work out how many kills the next level takes. Perk trees come straight from your Tibia client.</p>
<div class="cols"><div><div class="card"><h2>Weapon</h2>
  <label for="pfQ">Search proficiency</label><input id="pfQ" placeholder="e.g. sanguine sword, magic sword, spear" autocomplete="off">
  <div id="pfHits" class="hits"></div><p class="note" id="pfSrc"></p></div>
  <div class="card" id="pfSum"></div>
  <div class="card"><h2>Kills to level</h2>
  <div class="g2"><div><label for="pfK">Creature</label><select id="pfK" data-keep>${opts(PF_KILL.map(([n, x], i) => [i, `${n} (${gp(x)} xp)`]), 3)}</select></div>
  <div><label for="pfSt">Influenced stacks / fiendish</label><select id="pfSt" data-keep>${opts([[0, 'Normal'], [1, '1 stack'], [2, '2 stacks'], [3, '3 stacks'], [4, '4 stacks'], [5, '5 stacks'], ['f', 'Fiendish (×2.5)']], 0)}</select></div>
  <div><label for="pfT">Weapon type</label><select id="pfT" data-keep>${opts([['auto', 'Auto from name'], ['std', 'Standard'], ['kn', 'Knight weapon'], ['xb', 'Crossbow']], 'auto')}</select></div>
  <div><label for="pfLv">Proficiency level now</label><select id="pfLv" data-keep>${opts([0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => [i, i ? 'Level ' + i : 'None yet']), 0)}</select></div>
  <div><label for="pfX">XP into the next level</label><input id="pfX" type="number" min="0" value="0" data-keep></div></div>
  <div id="pfKills"></div></div></div>
<div class="card" id="pfTree"></div></div>`, () => {
  if (!pfData) { $('pfTree').innerHTML = pfErr ? `<p class="err">Could not load the perk trees: ${pfErr}</p>` : '<p class="note">Loading perk trees…</p>'; if (!pfErr && !pfLoad.on) { pfLoad.on = 1; pfLoad(); } return; }
  $('pfSrc').textContent = `${pfData.length} weapons, ${pfSrc === 'client' ? 'read from your Tibia client' : 'bundled copy (Tibia client not found)'}.`;
  const sel = pfData.find(x => x.Name === kept.pfSel) || pfData[0], pick = pfPick[sel.Name] || [];
  const all = Object.values(Object.fromEntries(sel.Levels.flatMap(l => l.Perks).filter(p => p.Type === 5).map(p => [p.SpellId, PF_SP[p.SpellId]])));
  wikiNeed(all, () => rerun('prof'));
  $('pfTree').innerHTML = `<div class="row" style="justify-content:space-between"><h2>${esc(pfName(sel.Name))}${pfName(sel.Name) !== sel.Name ? ` <small class="note">${esc(sel.Name)}</small>` : ''}</h2><button class="btn sm" id="pfClr">Clear picks</button></div>
    ${sel.Levels.map((l, i) => `<div class="pfl"><div class="pfn"><img src="tibia/prof/icon-masterylevel-${Math.min(i + 1, 7)}${pick[i] != null ? '-gold' : ''}.png" alt="" width="76" height="34"><small>Level ${i + 1}</small></div>
      <div class="pfp">${l.Perks.map((p, j) => `<button class="pfb${pick[i] === j ? ' on' : ''}" data-l="${i}" data-j="${j}" aria-pressed="${pick[i] === j}">${pfIcon(p)}<span>${esc(pfText(p))}</span></button>`).join('')}</div></div>`).join('')}
    <p class="note">One perk per level. Swapping a chosen perk later costs dust: the first from level 3 on (250 dust), the second once mastered (1,000 dust).</p>`;
  sprFix($('pfTree')); bossFix($('pfTree'));
  $('pfTree').querySelectorAll('[data-l]').forEach(b => b.onclick = () => { const a = pfPick[sel.Name] = pfPick[sel.Name] || [], i = +b.dataset.l, j = +b.dataset.j; a[i] = a[i] === j ? null : j; store.set('profPick', pfPick); run('prof'); });
  $('pfClr').onclick = () => { delete pfPick[sel.Name]; store.set('profPick', pfPick); run('prof'); };
  const chosen = sel.Levels.map((l, i) => pick[i] != null && l.Perks[pick[i]]).filter(Boolean);
  $('pfSum').innerHTML = `<h2>Your build</h2>${chosen.length ? `<ul class="pfs">${chosen.map(p => `<li>${pfIcon(p)}<span>${esc(pfText(p))}</span></li>`).join('')}</ul>` : '<p class="note">Click a perk on each level.</p>'}
    ${chosen.length ? '<div class="row"><button class="btn sm" id="pfCopy">Copy build</button></div>' : ''}`;
  bossFix($('pfSum'));
  if ($('pfCopy')) $('pfCopy').onclick = () => copy(`${pfName(sel.Name)} proficiency:\n` + chosen.map((p, i) => `L${i + 1}: ${pfText(p)}`).join('\n'));
  const kind = $('pfT').value === 'auto' ? pfKind(sel.Name) : $('pfT').value, xp = PF_XP[kind], [kn, base] = PF_KILL[+$('pfK').value] || PF_KILL[3], st = $('pfSt').value;
  const per = st === 'f' ? base * 2.5 : base * (1 + .1 * (+st || 0)), have = Math.max(0, val('pfX'));
  const lv = +$('pfLv').value || 0; let cum = 0;
  $('pfKills').innerHTML = `<table><thead><tr><th>Level</th><th class="n">XP for it</th><th class="n">Kills</th><th class="n">Kills from now</th></tr></thead><tbody>${xp.map((x, i) => { const left = i < lv ? 0 : x - (i === lv ? Math.min(have, x) : 0); cum += left; return `<tr${i === lv ? ' class="best"' : ''}${i < lv ? ' style="opacity:.45"' : ''}><td>${i + 1}${i >= 7 ? ' <small class="note">mastery</small>' : ''}</td><td class="n">${gp(x)}</td><td class="n">${i < lv ? 'done' : gp(Math.ceil(left / per))}</td><td class="n">${i < lv ? '' : gp(Math.ceil(cum / per))}</td></tr>`; }).join('')}</tbody></table>
    <p class="note">${{ std: 'Standard', kn: 'Knight weapon', xb: 'Crossbow' }[kind]} table, ${gp(per)} xp a ${esc(kn.toLowerCase())} kill. Levels 8–9 are mastery. Numbers from TibiaWiki.</p>`;
}, () => {
  $('pfQ').oninput = () => {
    const q = $('pfQ').value.trim().toLowerCase(), words = q.split(/\s+/).filter(Boolean);
    if (!pfData || q.length < 2) { $('pfHits').innerHTML = ''; return; }
    const hits = pfData.filter(x => words.every(w => x.Name.toLowerCase().includes(w))).slice(0, 14);
    $('pfHits').innerHTML = hits.length ? hits.map(x => `<button class="btn sm hit" data-n="${esc(x.Name)}"><span>${esc(pfName(x.Name))}<small>${esc(x.Name)} · ${x.Levels.length} levels</small></span></button>`).join('') : '<p class="note">No weapon matches.</p>';
    $('pfHits').querySelectorAll('[data-n]').forEach(b => b.onclick = () => { kept.pfSel = b.dataset.n; store.set('inputs', kept); $('pfQ').value = ''; $('pfHits').innerHTML = ''; run('prof'); });
  };
});
