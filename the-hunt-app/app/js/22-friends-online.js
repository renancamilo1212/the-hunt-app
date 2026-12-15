/* ---------- Friends online ---------- */
let fr = store.get('friends', []), frLast = 0, frAll = 0, frBusy = false, frMsg = '';
async function frChar(name) {
  const j = await getJ(TD + 'character/' + tdName(name)).catch(e => { if (td404(e)) return {}; throw e; }), c = j.character && j.character.character;
  if (!c || !c.name) throw new Error('Character not found');
  return { c, d: (j.character.deaths || [])[0] };
}
async function pollFriends() {
  if (frBusy || !fr.length) return; frBusy = true; frLast = Date.now(); rerun('friends');
  const al = k => kept[k] !== false;
  try {
    const online = {};
    for (const w of [...new Set(fr.map(f => f.world))]) { const j = await getJ(TD + 'world/' + tdName(w)); ((j.world && j.world.online_players) || []).forEach(p => online[p.name.toLowerCase()] = p); }
    const check = [];
    fr.forEach(f => {
      const p = online[f.name.toLowerCase()], was = f.online;
      f.online = !!p;
      if (p) {
        f.seen = Date.now();
        if (!was && f.known && al('frLogin')) notify(`${f.name} is online`, `Level ${p.level} ${p.vocation}, ${f.world}.`, { tool: 'friends' });
        if (f.level && p.level > f.level && al('frLevel')) notify(`${f.name} reached level ${p.level}`, `Up from ${f.level}.`, { tool: 'friends' });
        if (f.level && p.level < f.level) check.push(f);
        f.level = p.level; f.voc = p.vocation; f.name = p.name;
      }
      f.known = true;
    });
    const all = Date.now() - frAll > 15 * 6e4; if (all) frAll = Date.now();
    for (const f of all ? fr : check) {
      try { const { c, d } = await frChar(f.name); f.level = c.level; f.voc = c.vocation; f.world = c.world;
        if (d && d.time !== f.death) { if (f.death !== undefined && al('frDeath')) notify(`${f.name} died`, d.reason || '', { tool: 'friends' }); f.death = d.time; f.deathTxt = d.reason || ''; }
        else if (!d && f.death === undefined) f.death = null;
      } catch (e) {}
    }
    frMsg = 'Checked ' + ukT(Date.now(), { hour: '2-digit', minute: '2-digit' }) + '. Next check in 3 min.';
  } catch (e) { frMsg = 'Could not reach TibiaData: ' + errMsg(e); }
  frBusy = false; store.set('friends', fr); rerun('friends');
}
tool('friends', 'Live', 'Friends online', `
<p class="lead">Watch characters and get an alert when they log in, level up or die. Checks every 3 minutes while the app is open.</p>
<div class="cols"><div class="card"><h2>Watch a character</h2>
  <div class="row"><input id="frN" placeholder="Character name" style="flex:1;min-width:10em" aria-label="Character name"><select id="frW" aria-label="World (only needed if the lookup fails)" data-keep><option value="">World (auto)</option></select><button class="btn pri" id="frAdd">Add</button></div>
  <label class="ctl"><input type="checkbox" id="frLogin" checked data-keep> Alert on login</label>
  <label class="ctl"><input type="checkbox" id="frLevel" checked data-keep> Alert on level up</label>
  <label class="ctl"><input type="checkbox" id="frDeath" checked data-keep> Alert on death</label>
  <div class="row" style="margin-top:10px"><button class="btn sm" id="frNow">Check now</button></div>
  <p class="note" id="frMsg" aria-live="polite"></p>
</div><div class="card" id="frOut"></div></div>`, () => {
  $('frMsg').textContent = frBusy ? 'Checking…' : frMsg;
  const list = [...fr].sort((a, b) => (b.online - a.online) || a.name.localeCompare(b.name));
  $('frOut').innerHTML = fr.length ? `<h2>${fr.filter(f => f.online).length} of ${fr.length} online</h2><table><thead><tr><th>Character</th><th class="n">Level</th><th>Last seen</th><th>Last death</th><th></th></tr></thead><tbody>${list.map(f => `<tr>
    <td><span class="dot${f.online ? ' on' : ''}" aria-label="${f.online ? 'online' : 'offline'}"></span>${esc(f.name)}<br><small class="note">${esc(f.voc || '')} · ${esc(f.world)}</small></td><td class="n">${f.level || '–'}</td>
    <td>${f.online ? '<b class="pos">Online</b>' : f.seen ? ukT(f.seen) : '–'}</td><td>${f.death ? `${ukT(f.death, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}<br><small class="note">${esc((f.deathTxt || '').slice(0, 90))}</small>` : '–'}</td>
    <td class="n"><button class="btn sm" data-x="${esc(f.name)}" aria-label="Stop watching ${esc(f.name)}">✕</button></td></tr>`).join('')}</tbody></table>` : '<h2>Nobody watched yet</h2><p class="note">Add a character name on the left.</p>';
  $('frOut').querySelectorAll('[data-x]').forEach(e => e.onclick = () => { fr = fr.filter(f => f.name !== e.dataset.x); store.set('friends', fr); run('friends'); });
}, () => {
  const add = async () => {
    const n = $('frN').value.trim(); if (!n) return;
    if (fr.some(f => f.name.toLowerCase() === n.toLowerCase())) return toast('Already watching');
    $('frAdd').disabled = true; $('frMsg').textContent = 'Looking up ' + n + '…';
    try { const { c, d } = await frChar(n); fr.push({ name: c.name, world: c.world, level: c.level, voc: c.vocation, known: false, death: d ? d.time : null, deathTxt: d ? d.reason : '' });
      store.set('friends', fr); $('frN').value = ''; frMsg = 'Added ' + c.name + '.'; pollFriends(); }
    catch (e) {
      const w = $('frW').value;
      if (w) { fr.push({ name: n, world: w, level: 0, voc: '', known: false }); store.set('friends', fr); $('frN').value = ''; frMsg = `TibiaData's character lookup failed (${errMsg(e)}), so ${n} is watched through the ${w} online list. Death alerts start once the lookup works again.`; pollFriends(); }
      else frMsg = `Could not look up ${n} (${errMsg(e)}). TibiaData's character lookup is sometimes down: pick the world and add again.`;
    }
    $('frAdd').disabled = false; run('friends');
  };
  $('frAdd').onclick = add; $('frN').onkeydown = e => { if (e.key === 'Enter') add(); };
  $('frNow').onclick = () => { frAll = 0; pollFriends(); };
  loadWorlds().then(ws => { $('frW').innerHTML = '<option value="">World (auto)</option>' + opts(ws.map(w => [w, w]), kept.frW); }).catch(() => {});
});
