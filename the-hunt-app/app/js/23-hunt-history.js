/* ---------- Hunt history ---------- */
const logTime = s => { const m = String(s).match(/From (\d{4})-(\d{2})-(\d{2}),? (\d{2}):(\d{2})/); return m ? new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5]).getTime() : Date.now(); };
function parseHunt(t) {
  if (!t || !t.trim()) return null;
  if (/Loot Type:/i.test(t)) {
    const s = parseLog(t); if (!s.players.length || !s.hours) return null;
    return { party: s.players.length, hours: s.hours, profit: settle(s.players.map(p => ({ ...p, adj: p.balance }))).share, xp: 0, t: logTime(s.from) };
  }
  const g = k => { const m = t.match(new RegExp('^\\s*' + k + ':\\s*(-?[\\d,.]+)', 'mi')); return m ? num(m[1]) : null; }, h = t.match(/^\s*Session:\s*(\d+):(\d+)/mi);
  if (!h || g('Balance') == null) return null;
  return { party: 1, hours: +h[1] + h[2] / 60, profit: g('Balance'), xp: g('XP Gain') || 0, t: logTime(t) };
}
let hunts = store.get('hunts', []);
const spawnOpts = () => [...new Set(store.get('hunts', []).map(h => h.spawn))].sort().map(s => `<option value="${esc(s)}">`).join('');
tool('hunts', 'Trackers', 'Hunt history', `
<p class="lead">Which spawn actually pays? Paste a Hunting Session (solo) or Party Hunt analyser and name the spawn. Loot splits saved with a spawn name land here too.</p>
<div class="cols"><div class="card"><h2>Add a hunt</h2>
  <div class="row"><button class="btn pri" id="huPaste">Paste from clipboard</button><button class="btn sm" id="huCsv">Copy all as CSV</button></div>
  <label for="huLog">Analyser text</label><textarea id="huLog" spellcheck="false" placeholder="Session data: From …" style="min-height:110px"></textarea>
  <div class="g3"><div><label for="huS">Spawn</label><input id="huS" list="huSpawns" placeholder="e.g. Cobra Bastion"></div>
  <div><label for="huC">Character</label><input id="huC" data-keep></div>
  <div><label for="huX">Exp gained</label><input id="huX" type="number" min="0" placeholder="optional"></div></div>
  <p class="note" id="huPrev"></p>
  <div class="row"><button class="btn pri" id="huAdd">Save hunt</button></div><datalist id="huSpawns"></datalist>
</div><div><div class="card" id="huSum"></div><div class="card" id="huList"></div></div></div>`, () => {
  hunts = store.get('hunts', []);
  const p = parseHunt($('huLog').value);
  $('huPrev').innerHTML = p ? `${p.party > 1 ? `Party of ${p.party}, profit each` : 'Solo, balance'} <b>${gp(p.profit)}</b> in ${p.hours.toFixed(2)} h = <b>${gp(p.profit / p.hours)}/h</b>${p.xp ? ` · ${gp(p.xp / p.hours)} exp/h` : ''}` : $('huLog').value.trim() ? '<span class="err">Can\'t read that. Copy the analyser with its "Copy to Clipboard" button.</span>' : '';
  $('huSpawns').innerHTML = spawnOpts();
  const by = {};
  hunts.forEach(h => { const k = h.spawn.toLowerCase(), g = by[k] = by[k] || { spawn: h.spawn, n: 0, hrs: 0, prof: 0, xh: 0, xp: 0, best: -Infinity }; g.n++; g.hrs += h.hours; g.prof += h.profit; if (h.xp) { g.xh += h.hours; g.xp += h.xp; } g.best = Math.max(g.best, h.profit / h.hours); });
  const groups = Object.values(by).sort((a, b) => b.prof / b.hrs - a.prof / a.hrs);
  $('huSum').innerHTML = groups.length ? `<h2>By spawn</h2><table><thead><tr><th>Spawn</th><th class="n">Hunts</th><th class="n">Profit/h</th><th class="n">Exp/h</th><th class="n">Best/h</th></tr></thead><tbody>${groups.map((g, i) => `<tr${i ? '' : ' class="best"'}><td>${esc(g.spawn)}</td><td class="n">${g.n} <small class="note">${g.hrs.toFixed(1)} h</small></td><td class="n ${g.prof < 0 ? 'neg' : ''}">${gp(g.prof / g.hrs)}</td><td class="n">${g.xh ? gp(g.xp / g.xh) : '–'}</td><td class="n">${gp(g.best)}</td></tr>`).join('')}</tbody></table><p class="note">Party hunts count profit per person. Averages weigh by hours.</p>` : '<h2>No hunts yet</h2><p class="note">Save your first one on the left.</p>';
  $('huList').innerHTML = hunts.length ? `<h2>Recent</h2><table><thead><tr><th>When</th><th>Spawn</th><th class="n">Hours</th><th class="n">Profit/h</th><th></th></tr></thead><tbody>${hunts.slice(0, 40).map(h => `<tr><td>${ukT(h.t, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}${h.char ? `<br><small class="note">${esc(h.char)}</small>` : ''}</td><td><input class="hsp" data-sp="${h.id}" value="${esc(h.spawn)}" list="huSpawns" aria-label="Spawn name">${h.auto ? ' <small class="note">auto</small>' : ''}${h.party > 1 ? ` <small class="note">party ${h.party}</small>` : ''}</td><td class="n">${h.hours.toFixed(2)}</td><td class="n ${h.profit < 0 ? 'neg' : ''}">${gp(h.profit / h.hours)}</td><td class="n"><button class="btn sm" data-x="${h.id}" aria-label="Delete hunt">✕</button></td></tr>`).join('')}</tbody></table>` : '';
  $('huList').hidden = !hunts.length;
  $('huList').querySelectorAll('[data-x]').forEach(e => e.onclick = () => { hunts = hunts.filter(h => h.id !== e.dataset.x); store.set('hunts', hunts); run('hunts'); });
  $('huList').querySelectorAll('[data-sp]').forEach(e => e.onchange = () => { const h = hunts.find(x => x.id === e.dataset.sp), v = e.value.trim(); if (h && v) { h.spawn = v; h.auto = false; store.set('hunts', hunts); run('hunts'); toast('Spawn renamed'); } });
}, () => {
  const fill = () => { const p = parseHunt($('huLog').value); if (p && p.xp && !$('huX').value) $('huX').value = p.xp; run('hunts'); };
  $('huLog').addEventListener('input', fill);
  $('huPaste').onclick = async () => { try { const t = await readClip(); if (!t || !t.trim()) return toast('Clipboard is empty'); $('huLog').value = t; $('huX').value = ''; fill(); } catch (e) { $('huLog').focus(); toast('Press Ctrl+V'); } };
  $('huAdd').onclick = () => {
    const p = parseHunt($('huLog').value), sp = $('huS').value.trim();
    if (p && p.party === 1) bestiAdd(p.t, parseKills($('huLog').value));
    if (!p) return toast('Paste an analyser first');
    if (!sp) { $('huS').focus(); return toast('Name the spawn'); }
    hunts = store.get('hunts', []); hunts.unshift({ id: uid(), t: p.t, spawn: sp, char: $('huC').value.trim(), hours: p.hours, profit: p.profit, xp: +$('huX').value || p.xp || 0, party: p.party });
    store.set('hunts', hunts); $('huLog').value = ''; $('huX').value = ''; run('hunts'); toast('Hunt saved');
  };
  $('huCsv').onclick = () => copy(['date,spawn,character,party,hours,profit,exp', ...store.get('hunts', []).map(h => [new Date(h.t).toISOString(), `"${h.spawn.replace(/"/g, '""')}"`, `"${(h.char || '').replace(/"/g, '""')}"`, h.party, h.hours.toFixed(2), h.profit, h.xp].join(','))].join('\n'));
});
