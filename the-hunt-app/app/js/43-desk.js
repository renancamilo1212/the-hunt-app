/* ---------- desktop extras: data health light, compact overlay, tray menu, navigation from main ---------- */
const hState = () => { const now = Date.now(); return Object.values(SRC).map(n => { const h = health[n] || {}, bad = h.bad && (!h.ok || h.bad > h.ok);
  return { n, h, s: !bad ? (h.ok ? 'ok' : 'none') : h.ok && now - h.ok < 10 * 6e4 ? 'old' : now - h.bad < 30 * 6e4 ? 'bad' : 'old' }; }); };
/* data health: one light in the top bar, details on click */
function healthDot() {
  const e = $('health'); if (!e) return;
  const now = Date.now(), st = hState();
  const lvl = st.some(x => x.s === 'bad') ? 'bad' : st.some(x => x.s === 'old') ? 'old' : st.some(x => x.s === 'ok') ? 'ok' : 'none';
  e.className = 'hdot ' + lvl;
  e.title = st.map(x => `${x.n}: ${x.s === 'ok' ? 'OK ' + agoS(x.h.ok) : x.s === 'bad' || x.s === 'old' ? 'failed ' + agoS(x.h.bad) + ' (' + x.h.err + ')' : 'not used yet'}`).join('\n');
  e.setAttribute('aria-label', 'Online data: ' + (lvl === 'bad' ? 'a source is failing' : lvl === 'ok' ? 'all good' : 'not checked yet'));
  const p = $('hPop'); if (p) p.innerHTML = healthHtml(st);
}
const healthHtml = st => `<h4>Online data</h4><table><tbody>${st.map(x => `<tr><td><span class="hdot ${x.s}"></span> ${x.n}</td><td class="note">${x.s === 'ok' ? 'OK ' + agoS(x.h.ok) : x.s === 'none' ? 'not used yet' : 'Failed ' + agoS(x.h.bad) + '<br>' + esc(x.h.err)}</td></tr>`).join('')}</tbody></table>
  <p class="note">TibiaData: boosted, worlds, friends, characters. TibiaMarket: prices. TibiaWiki: sprites and hunting places. If one is down, the app keeps the last data it got.</p><div class="row"><button class="btn sm" id="hChk">Check now</button></div>`;
function healthPop() {
  let p = $('hPop'); if (p) { p.remove(); return; }
  p = document.createElement('div'); p.id = 'hPop'; p.className = 'pop'; document.body.appendChild(p);
  const r = $('health').getBoundingClientRect(); p.style.top = r.bottom + 6 + 'px'; p.style.right = Math.max(8, innerWidth - r.right - 8) + 'px';
  healthDot();
  p.addEventListener('click', ev => { if (ev.target.id !== 'hChk') return; ev.target.disabled = true; ev.target.textContent = 'Checking…';
    healthCheck().then(healthDot); });
  const off = ev => { if (!p.contains(ev.target) && ev.target.id !== 'health') { p.remove(); document.removeEventListener('mousedown', off); } };
  setTimeout(() => document.addEventListener('mousedown', off));
}

