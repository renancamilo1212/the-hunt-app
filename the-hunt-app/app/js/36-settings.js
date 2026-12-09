/* ---------- Settings ---------- */
tool('settings', 'App', 'Settings & backup', `
<p class="lead">Automations, alerts and backups. Everything here is saved on this PC only.</p>
<div class="cols"><div class="card"><h2>Automations</h2>
  <label class="ctl"><input type="checkbox" id="stAuto"> Start with Windows (in the tray)</label>
  <label class="ctl"><input type="checkbox" id="stClip" data-keep checked> Auto-import analysers you copy in Tibia</label>
  <p class="note">Party Hunt → Loot split + Hunt history. Hunting Session → Hunt history. The spawn is the last one you named; click it in Hunt history to change it.</p>
  <label class="ctl"><input type="checkbox" id="stBoss" data-keep checked> Log boss kills from Tibia's boss-kill screenshots</label>
  <label class="ctl"><input type="checkbox" id="stNote"> Desktop notifications</label>
  <div id="stShots"></div>
</div><div class="card"><h2>Backup</h2>
  <p class="note">Saves every timer, hunt, split, watchlist, alert, plan and setting to one file. Restore it on a new PC or after a reinstall.</p>
  <div class="row"><button class="btn pri" id="stExp">Save backup…</button><button class="btn" id="stImp">Restore backup…</button></div>
  <p class="note" id="stMsg" aria-live="polite"></p>
</div></div>
<div class="cols even"><div class="card"><h2>Desktop</h2>
  <label>Show / hide from anywhere (even in Tibia)</label>
  <div class="row"><b id="stHk" class="gold">…</b><span style="flex:1"></span><button class="btn sm" id="stHkSet">Change</button><button class="btn sm" id="stHkOff">Turn off</button></div>
  <div class="g2"><div><label for="stSound">Alert sound</label><select id="stSound">${opts([['win', 'Windows sound'], ['chime', 'Soft chime'], ['off', 'Silent']], 'win')}</select></div>
  <div style="align-self:end"><button class="btn sm" id="stTest">Send a test alert</button></div></div>
  <div class="row" style="margin-top:12px"><button class="btn sm" id="stMini">Compact overlay</button><button class="btn sm" id="stWiz">Run setup again</button></div>
  <h4>Image cache</h4><div class="row"><span class="note" id="stSpr">…</span><span style="flex:1"></span><button class="btn sm" id="stSprClr">Clear</button></div>
  <p class="note">Sprites and art are kept on disk so they show instantly and offline.</p>
</div><div class="card"><h2>Diagnostics</h2>
  <p class="note" id="stVer"></p>
  <div class="row"><span class="note" id="stUpd">Updates: not checked yet</span><span style="flex:1"></span><button class="btn sm" id="stUpdC">Check for updates</button><button class="btn sm" id="stUpdP">Releases</button></div>
  <div id="stHealth"></div>
  <h4>Error log</h4><div class="row"><span class="note" id="stLogN">…</span><span style="flex:1"></span><button class="btn sm" id="stLogO">Open log file</button><button class="btn sm" id="stLogC">Clear</button></div>
  <pre class="log" id="stLog" hidden></pre>
</div></div>`, () => {
  $('stNote').checked = !kept.alertsOff;
}, () => {
  deskSettings();
  const d = window.desk;
  if (d && d.autoStart) { d.autoStart().then(on => { $('stAuto').checked = !!on; }).catch(() => {}); $('stAuto').onchange = async () => { const on = await d.autoStart($('stAuto').checked); $('stAuto').checked = !!on; toast(on ? 'Starts with Windows' : 'Won\'t start with Windows'); }; }
  else $('stAuto').disabled = true;
  $('stNote').onchange = () => { kept.alertsOff = !$('stNote').checked; store.set('inputs', kept); if (!kept.alertsOff && window.Notification && Notification.permission === 'default') Notification.requestPermission(); };
  if (d && d.shotInfo) d.shotInfo().then(i => { $('stShots').innerHTML = `<h4>Screenshots</h4><p class="note">${i.ok ? `Watching <code style="word-break:break-all">${esc(i.dir)}</code>.` : 'Tibia\'s screenshots folder wasn\'t found.'} For boss kills and level history, turn these on in Tibia: Options → Screenshots → automatic screenshots for <b>Boss Kill</b>, <b>Level Up</b>, <b>Skill Up</b> and <b>Death</b>.</p>`; }).catch(() => {});
  $('stExp').onclick = async () => {
    const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('hdm.') && !['hdm.looks', 'hdm.bossTD', 'hdm.worlds'].includes(k)) o[k] = localStorage.getItem(k); }
    const json = JSON.stringify({ app: 'hunt-dos-mininu', v: 1, t: Date.now(), data: o });
    if (!d || !d.exportData) { copy(json); return; }
    try { const p = await d.exportData(json); if (p) { $('stMsg').textContent = 'Saved to ' + p; toast('Backup saved'); } } catch (e) { $('stMsg').innerHTML = errMsg(e); }
  };
  $('stImp').onclick = async () => {
    if (!d || !d.importData) return;
    let j; try { const s = await d.importData(); if (!s) return; j = JSON.parse(s); } catch (e) { $('stMsg').textContent = 'That file isn\'t a backup.'; return; }
    if (!j || j.app !== 'hunt-dos-mininu' || !j.data || typeof j.data !== 'object') { $('stMsg').textContent = 'That file isn\'t a backup from The Hunt App.'; return; }
    if (!confirm(`Replace everything in the app with the backup from ${new Date(j.t).toLocaleString('en-GB')}?`)) return;
    Object.keys(localStorage).filter(k => k.startsWith('hdm.')).forEach(k => localStorage.removeItem(k));
    Object.entries(j.data).forEach(([k, v]) => { if (k.startsWith('hdm.') && typeof v === 'string') localStorage.setItem(k, v); });
    location.reload();
  };
});
