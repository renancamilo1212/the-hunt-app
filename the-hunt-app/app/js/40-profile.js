/* ---------- "Me": your main character, the default for every tool ---------- */
let me = store.get('me', null); // { name, level, voc, world }
const vocKey = v => /knight/i.test(v) ? 'knight' : /paladin/i.test(v) ? 'paladin' : /sorc/i.test(v) ? 'sorcerer' : /druid/i.test(v) ? 'druid' : /monk/i.test(v) ? 'monk' : '';
const VOC_AB = { knight: 'EK', paladin: 'RP', sorcerer: 'MS', druid: 'ED', monk: 'EM' };
// inputs that follow your character (id → field)
const ME_IN = { sgL: 'level', sgV: 'voc', dmAL: 'level', dmAV: 'voc', bhL: 'level', bhV: 'voc', hsL: 'level', hsV: 'voc', qsL: 'level', qsV: 'voc', cpLvl: 'level', huC: 'name', bsC: 'name', rmC: 'name' };
function meApply() {
  if (!me) return;
  Object.entries(ME_IN).forEach(([id, f]) => {
    const v = me[f]; if (v == null || v === '') return;
    kept[id] = String(v); const e = $(id); if (e && document.activeElement !== e) e.value = String(v);
  });
  store.set('inputs', kept);
  if (me.world && me.world !== mkW) { mkW = me.world; store.set('mkWorld', mkW); }
  ['damage', 'boosthunt', 'hsug', 'quests', 'charms', 'market', 'home', 'hunts', 'mygear', 'prep'].forEach(rerun);
  meBar(); if (window.trayPush) trayPush();
}
function meSet(o) { me = { ...(me || {}), ...o }; store.set('me', me); meApply(); }
function meFrom(c) { return { name: c.name, level: c.level || 0, voc: vocKey(c.voc) || (me && me.voc) || 'knight', world: c.world || (me && me.world) || '' }; }
/* every character the app has seen: TibiaData lookups, screenshots, hunts, boss timers */
function knownChars() {
  const m = new Map(), add = (n, x) => { if (!n) return; const k = n.toLowerCase(); if (!m.has(k)) m.set(k, { name: n, ...(x || {}) }); else if (x) Object.assign(m.get(k), x); };
  if (me) add(me.name, me);
  Object.values(chars).forEach(c => add(c.name, { level: c.level, voc: vocKey(c.voc), world: c.world }));
  store.get('lvExtra', []).forEach(n => add(n));
  (lvShots || []).forEach(s => add(s.char));
  hunts.forEach(h => add(h.char)); bosses.forEach(b => add(b.char));
  return [...m.values()];
}
/* header: who you are, click to switch */
function meBar() {
  const e = $('meBar'); if (!e) return;
  e.innerHTML = me && me.name
    ? `<button class="mebtn" id="meBtn" aria-haspopup="true" title="Your character: used as the default everywhere. Click to switch."><b>${esc(me.name)}</b><small>${me.level ? 'Level ' + me.level : ''} ${VOC_AB[me.voc] || ''}${me.world ? ' · ' + esc(me.world) : ''}</small></button>`
    : `<button class="mebtn" id="meBtn"><b>Set your character</b><small>used everywhere</small></button>`;
  $('meBtn').onclick = ev => { ev.stopPropagation(); mePop(); };
}
function mePop() {
  let p = $('mePop'); if (p) { p.remove(); return; }
  p = document.createElement('div'); p.id = 'mePop'; p.className = 'pop'; document.body.appendChild(p);
  const r = $('meBtn').getBoundingClientRect(); p.style.top = r.bottom + 6 + 'px'; p.style.right = Math.max(8, innerWidth - r.right) + 'px';
  const draw = msg => {
    const list = knownChars().filter(c => !me || c.name.toLowerCase() !== me.name.toLowerCase()).slice(0, 10);
    p.innerHTML = `<h4>Your character</h4>
      ${list.length ? `<div class="pl2">${list.map(c => `<button class="btn sm" data-me="${esc(c.name)}">${esc(c.name)}${c.level ? ` <small>${c.level}</small>` : ''}</button>`).join('')}</div>` : ''}
      <div class="row" style="margin-top:8px"><input id="meN" placeholder="Character name" value="${esc(me ? me.name : '')}" style="flex:1"><button class="btn sm pri" id="meGo">Look up</button></div>
      <div class="g2"><div><label for="meL">Level</label><input id="meL" type="number" min="1" value="${me && me.level || ''}"></div>
      <div><label for="meV">Vocation</label><select id="meV">${opts(VOCS, me && me.voc || 'knight')}</select></div>
      <div><label for="meW">World</label><input id="meW" value="${esc(me && me.world || '')}"></div><div style="align-self:end"><button class="btn sm" id="meSave">Save</button></div></div>
      <p class="note" id="meMsg">${msg || 'Level, vocation and world fill the Damage, Boosted hunt, Charm, Market and Hunt tools.'}</p>`;
    p.querySelectorAll('[data-me]').forEach(b => b.onclick = () => { const c = knownChars().find(x => x.name === b.dataset.me); meSet(meFrom(c)); toast(`Now playing ${c.name}`); p.remove(); charInfo(c.name).then(x => { if (x) meSet(meFrom(x)); }).catch(() => {}); });
    const look = async () => {
      const n = $('meN').value.trim(); if (!n) return $('meN').focus();
      $('meMsg').textContent = 'Looking up ' + n + ' on TibiaData…';
      try { const c = await charInfo(n, true); if (!c) throw new Error('not found'); meSet(meFrom(c)); toast(`Now playing ${c.name}`); draw(esc(`${c.name}: level ${c.level} ${c.voc}, ${c.world}.`)); }
      catch (e) { meSet({ name: n }); draw(`TibiaData didn't answer for ${esc(n)} (${errMsg(e)}). Fill level, vocation and world yourself.`); }
    };
    $('meGo').onclick = look; $('meN').onkeydown = ev => { if (ev.key === 'Enter') look(); };
    $('meSave').onclick = () => { meSet({ name: $('meN').value.trim() || (me && me.name) || '', level: +$('meL').value || 0, voc: $('meV').value, world: $('meW').value.trim() }); toast('Saved'); p.remove(); };
  };
  draw();
  const off = ev => { if (!p.contains(ev.target)) { p.remove(); document.removeEventListener('mousedown', off); } };
  setTimeout(() => document.addEventListener('mousedown', off));
  p.addEventListener('keydown', ev => { if (ev.key === 'Escape') { p.remove(); $('meBtn').focus(); } });
}
/* keep the level fresh: TibiaData every 6 h, Tibia's own level-up screenshots straight away */
function meRefresh() { if (me && me.name) charInfo(me.name).then(c => { if (c && (c.level !== me.level || c.world !== me.world)) meSet(meFrom(c)); }).catch(() => {}); }
if (window.desk && window.desk.onShotEvent) window.desk.onShotEvent((k, r) => {
  if (k === 'event' && r && r.type === 'LevelUp' && me && r.char && r.char.toLowerCase() === me.name.toLowerCase()) { meSet({ level: (me.level || 0) + 1 }); toast(`${me.name} is level ${me.level} now`); }
});

