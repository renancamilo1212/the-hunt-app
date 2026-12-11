/* ---------- Boss timers ---------- */
const BOSSES = ['Ahau', 'Bakragore', 'Brokul', 'Drume', 'Dragonking Zyrtarch', 'Faceless Bane', 'Ferumbras Mortal Shell', "Goshnar's Cruelty", "Goshnar's Greed", "Goshnar's Hatred", "Goshnar's Malice", "Goshnar's Megalomania", "Goshnar's Spite", 'Grand Master Oberon', 'Gaffir', 'Guard Captain Quaid', 'King Zelos', 'Kroazur', 'Lady Tenebris', 'Lloyd', 'Magma Bubble', 'Melting Frozen Horror', 'Neferi the Spy', 'Ratmiral Blackwhiskers', 'Scarlett Etzel', 'Sister Hetai', "Tentugly's Head", 'The Brainstealer', 'The Enraged Thorn Knight', 'The Last Lore Keeper', 'The Monster', 'The Nightmare Beast', 'The Primal Menace', 'The Time Guardian', 'Timira the Many-Headed', 'Urmahlullu the Weakened'];
let bosses = store.get('bosses', []);
/* boss pictures: TibiaWiki's animated sprite, tibia.com's library art (via TibiaData's boss list) as fallback */
let bTD = store.get('bossTD', null), bWiki = {}, bImgBusy = false;
async function bossImgs() {
  if (bImgBusy) return; bImgBusy = true;
  try {
    if (!bTD || Date.now() - bTD.t > 7 * 864e5) { const j = await getJ(TD + 'boostablebosses'); bTD = { t: Date.now(), m: Object.fromEntries(j.boostable_bosses.boostable_boss_list.map(b => [b.name, b.image_url])) }; store.set('bossTD', bTD); }
  } catch {}
  const need = [...new Set([...bossNames(), ...bosses.map(b => bKey(b.boss))])].filter(n => !(n in bWiki));
  need.forEach(n => bWiki[n] = ''); // tried once per session, so a failure can't loop
  try { if (need.length && window.desk && window.desk.wikiPaths) Object.assign(bWiki, await window.desk.wikiPaths(need)); } catch {}
  bImgBusy = false; rerun('boss');
}
const bossNames = () => [...new Set([...BOSSES, ...(bTD ? Object.keys(bTD.m) : [])])].sort((a, b) => a.localeCompare(b));
const bKey = n => { const l = n.toLowerCase(); return bossNames().find(x => x.toLowerCase() === l) || n; };
function bossSpr(name, sz = 48) {
  const n = bKey(name), td = bTD && bTD.m[n], wk = bWiki[n] ? `https://static.wikia.nocookie.net/tibia/images/${bWiki[n]}/revision/latest?path-prefix=en` : '';
  const a = wk || td, b = wk ? td : ''; // TibiaWiki's animated sprite first, tibia.com's still art as fallback
  return a ? `<img class="spr boss" src="${esc(a)}"${b ? ` data-fb="${esc(b)}"` : ''} width="${sz}" height="${sz}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<span class="spr boss" style="width:${sz}px;height:${sz}px"></span>`;
}
const bossFix = root => root && root.querySelectorAll('img.boss').forEach(i => i.onerror = () => { if (i.dataset.fb) { i.src = i.dataset.fb; i.removeAttribute('data-fb'); } else i.style.visibility = 'hidden'; });
const bReady = b => b.killed + b.cd * 36e5;
const saveBosses = () => { store.set('bosses', bosses); rerun('boss'); rerun('daily'); };
function checkBosses() {
  let ch = false;
  bosses.forEach(b => { if (!b.notified && bReady(b) <= Date.now()) { b.notified = ch = true; notify(`${b.boss} is ready`, `${b.char ? b.char + ' can' : 'You can'} fight ${b.boss} again.`, { icon: wikiImg(bWiki[bKey(b.boss)]), tool: 'boss' }); } });
  if (ch) saveBosses();
}
tool('boss', 'Trackers', 'Boss timers', `
<p class="lead">Log a kill, get a desktop alert when the cooldown is over. Every character is tracked separately. Most bosses are 20 h; change the hours if yours differs (it remembers per boss).</p>
<div class="cols"><div class="card"><h2>Log a kill</h2>
  <div class="g2"><div><label for="bsC">Character</label><input id="bsC" list="bsChars" data-keep placeholder="Your character"></div>
  <div><label for="bsB">Boss</label><input id="bsB" placeholder="Start typing…" autocomplete="off"></div>
  <div><label for="bsH">Cooldown (hours)</label><input id="bsH" type="number" min="0.1" step="0.5" value="20"></div>
  <div><label for="bsA">Killed at (blank = now)</label><input id="bsA" type="datetime-local"></div></div>
  <div class="row" style="margin-top:10px"><button class="btn pri" id="bsAdd">Log kill</button></div>
  <div id="bsHits" class="hits"></div><datalist id="bsChars"></datalist>
  <p class="note">Alerts need the app running (minimised is fine). Times shown in UK time.</p>
</div><div class="card" id="bsOut"></div></div>`, () => {
  bosses.sort((a, b) => bReady(a) - bReady(b));
  const now = Date.now();
  $('bsChars').innerHTML = [...new Set(bosses.map(b => b.char).filter(Boolean))].map(c => `<option value="${esc(c)}">`).join('');
  $('bsOut').innerHTML = bosses.length ? `<h2>Cooldowns</h2><table><thead><tr><th>Boss</th><th>Character</th><th>Ready</th><th></th></tr></thead><tbody>${bosses.map(b => { const r = bReady(b), ok = r <= now; return `<tr${ok ? ' class="best"' : ''}${bossAttr(b.boss)}>
    <td><div class="itm">${bossSpr(b.boss, 56)}<b>${bossName(b.boss)}</b></div></td><td>${esc(b.char || '–')}</td><td>${ok ? '<b class="pos">Ready</b>' : `${until(r)}<br><small class="note">${ukT(r)}</small>`}</td>
    <td class="n" style="white-space:nowrap"><button class="btn sm" data-k="${b.id}">Killed now</button> <button class="btn sm" data-x="${b.id}" aria-label="Remove ${esc(b.boss)}">✕</button></td></tr>`; }).join('')}</tbody></table>` : '<h2>No cooldowns yet</h2><p class="note">Log your first kill on the left.</p>';
  bossFix($('bsOut'));
  if (!bImgBusy && bosses.some(b => !(bKey(b.boss) in bWiki))) bossImgs();
  $('bsOut').querySelectorAll('[data-k]').forEach(e => e.onclick = () => { const b = bosses.find(x => x.id === e.dataset.k); b.killed = Date.now(); b.notified = false; saveBosses(); toast('Timer restarted'); });
  $('bsOut').querySelectorAll('[data-x]').forEach(e => e.onclick = () => { bosses = bosses.filter(x => x.id !== e.dataset.x); saveBosses(); });
}, () => {
  const pick = name => { $('bsB').value = name; const o = bosses.find(x => x.boss.toLowerCase() === name.toLowerCase()); $('bsH').value = o ? o.cd : 20; };
  $('bsB').oninput = () => {
    const q = $('bsB').value.trim().toLowerCase(); pick($('bsB').value.trim());
    if (q.length < 2) { $('bsHits').innerHTML = ''; return; }
    const exact = bossNames().some(n => n.toLowerCase() === q), hits = exact ? [] : bossNames().filter(n => n.toLowerCase().includes(q)).sort((a, b) => (b.toLowerCase().startsWith(q) - a.toLowerCase().startsWith(q)) || a.length - b.length).slice(0, 10);
    $('bsHits').innerHTML = hits.map(n => `<button class="btn sm hit" data-b="${esc(n)}">${bossSpr(n, 32)}<span>${esc(n)}</span></button>`).join('');
    bossFix($('bsHits'));
    $('bsHits').querySelectorAll('[data-b]').forEach(b => b.onclick = () => { pick(b.dataset.b); $('bsHits').innerHTML = ''; $('bsC').value ? $('bsAdd').focus() : $('bsC').focus(); });
  };
  bossImgs();
  $('bsAdd').onclick = () => {
    const boss = $('bsB').value.trim(), char = $('bsC').value.trim(), cd = +$('bsH').value || 20, a = $('bsA').value ? new Date($('bsA').value).getTime() : Date.now();
    if (!boss) { $('bsB').focus(); return toast('Pick a boss'); }
    const old = bosses.find(x => x.boss.toLowerCase() === boss.toLowerCase() && (x.char || '').toLowerCase() === char.toLowerCase());
    if (old) Object.assign(old, { cd, killed: a, notified: false }); else bosses.push({ id: uid(), boss, char, cd, killed: a, notified: false });
    bosses.forEach(x => { if (x.boss.toLowerCase() === boss.toLowerCase()) x.cd = cd; });
    $('bsB').value = ''; $('bsA').value = ''; $('bsHits').innerHTML = ''; saveBosses(); toast('Kill logged');
  };
});
