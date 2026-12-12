/* ---------- Bosstiary: every boss with its stats, drops and your kills ----------
   List and drops come from loot-data.js; resistances and damage are read from the boss's TibiaWiki page when you open it (kept 30 days). */
const BOSST = { Bane: [[25, 100, 300], [5, 15, 30]], Archfoe: [[5, 20, 60], [10, 30, 60]], Nemesis: [[1, 3, 5], [10, 30, 60]] }; // kills for Prowess / Expertise / Mastery, and the points each gives
const BOSST_ST = ['Not started', 'Prowess', 'Expertise', 'Mastery'];
function bosstInfo(cls, kills) { // → { need, st: stages done, pts: boss points, next: kills the next stage takes (0 = mastered) }
  const b = BOSST[cls]; if (!b) return null;
  const st = bestiStage(kills, b[0]); return { need: b[0], st, pts: b[1].slice(0, st).reduce((a, x) => a + x, 0), next: st < 3 ? b[0][st] : 0 };
}
let boPick = '', boN = 40, boBusy = '', boErr = {};
const bosstAll = () => lootAll.filter(c => c.bcls);
const boKills = (tot, c) => (tot[c.k] || {}).kills || 0;
function bossOpen(name) { show('bosstiary'); $('boQ').value = $('boCls').value = $('boSt').value = ''; boPick = name; boDraw(); $('boCard').scrollIntoView({ block: 'start' }); }
/* any boss shown elsewhere in the app opens its page here: bossAttr() on the row or picture, bossName() for its name (a real button, so the keyboard works too) */
const BO_ALIAS = { 'dragonking zyrtarch': 'Soul of Dragonking Zyrtarch', tentugly: "Tentugly's Head" };
function bossGet(n) { const c = lootGet(BO_ALIAS[crKey(n)] || n); return c && c.bcls ? c : null; }
const bossAttr = n => { const c = bossGet(n); return c ? ` data-boss="${esc(c.name)}" title="See ${esc(c.name)} in the Bosstiary"` : ''; };
const bossName = n => { const a = bossAttr(n); return a ? `<button class="lolink"${a}>${esc(n)}</button>` : esc(n); };
document.addEventListener('click', e => {
  const el = e.target.closest && e.target.closest('[data-boss]'); if (!el) return;
  const b = e.target.closest('button,a,input,select,label'); if (b && b !== el && el.contains(b)) return; // the row's own buttons keep their job
  bossOpen(el.dataset.boss);
});
function bossLog(c) { show('boss'); const i = $('bsB'); i.value = c.name; i.dispatchEvent(new Event('input')); $('bsHits').innerHTML = ''; if (c.cd > 0 && !bosses.some(b => crKey(b.boss) === c.k)) $('bsH').value = c.cd; }
function boStats(c) { // what it hits with and what it's weak to
  const x = crGet(c.name), gone = (crData[c.k] || {}).miss && crData[c.k].v === CR_V;
  if (!x) return `<p class="note">${gone ? 'TibiaWiki has no stats for this boss.' : boErr[c.name] ? `Could not reach TibiaWiki: ${boErr[c.name]} <button class="btn sm" id="boRe">Retry</button>` : 'Reading its stats on TibiaWiki…'}</p>`;
  const hit = Object.entries(x.dmg).sort((a, b) => b[1] - a[1]), weak = ATK.filter(e => x.weak[e] != null).map(e => [e, x.weak[e]]).sort((a, b) => b[1] - a[1]);
  return `<div class="cols even"><div><h4>Hits you with</h4>${hit.map(([e, v]) => elBar(e, v, hit[0][1], gp(v))).join('') || '<p class="note">TibiaWiki lists no damage numbers.</p>'}${hit.length ? '<p class="note">Biggest hit recorded per element.</p>' : ''}</div>
    <div><h4>Damage it takes</h4>${weak.map(([e, v]) => elBar(e, v, 150, v <= 0 ? '<span class="neg">immune</span>' : `<span class="${v > 100 ? 'pos' : v < 100 ? 'neg' : ''}">${Math.round(v)}%</span>`)).join('') || '<p class="note">TibiaWiki lists no resistances.</p>'}${weak.length ? '<p class="note">100% = normal. Above is a weakness, below is a resistance.</p>' : ''}</div></div>`;
}
/* the third column: where, how it fights, and how to beat it (all from its TibiaWiki page) */
const boPara = s => s.split(/\n+/).map(l => l.trim()).filter(Boolean).reduce((o, l) => { const li = /^[*#]+\s*/.test(l); if (li) { if (!o.ul) o.h += '<ul>', o.ul = 1; o.h += '<li>' + esc(l.replace(/^[*#]+\s*/, '')) + '</li>'; } else { if (o.ul) o.h += '</ul>', o.ul = 0; o.h += '<p>' + esc(l) + '</p>'; } return o; }, { h: '', ul: 0 });
const boText = s => { const o = boPara(s); return o.h + (o.ul ? '</ul>' : ''); };
function boInfo(c) {
  const x = crGet(c.name), i = x && x.info;
  if (!i) return x ? '<p class="note">TibiaWiki has no details for this boss.</p>' : '<p class="note">Reading TibiaWiki…</p>';
  const yn = v => /^yes/i.test(v) ? 'yes' : /^no/i.test(v) ? 'no' : v;
  const facts = [['Location', i.where], ['Spawns', i.spawn], ['Max damage', i.maxdmg], ['Fight time limit', i.time], ['Walks through', i.through], ['Walks around', i.around], ['Paralysable', /^yes/i.test(i.para) ? 'no' : /^no/i.test(i.para) ? 'yes' : ''], ['Sees invisible', yn(i.invis)], ['Pushable', yn(i.push)], ['Speed', i.speed], ['Armour', i.armor], ['Mitigation', i.mit && i.mit + '%'], ['Added in', i.ver]].filter(f => f[1]);
  return `<h4>About</h4>${facts.length ? `<table class="bofacts"><tbody>${facts.map(([k, v]) => `<tr><th>${k}</th><td>${esc(v)}</td></tr>`).join('')}</tbody></table>` : ''}
    ${i.ab.length ? `<h4>Attacks</h4><ul class="boab">${i.ab.map(a => `<li>${a.e ? elIco(a.e) : '<i class="eli"></i>'}<span>${esc(a.n)}</span>${a.d ? `<b>${esc(a.d)}</b>` : ''}</li>`).join('')}</ul>` : ''}
    <h4>Strategy</h4>${i.strat ? `<div class="botxt">${boText(i.strat)}</div>` : '<p class="note">TibiaWiki has no strategy for this boss yet.</p>'}
    ${i.behave ? `<h4>Behaviour</h4><div class="botxt">${boText(i.behave)}</div>` : ''}${i.notes ? `<h4>Notes</h4><div class="botxt">${boText(i.notes)}</div>` : ''}
    <p class="note">From <a href="${esc(wikiUrl(c.name))}" target="_blank" rel="noopener">its TibiaWiki page</a>.</p>`;
}
function boHtml(c, q, kills) {
  const i = bosstInfo(c.bcls, kills), top = i.need[2], pct = Math.min(1, kills / top) * 100;
  return `<div class="lohead">${wikiSpr(c.name, '', 64)}<div><h2>${esc(c.name)}</h2><p class="note">${[esc(c.bcls), esc(c.cls), c.hp && gp(c.hp) + ' hp', c.exp && gp(c.exp) + ' exp', c.cd > 0 && (c.cd < 1 ? Math.round(c.cd * 60) + ' min cooldown' : c.cd + ' h cooldown')].filter(Boolean).join(' · ')}</p></div>
    <div class="row"><button class="btn sm" id="boLog" title="Start its cooldown in Boss timers">Log kill</button><button class="btn sm" data-prep="${esc(c.name)}">Prep</button><a class="btn sm" href="${esc(wikiUrl(c.name))}" target="_blank" rel="noopener">Wiki</a></div></div>
    <h4>Your kills</h4><div class="bocnt"><input id="boK" type="number" min="0" value="${kills}" aria-label="Your kills of ${esc(c.name)}"><button class="btn sm" id="boKs">Save</button>
      <div class="bbar2" title="Stages at ${i.need.join(' / ')}"><b style="width:${pct.toFixed(1)}%"></b>${i.need.slice(0, 2).map(n => `<i style="left:${(n / top * 100).toFixed(1)}%"></i>`).join('')}</div></div>
    <p class="note">${i.st === 3 ? '<b class="pos">Mastery</b>: complete' : `<b>${BOSST_ST[i.st]}</b> · ${gp(i.next - kills)} more for ${BOSST_ST[i.st + 1]}`} · ${i.pts} of ${BOSST[c.bcls][1].reduce((a, x) => a + x, 0)} boss points</p>
    ${boStats(c)}`;
}
function boDraw() {
  if (!$('boList')) return;
  const tot = bestiTotals(), q = $('boQ').value, fs = $('boSt').value, inf = c => bosstInfo(c.bcls, boKills(tot, c));
  const ok = ({ c }) => { if (!fs) return true; const k = boKills(tot, c), st = inf(c).st; return fs === 'none' ? !k : fs === 'going' ? k > 0 && st < 3 : st === 3; };
  const r = lootFind(q, { set: 'bosst', bcls: $('boCls').value }); r.names = r.names.filter(ok); r.items = r.items.filter(ok);
  if (!boPick) { const c = (boosted && boosted.b && bossGet(boosted.b.name)) || bosstAll()[0]; boPick = c ? c.name : ''; }
  const row = ({ c, d }) => { const k = boKills(tot, c), i = inf(c);
    return `<button class="lorow" data-bo="${esc(c.name)}" aria-pressed="${c.name === boPick}">${wikiSpr(c.name, '', 32)}<span><b>${esc(c.name)}</b><small>${d ? esc(d.item) : [c.bcls, c.hp && gp(c.hp) + ' hp', c.exp && gp(c.exp) + ' exp'].filter(Boolean).map(esc).join(' · ')}</small></span><em class="${d ? 'gold' : i.st === 3 ? 'pos' : ''}">${d ? esc(d.p > 0 ? (c.kills < 300 ? '~' : '') + lootPct(d.p) : d.r || '?') : i.st === 3 ? 'Mastered' : k ? `${gp(k)} / ${gp(i.next)}` : ''}</em></button>`; };
  const nm = r.names.slice(0, boN), it = r.items.slice(0, boN);
  $('boList').innerHTML = (r.names.length ? `<h4>${q.trim() ? 'Bosses' : 'All'} (${gp(r.names.length)})</h4>${nm.map(row).join('')}` : '') + (r.items.length ? `<h4>Dropped by (${gp(r.items.length)})</h4>${it.map(row).join('')}` : '')
    + (!r.names.length && !r.items.length ? '<p class="note">No boss matches.</p>' : '') + (r.names.length > boN || r.items.length > boN ? '<button class="btn sm" id="boMore">Show more</button>' : '');
  $('boList').querySelectorAll('[data-bo]').forEach(b => b.onclick = () => { boPick = b.dataset.bo; boDraw(); if (matchMedia('(max-width:900px)').matches) $('boOut').scrollIntoView({ block: 'start' }); });
  if ($('boMore')) $('boMore').onclick = () => { boN += 60; boDraw(); };
  const c = lootGet(boPick); $('boOut').innerHTML = c && c.bcls ? boHtml(c, q, boKills(tot, c)) : '<p class="note">Pick a boss to see its stats and drops.</p>';
  $('boInfo').innerHTML = c && c.bcls ? boInfo(c) : ''; $('boDrops').innerHTML = c && c.bcls ? `<h4>Drops</h4>${lootDrops(c, q)}` : '';
  if (c && c.bcls) {
    const x = crData[c.k];
    if ((!x || x.v !== CR_V || Date.now() - x.t > 30 * 864e5) && !boBusy && !boErr[c.name]) { boBusy = c.name; crLoad([c.name]).catch(e => { boErr[c.name] = errMsg(e); }).finally(() => { boBusy = ''; rerun('bosstiary'); }); }
    if ($('boRe')) $('boRe').onclick = () => { delete boErr[c.name]; boDraw(); };
    $('boLog').onclick = () => bossLog(c);
    const save = () => { const n = Math.max(0, Math.floor(+$('boK').value || 0)); $('boK').blur(); besti.base[c.k] = { n, t: Date.now() }; bestiSave(); toast(`${c.name}: ${gp(n)} kills`); };
    $('boKs').onclick = save; $('boK').onkeydown = e => { if (e.key === 'Enter') save(); };
    $('boOut').querySelectorAll('[data-prep]').forEach(b => b.onclick = () => prepCreature(b.dataset.prep));
    $('boDrops').querySelectorAll('[data-item]').forEach(b => b.onclick = () => { $('boQ').value = b.dataset.item; $('boCls').value = $('boSt').value = ''; boN = 40; boDraw(); $('boCard').scrollIntoView({ block: 'start' }); });
  }
  bossFix($('boCard'));
  wikiNeed([...nm, ...it].map(x => x.c.name).concat(c ? [c.name, ...c.drops.map(d => d.item)] : []), boDraw);
  /* the list is as tall as the details beside it: load more rows until that space is filled */
  setTimeout(() => { const L = $('boList'); if (L && $('boMore') && boN < 400 && L.scrollHeight <= L.clientHeight + 40) { boN += 40; boDraw(); } }, 50);
  const all = bosstAll().map(b => ({ c: b, k: boKills(tot, b), i: inf(b) })), hit = all.filter(x => x.k > 0), near = hit.filter(x => x.i.st < 3).sort((a, b) => (a.i.next - a.k) - (b.i.next - b.k))[0];
  $('boTop').innerHTML = `<div class="figs">${fig('Bosses killed', `${hit.length} / ${all.length}`)}${fig('Mastered', all.filter(x => x.i.st === 3).length, 'pos')}${fig('Boss points', gp(all.reduce((a, x) => a + x.i.pts, 0)), 'gold')}</div>
    <p class="note">${near ? `Closest: <b class="gold">${esc(near.c.name)}</b>, ${gp(near.i.next - near.k)} more for ${BOSST_ST[near.i.st + 1]}. ` : ''}Kills come from the Hunting Session analysers you copy in Tibia. Set a boss's count once to match your in-game Bosstiary; new kills add on top.</p>`;
}
tool('bosstiary', 'Trackers', 'Bosstiary', `
<p class="lead">Every boss: health, experience, what it hits with, what it's weak to and what it drops. Plus your progress to Prowess, Expertise and Mastery.</p>
<div class="card" id="boTop"></div>
<div class="card" id="boCard" style="margin-top:14px"><div class="lofil"><div><label for="boQ">Boss or item</label><input id="boQ" type="search" placeholder="e.g. Chagorz, or Bag You Covet" autocomplete="off"></div>
  <div><label for="boCls">Class</label><select id="boCls">${opts([['', 'Any'], ...Object.keys(BOSST).map(x => [x, x])], '')}</select></div>
  <div><label for="boSt">Progress</label><select id="boSt">${opts([['', 'Any'], ['none', 'Not killed yet'], ['going', 'In progress'], ['done', 'Mastered']], '')}</select></div></div>
  <div class="cols lo bo3"><div id="boList"></div><div id="boOut"></div><div id="boInfo"></div><div id="boDrops"></div></div></div>`, () => boDraw(), () => {
  const go = () => { boN = 40; boDraw(); };
  $('boQ').addEventListener('input', go); ['boCls', 'boSt'].forEach(i => $(i).addEventListener('change', go));
});