function healthCheck() { // one light request per source; TibiaMarket only if it hasn't been asked in the last 12.5 s (its rate limit)
  const q = [getJ(TD + 'worlds'), getJ('https://tibia.fandom.com/api.php?action=query&meta=siteinfo&format=json')];
  if (Date.now() - mkLast > 12500) { mkLast = Date.now(); q.push(getJ(`${MK}market_values?server=${encodeURIComponent(mkW)}&item_ids=3031`)); }
  return Promise.allSettled(q);
}
/* compact overlay: a small always-on-top window with timers and the last split */
let mini = false;
async function setMini(on) {
  if (window.desk && window.desk.compact) on = await window.desk.compact(on);
  mini = !!on; document.body.classList.toggle('compact', mini); if (mini) miniDraw();
}
function miniDraw() {
  const e = $('mini'); if (!e || !mini) return;
  const now = Date.now(), c = boosted && boosted.c;
  const bs = bosses.slice().sort((x, y) => bReady(x) - bReady(y)).slice(0, 5), rs = rems.filter(r => !r.notified).sort((x, y) => x.due - y.due).slice(0, 3);
  e.innerHTML = `<div class="mtop"><b>${me ? esc(me.name) : 'The Hunt App'}</b>${me && me.level ? `<small>${me.level}</small>` : ''}<span style="flex:1"></span>
      <button class="btn sm" id="miPal" title="Search (Ctrl+K)">Find</button><button class="btn sm" id="miOut" title="Back to the full window">⤢</button></div>
    ${c ? `<div class="mrow">${wikiSpr(c.name, c.image_url, 32)}<span>Boosted: <b>${esc(c.name)}</b></span></div>` : ''}
    ${lastSplit && lastSplit.r.tx.length ? `<h4>Loot split · ${gp(lastSplit.r.share)} each</h4>${lastSplit.r.tx.map((t, i) => `<div class="mrow tx2"><span>${esc(t.from)} → ${esc(t.to)}</span><b>${gp(t.amt)}</b><button class="btn sm" data-cp="${i}" title="Copy the bank command">Copy</button></div>`).join('')}` : '<p class="note">Copy an analyser in Tibia: the split shows up here.</p>'}
    ${(pp => pp ? `<h4>Prep · ${esc(pp.name)}</h4><div class="mrow"><span>Takes: ${pp.take.map(([e, v]) => `${elIco(e)}<b style="color:${ELC[e]}">${ELN[e].toLowerCase()} ${v}%</b>`).join(' ')}</span></div>
      ${pp.prot.length ? `<div class="mrow"><span>Wear: <b>${pp.prot.map(esc).join(', ')}</b></span></div>` : ''}${pp.best ? `<div class="mrow"><span>Hit: ${elIco(pp.best)}<b style="color:${ELC[pp.best]}">${ELN[pp.best]} ${pp.bestV}%</b>${pp.charm ? ` · ${esc(pp.charm)}` : ''} · ${esc(pp.dchar)}</span></div>` : ''}` : '')(store.get('prepPin', null))}
    <h4>Boss timers</h4>${bs.length ? bs.map(x => { const r = bReady(x) <= now; return `<div class="mrow">${bossSpr(x.boss, 24)}<span>${esc(x.boss)}${x.char ? ` <small class="note">${esc(x.char)}</small>` : ''}</span><b class="${r ? 'pos' : ''}">${r ? 'Ready' : until(bReady(x))}</b></div>`; }).join('') : '<p class="note">No kills logged.</p>'}
    ${rs.length ? `<h4>Reminders</h4>${rs.map(r => `<div class="mrow"><span>${esc(r.label)}</span><b>${until(r.due)}</b></div>`).join('')}` : ''}`;
  bossFix(e);
  $('miOut').onclick = () => setMini(false); $('miPal').onclick = async () => { await setMini(false); palette(); };
  e.querySelectorAll('[data-cp]').forEach(b => b.onclick = () => { const t = lastSplit.r.tx[+b.dataset.cp]; copy(`transfer ${t.amt} to ${t.to}`); });
}
setInterval(() => { if (mini) miniDraw(); }, 15e3);

/* tray: boosted + next boss timers in the right-click menu, boosted in the tooltip */
function trayPush() {
  if (!window.desk || !window.desk.trayInfo) return;
  const c = boosted && boosted.c, b = boosted && boosted.b, now = Date.now();
  window.desk.trayInfo({
    tip: c ? `The Hunt App · Boosted: ${c.name}${b ? ' / ' + b.name : ''}` : 'The Hunt App',
    boost: [c && { label: 'Boosted creature: ' + c.name, tool: 'boosthunt' }, b && { label: 'Boosted boss: ' + b.name, tool: 'boss' }].filter(Boolean),
    soon: bosses.slice().sort((x, y) => bReady(x) - bReady(y)).slice(0, 5).map(x => `${x.boss}${x.char ? ' (' + x.char + ')' : ''}: ${bReady(x) <= now ? 'ready' : 'in ' + until(bReady(x))}`),
  });
}
setInterval(trayPush, 60e3);

