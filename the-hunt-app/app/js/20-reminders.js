/* ---------- Reminders ---------- */
const RTYPES = [['imbue', 'Imbuements run out', 'Time left (h:mm)', '20:00'], ['stamina', 'Stamina full (42:00)', 'Stamina now (h:mm)', '36:00'], ['prey', 'Prey free reroll', 'Time until reroll (h:mm)', '20:00'], ['daily', 'Daily reward (every server save)', '', ''], ['custom', 'Custom', 'In (h:mm)', '1:00']];
const stamFullMin = c => 10 + Math.max(0, 2340 - c) * 3 + Math.max(0, 2520 - Math.max(c, 2340)) * 6;
let rems = store.get('rems', []);
const saveRems = () => { store.set('rems', rems); rerun('timers'); rerun('daily'); };
function checkRems() {
  let ch = false;
  rems.forEach(r => { if (!r.notified && r.due <= Date.now()) { ch = true; notify(r.label, r.char ? `${r.char}: ${r.label.toLowerCase()}.` : '', { tool: 'timers' }); if (r.repeat === 'ss') r.due = nextSS(); else r.notified = true; } });
  if (ch) saveRems();
}
tool('timers', 'Trackers', 'Reminders', `
<p class="lead">Desktop alerts for the stuff you always forget: imbuements, stamina, prey rerolls, daily reward, or anything else.</p>
<div class="cols"><div class="card"><h2>New reminder</h2>
  <div class="g2"><div><label for="rmY">What</label><select id="rmY" data-keep>${opts(RTYPES.map(r => [r[0], r[1]]), 'imbue')}</select></div>
  <div><label for="rmC">Character (optional)</label><input id="rmC" list="bsChars2" data-keep></div>
  <div id="rmTw"><label for="rmT" id="rmTl">Time left (h:mm)</label><input id="rmT" value="20:00"></div>
  <div><label for="rmL">Label (optional)</label><input id="rmL" placeholder="Imbuements run out"></div></div>
  <div class="row" style="margin-top:10px"><button class="btn pri" id="rmAdd">Add reminder</button></div><datalist id="bsChars2"></datalist>
  <p class="note" id="rmNote"></p>
</div><div class="card" id="rmOut"></div></div>`, () => {
  const ty = $('rmY').value, def = RTYPES.find(r => r[0] === ty);
  $('rmTw').hidden = ty === 'daily'; $('rmTl').textContent = def[2]; $('rmL').placeholder = def[1];
  $('rmNote').textContent = { imbue: 'Imbuements only tick outside protection zones, so this alerts at the earliest they could run out.', stamina: 'Counts offline regeneration from now (10 min delay, then 1 min per 3, bonus hours 1 per 6).', prey: 'Free reroll comes back 20 h after you used it.', daily: 'Repeats every server save (09:00 UK time).', custom: '' }[ty];
  $('bsChars2').innerHTML = [...new Set([...bosses, ...rems].map(b => b.char).filter(Boolean))].map(c => `<option value="${esc(c)}">`).join('');
  rems.sort((a, b) => a.due - b.due);
  const now = Date.now();
  $('rmOut').innerHTML = rems.length ? `<h2>Reminders</h2><table><thead><tr><th>What</th><th>Character</th><th>When</th><th></th></tr></thead><tbody>${rems.map(r => { const done = r.due <= now; return `<tr${done ? ' class="best"' : ''}>
    <td>${esc(r.label)}${r.repeat === 'ss' ? ' <small class="note">daily</small>' : ''}</td><td>${esc(r.char || '–')}</td><td>${done ? '<b class="pos">Now</b>' : `${until(r.due)}<br><small class="note">${ukT(r.due)}</small>`}</td>
    <td class="n" style="white-space:nowrap">${r.ms ? `<button class="btn sm" data-g="${r.id}">Restart</button> ` : ''}<button class="btn sm" data-x="${r.id}" aria-label="Remove ${esc(r.label)}">✕</button></td></tr>`; }).join('')}</tbody></table>` : '<h2>No reminders</h2><p class="note">Add one on the left.</p>';
  $('rmOut').querySelectorAll('[data-g]').forEach(e => e.onclick = () => { const r = rems.find(x => x.id === e.dataset.g); r.due = Date.now() + r.ms; r.notified = false; saveRems(); });
  $('rmOut').querySelectorAll('[data-x]').forEach(e => e.onclick = () => { rems = rems.filter(x => x.id !== e.dataset.x); saveRems(); });
}, () => {
  $('rmY').addEventListener('change', () => { const def = RTYPES.find(r => r[0] === $('rmY').value); $('rmT').value = def[3]; });
  $('rmAdd').onclick = () => {
    const ty = $('rmY').value, def = RTYPES.find(r => r[0] === ty), m = hm($('rmT').value);
    let due, ms = 0, repeat = 0;
    if (ty === 'daily') { due = nextSS(); repeat = 'ss'; }
    else {
      if (!(m >= 0)) return toast('Use h:mm, like 19:30');
      if (ty === 'stamina' && m >= 2520) return toast('Stamina is already full');
      ms = (ty === 'stamina' ? stamFullMin(m) : m) * 6e4; due = Date.now() + ms; if (ty === 'stamina') ms = 0;
    }
    rems.push({ id: uid(), ty, label: $('rmL').value.trim() || def[1], char: $('rmC').value.trim(), due, ms, repeat, notified: false });
    $('rmL').value = ''; saveRems(); toast('Reminder set for ' + ukT(due));
  };
});