/* ---------- first run: who you play + the Tibia options that feed the automations ---------- */
function setupWizard() {
  if ($('wiz')) return;
  const m = document.createElement('div'); m.id = 'wiz'; m.className = 'modal'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); m.setAttribute('aria-label', 'Set up The Hunt App');
  document.body.appendChild(m);
  let step = 0, found = [], names = me ? [me.name] : [];
  const close = () => { store.set('setup', 1); m.remove(); };
  const draw = () => {
    const dots = [0, 1, 2].map(i => `<i class="${i === step ? 'on' : ''}"></i>`).join('');
    if (step === 0) m.innerHTML = `<div class="mbox"><div class="dots">${dots}</div><h2>Who do you play?</h2>
      <p class="note">One name per line. Your main goes first: it becomes the default level, vocation and world everywhere. You can switch any time from the top bar.</p>
      <textarea id="wzN" style="min-height:110px" placeholder="Your main&#10;Your maker">${esc(names.join('\n'))}</textarea>
      <div id="wzR"></div>
      <div class="row mfoot"><button class="btn" id="wzSkip">Skip for now</button><span style="flex:1"></span><button class="btn pri" id="wzNext">Look them up</button></div></div>`;
    if (step === 1) m.innerHTML = `<div class="mbox"><div class="dots">${dots}</div><h2>Turn these on in Tibia</h2>
      <p class="note">The app reads Tibia's own screenshots and clipboard only. It never touches the game client. In Tibia: <b>Options → Screenshots</b>, tick:</p>
      <ul class="chk"><li><b>Boss Kill</b>: boss timers log themselves</li><li><b>Level Up</b> and <b>Skill Up</b>: level history and your level here stay current</li><li><b>Death</b>: shows up in your level history</li><li>A <b>screenshot hotkey</b>: press it with the Market open to read prices</li></ul>
      <p class="note">And in any analyser, <b>Copy to Clipboard</b> sends the hunt to Loot split and Hunt history by itself.</p><p class="note" id="wzS"></p>
      <div class="row mfoot"><button class="btn" id="wzBack">Back</button><span style="flex:1"></span><button class="btn pri" id="wzNext">Next</button></div></div>`;
    if (step === 2) m.innerHTML = `<div class="mbox"><div class="dots">${dots}</div><h2>Last bits</h2>
      <label class="ctl"><input type="checkbox" id="wzAuto"> Start with Windows (quietly, in the tray)</label>
      <label class="ctl"><input type="checkbox" id="wzNote"${kept.alertsOff ? '' : ' checked'}> Desktop alerts (boss ready, reminders, price alerts)</label>
      <p class="note">Shortcuts: <kbd>Shift</kbd>+<kbd>Numpad Enter</kbd> shows or hides the app from anywhere, even inside Tibia. <kbd>Ctrl</kbd>+<kbd>K</kbd> searches every tool, boss, item and character. The tray icon has a compact overlay with your timers.</p>
      <div class="row mfoot"><button class="btn" id="wzBack">Back</button><span style="flex:1"></span><button class="btn pri" id="wzNext">Done</button></div></div>`;
    const nx = $('wzNext'), bk = $('wzBack'), sk = $('wzSkip');
    if (sk) sk.onclick = close; if (bk) bk.onclick = () => { step--; draw(); };
    if (step === 0) {
      const res = () => { $('wzR').innerHTML = found.length ? `<table><tbody>${found.map((c, i) => `<tr><td>${i ? '' : '<b class="gold">Main</b>'}</td><td>${esc(c.name)}</td><td>${c.level ? 'Level ' + c.level + ' ' + esc(c.voc || '') : '<span class="note">not found: set it from the top bar later</span>'}</td><td>${esc(c.world || '')}</td></tr>`).join('')}</tbody></table>` : ''; };
      res();
      nx.onclick = async () => {
        names = $('wzN').value.split('\n').map(s => s.trim().replace(/\s+/g, ' ')).filter(Boolean);
        if (!names.length) { step = 1; draw(); return; }
        if (found.length && found.map(c => c.name.toLowerCase()).join() === names.map(n => n.toLowerCase()).join()) { step = 1; draw(); return; }
        nx.disabled = true; nx.textContent = 'Looking up…';
        found = await Promise.all(names.map(n => charInfo(n).then(c => c || { name: n }).catch(() => ({ name: n }))));
        meSet(found[0].level ? meFrom(found[0]) : { name: found[0].name });
        const x = store.get('lvExtra', []); found.forEach(c => { if (!x.some(v => v.toLowerCase() === c.name.toLowerCase())) x.push(c.name); }); store.set('lvExtra', x);
        res(); nx.disabled = false; nx.textContent = 'Next';
      };
    }
    if (step === 1) { if (window.desk && window.desk.shotInfo) window.desk.shotInfo().then(i => { $('wzS') && ($('wzS').innerHTML = i.ok ? `✓ Found Tibia's screenshots folder. Watching it.` : `Tibia's screenshots folder isn't there yet: it appears after your first screenshot.`); }).catch(() => {}); nx.onclick = () => { step = 2; draw(); }; }
    if (step === 2) {
      if (window.desk && window.desk.autoStart) window.desk.autoStart().then(on => { $('wzAuto').checked = !!on; }).catch(() => {});
      nx.onclick = async () => {
        if (window.desk && window.desk.autoStart) try { await window.desk.autoStart($('wzAuto').checked); } catch (e) {}
        kept.alertsOff = !$('wzNote').checked; store.set('inputs', kept);
        close(); show('home'); toast('All set');
      };
    }
    const f = m.querySelector('textarea, .btn.pri'); if (f) f.focus();
  };
  m.addEventListener('keydown', ev => { if (ev.key === 'Escape') close(); });
  draw();
}
