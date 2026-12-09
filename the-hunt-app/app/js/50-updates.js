/* ---------- updates: the desktop app updates itself from the GitHub releases (main.js does the work);
   the Android app can't install itself, so it shows a banner with the download link ---------- */
const UPD_APK = 'https://github.com/renancamilo1212/the-hunt-app/releases/latest/download/TheHuntApp.apk';
let updS = null, updHide = '';
const updMobile = () => { const C = window.Capacitor; return !!(C && C.isNativePlatform && C.isNativePlatform()); };
function updBar() {
  const s = updS, on = s && (s.state === 'downloading' || s.state === 'ready' || s.state === 'apk') && updHide !== s.state + s.v;
  let b = document.getElementById('updBar');
  if (!on) { if (b) b.remove(); return; }
  if (!b) { b = document.createElement('div'); b.id = 'updBar'; b.className = 'updbar'; b.setAttribute('role', 'status'); document.body.appendChild(b); }
  b.innerHTML = s.state === 'downloading' ? `<span>Downloading The Hunt App <b class="gold">${esc(s.v)}</b>… ${s.pct || 0}%</span>`
    : s.state === 'ready' ? `<span>The Hunt App <b class="gold">${esc(s.v)}</b> is ready. It installs when you quit.</span><button class="btn sm" id="updGo">Restart now</button><button class="btn sm" id="updNo">Later</button>`
    : `<span>The Hunt App <b class="gold">${esc(s.v)}</b> is out.</span><a class="btn sm" id="updGo" href="${UPD_APK}" target="_blank" rel="noopener">Download</a><button class="btn sm" id="updNo">Later</button>`;
  const go = $('updGo'), no = $('updNo');
  if (go && s.state === 'ready') go.onclick = () => { go.disabled = true; window.desk.updInstall(); };
  if (no) no.onclick = () => { updHide = s.state + s.v; if (s.state === 'apk') store.set('updSkip', s.v); updBar(); };
}
function updLine() { // Settings → Diagnostics
  const e = $('stUpd'); if (!e) return;
  const s = updS, t = s && s.at ? ' (' + ukT(s.at, { hour: '2-digit', minute: '2-digit' }) + ')' : '';
  e.textContent = !s ? 'Updates: not checked yet' : s.auto === false ? 'Updates: this is a dev build, it does not update itself'
    : s.state === 'checking' ? 'Checking GitHub for updates…' : s.state === 'downloading' ? `Downloading ${s.v}… ${s.pct || 0}%`
    : s.state === 'ready' ? `Version ${s.v} downloaded: installs when you quit` : s.state === 'installing' ? 'Installing…'
    : s.state === 'apk' ? `Version ${s.v} is out` : s.state === 'error' ? 'Update check failed: ' + s.msg + t : 'Up to date' + t;
  const c = $('stUpdC'); if (c) { c.disabled = s && ['checking', 'downloading', 'installing'].includes(s.state); c.onclick = () => updNow(); }
  const p = $('stUpdP'); if (p) p.onclick = () => window.desk && window.desk.updPage ? window.desk.updPage() : window.open('https://github.com/renancamilo1212/the-hunt-app/releases/latest', '_blank');
}
const updShow = s => { updS = s; updBar(); updLine(); };
async function updApk() { // Android: compare with the latest release
  const cur = (document.body.dataset.ver || '').trim(); if (!cur) return;
  updShow({ ...(updS || {}), state: 'checking', cur });
  try {
    const r = await fetch('https://api.github.com/repos/renancamilo1212/the-hunt-app/releases/latest', { headers: { Accept: 'application/vnd.github+json' } });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const v = String((await r.json()).tag_name || '').replace(/^v/, ''), a = v.split('.').map(Number), b = cur.split('.').map(Number);
    let newer = false; for (let i = 0; i < 3; i++) if ((a[i] || 0) !== (b[i] || 0)) { newer = (a[i] || 0) > (b[i] || 0); break; }
    updShow(newer ? { state: store.get('updSkip', '') === v ? 'latest' : 'apk', v, cur, at: Date.now() } : { state: 'latest', cur, at: Date.now() });
    if (newer && store.get('updSkip', '') === v) updS.msg = '';
  } catch (e) { updShow({ state: 'error', msg: errMsg(e), cur, at: Date.now() }); }
}
function updNow() {
  const d = window.desk;
  if (d && d.updCheck) return d.updCheck().then(updShow);
  if (updMobile()) { store.set('updSkip', ''); updHide = ''; return updApk(); }
}
(function updInit() {
  const d = window.desk;
  if (d && d.updGet) { d.onUpd(updShow); d.updGet().then(updShow); return; }
  if (!updMobile()) return;
  setTimeout(updApk, 15e3); setInterval(updApk, 6 * 36e5);
})();