/* main process → app: open a tool (tray, notification click), palette, compact toggled from the tray */
if (window.desk && window.desk.onNav) window.desk.onNav((k, v) => {
  if (k === 'nav') { if (mini && v !== 'home') setMini(false); show(v); }
  if (k === 'cmd' && v === 'palette') palette();
});
if (window.desk && window.desk.onCompact) window.desk.onCompact(on => { mini = !!on; document.body.classList.toggle('compact', mini); if (mini) miniDraw(); });

/* Settings → Desktop and Diagnostics */
const KEYN = k => String(k || '').replace('CommandOrControl', 'Ctrl').replace('NumpadEnter', 'Numpad Enter').replace(/\+/g, ' + ');
function deskSettings() {
  const d = window.desk;
  $('stSound').value = kept.stSound || 'win';
  $('stSound').onchange = () => { kept.stSound = $('stSound').value; store.set('inputs', kept); if (kept.stSound === 'chime') chime(); };
  $('stTest').onclick = () => { const was = kept.alertsOff; kept.alertsOff = false; notify('Test alert', 'This is how alerts look.', { icon: boosted && boosted.c ? wikiImg(bWiki[boosted.c.name]) : '', tool: 'settings' }); kept.alertsOff = was; };
  $('stMini').onclick = () => setMini(true);
  $('stWiz').onclick = setupWizard;
  if (d && d.hotkeyGet) {
    const hk = () => d.hotkeyGet().then(h => { $('stHk').textContent = h.key ? KEYN(h.key) + (h.ok ? '' : ' (taken by another app)') : 'Off'; });
    hk();
    $('stHkSet').onclick = () => {
      $('stHk').textContent = 'Press the new shortcut…'; $('stHkSet').disabled = true;
      const on = async ev => {
        ev.preventDefault(); if (['Control', 'Shift', 'Alt', 'Meta'].includes(ev.key)) return;
        document.removeEventListener('keydown', on, true); $('stHkSet').disabled = false;
        if (ev.key === 'Escape') return hk();
        const mods = [ev.ctrlKey && 'CommandOrControl', ev.altKey && 'Alt', ev.shiftKey && 'Shift'].filter(Boolean);
        if (!mods.length) { toast('Use Ctrl, Alt or Shift with it'); return hk(); }
        const k = [...mods, ev.code === 'NumpadEnter' ? 'NumpadEnter' : ev.key.length === 1 ? ev.key.toUpperCase() : ev.key].join('+');
        const ok = await d.hotkeySet(k); toast(ok ? 'Shortcut: ' + KEYN(k) : 'That one is taken, try another'); hk();
      };
      document.addEventListener('keydown', on, true);
    };
    $('stHkOff').onclick = async () => { await d.hotkeySet(''); toast('Shortcut off'); hk(); };
  } else ['stHkSet', 'stHkOff'].forEach(id => $(id).disabled = true);
  const spr = () => d && d.spritesSize && d.spritesSize().then(s => { $('stSpr').textContent = `${s.n} images, ${(s.bytes / 1048576).toFixed(1)} MB`; });
  spr(); $('stSprClr').onclick = async () => { if (d && d.spritesClear) { await d.spritesClear(); spr(); toast('Image cache cleared'); } };
  if (d && d.version) d.version().then(v => { $('stVer').textContent = 'Version ' + v; });
  if (typeof updLine === 'function') updLine();
  if (typeof updLine === 'function') updLine();
  const logs = () => d && d.logRead && d.logRead().then(t => { const l = t.trim().split('\n').filter(Boolean); $('stLogN').textContent = l.length ? `${l.length} line${l.length > 1 ? 's' : ''}` : 'No errors logged'; $('stLog').textContent = l.slice(-40).join('\n'); $('stLog').hidden = !l.length; });
  logs();
  $('stLogO').onclick = () => d && d.logOpen && d.logOpen();
  $('stLogC').onclick = async () => { if (d && d.logClear) { await d.logClear(); logs(); toast('Log cleared'); } };
  $('stHealth').innerHTML = healthHtml(hState()).replace('<h4>Online data</h4>', '');
  const c = $('stHealth').querySelector('#hChk'); if (c) c.id = 'stChk', c.onclick = () => { c.disabled = true; healthCheck().then(() => { healthDot(); deskSettings(); }); };
}
