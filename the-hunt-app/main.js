const { app, BrowserWindow, ipcMain, clipboard, shell, Menu, net, Tray, nativeImage, Notification, dialog, globalShortcut, screen, session } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { execFile, spawn } = require('child_process');
const { pathToFileURL } = require('url');
const crypto = require('crypto');
// renamed from Hunt dos Mininu to The Hunt App in 1.7.0: keep using the old data folder so nothing saved is lost (dev runs pass their own --user-data-dir)
if (!process.argv.some(a => a.startsWith('--user-data-dir'))) app.setPath('userData', path.join(app.getPath('appData'), 'Hunt dos Mininu'));

/* error log: main-process crashes, renderer errors, gone processes → userData/logs/app.log (1 MB, one old copy kept) */
const logFile = () => path.join(app.getPath('userData'), 'logs', 'app.log');
function logErr(src, e) {
  try {
    const f = logFile(); fs.mkdirSync(path.dirname(f), { recursive: true });
    if (fs.existsSync(f) && fs.statSync(f).size > 1 << 20) fs.renameSync(f, f + '.1');
    fs.appendFileSync(f, `${new Date().toISOString()} [${src}] ${String(e && e.stack || e).slice(0, 4000)}\n`);
  } catch {}
}
process.on('uncaughtException', e => logErr('main', e));
process.on('unhandledRejection', e => logErr('main', e));
ipcMain.on('log:write', (_e, src, msg) => logErr(String(src).slice(0, 20), String(msg)));
ipcMain.handle('log:read', () => { try { return fs.readFileSync(logFile(), 'utf8').split('\n').slice(-300).join('\n'); } catch { return ''; } });
ipcMain.handle('log:open', () => { const f = logFile(); try { fs.mkdirSync(path.dirname(f), { recursive: true }); if (!fs.existsSync(f)) fs.writeFileSync(f, ''); } catch {} return shell.openPath(f); });
ipcMain.handle('log:clear', () => { try { fs.writeFileSync(logFile(), ''); } catch {} return true; });
app.on('render-process-gone', (_e, _w, d) => logErr('renderer', 'gone: ' + d.reason + ' (' + d.exitCode + ')'));
app.on('child-process-gone', (_e, d) => { if (d.reason !== 'clean-exit') logErr(d.type, 'gone: ' + d.reason); });

const statePath = () => path.join(app.getPath('userData'), 'window.json');
function loadState() {
  let s; try { s = JSON.parse(fs.readFileSync(statePath(), 'utf8')); } catch { s = { width: 1280, height: 860 }; }
  if (s.x != null) { // the monitor it was on may be gone: only reuse the spot if most of the window would still be on a screen
    const wa = screen.getDisplayMatching({ x: s.x, y: s.y, width: s.width, height: s.height }).workArea;
    const ix = Math.max(0, Math.min(s.x + s.width, wa.x + wa.width) - Math.max(s.x, wa.x)), iy = Math.max(0, Math.min(s.y + s.height, wa.y + wa.height) - Math.max(s.y, wa.y));
    if (ix * iy < s.width * s.height * .5) { delete s.x; delete s.y; }
  }
  return s;
}

let tray = null, quitting = false, prefs = { tray: true, told: false, hotkey: 'Shift+NumpadEnter', cb: null }, trayInfo = { tip: '', boost: [], soon: [] }, compact = null, hotkeyOk = false;
/* Numpad Enter: Windows' RegisterHotKey (what globalShortcut uses) can't tell it from the main Enter, so a tiny low-level keyboard
   hook watches for it instead. It only listens for this one key combo and swallows it; it never reads or sends anything else. */
// the hook itself lives in hotkey.ps1 (shipped unpacked, run with -File: no encoded commands)
const PS = f => ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, f).replace(/app\.asar([\\/])/, 'app.asar.unpacked$1')];
let npProc = null;
const npStop = () => { if (npProc) { try { npProc.kill(); } catch {} npProc = null; } };
function npStart(k, toggle) {
  const mods = (/Shift/.test(k) ? 1 : 0) | (/Control|Ctrl/.test(k) ? 2 : 0) | (/Alt/.test(k) ? 4 : 0);
  const p = npProc = spawn('powershell.exe', PS('hotkey.ps1'), { env: { ...process.env, HDM_MODS: String(mods) }, windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] });
  p.stdout.on('data', d => { if (/hit/.test(String(d))) toggle(); });
  p.on('exit', code => { if (npProc === p) { npProc = null; if (!quitting) setTimeout(() => { if (!npProc && prefs.hotkey === k) npStart(k, toggle); }, 3000); } }); // keep it alive
  p.on('error', e => logErr('hotkey', e));
}
function setHotkey(win, k) {
  globalShortcut.unregisterAll(); npStop(); hotkeyOk = false;
  if (!k) return true;
  const toggle = () => { if (win.isVisible() && win.isFocused() && !win.isMinimized()) win.hide(); else { if (win.isMinimized()) win.restore(); win.show(); win.focus(); } };
  if (/NumpadEnter$/.test(k)) { npStart(k, toggle); return hotkeyOk = true; }
  try { hotkeyOk = globalShortcut.register(k, toggle); } catch { hotkeyOk = false; }
  return hotkeyOk;
}
function setCompact(win, on, save) {
  if (!!on === !!compact) return !!compact;
  if (on) {
    compact = { b: win.getNormalBounds(), max: win.isMaximized(), top: win.isAlwaysOnTop() };
    if (compact.max) win.unmaximize();
    const wa = screen.getDisplayMatching(compact.b).workArea, cb = prefs.cb || { width: 340, height: 460, x: wa.x + wa.width - 350, y: wa.y + 10 };
    win.setMinimumSize(260, 200); win.setBounds(cb); win.setAlwaysOnTop(true, 'floating');
  } else {
    prefs.cb = win.getBounds(); const c = compact; compact = null;
    win.setMinimumSize(420, 500); win.setBounds(c.b); if (c.max) win.maximize(); win.setAlwaysOnTop(c.top);
  }
  win.webContents.send('app:compact', !!compact); if (save) save();
  return !!compact;
}
function createWindow() {
  const s = loadState(); prefs = { tray: s.tray !== false, told: !!s.told, hotkey: s.hotkey === undefined || (s.hotkey === 'CommandOrControl+Shift+H' && !s.hkv) ? 'Shift+NumpadEnter' : s.hotkey, hkv: 1, cb: s.cb || null }; // 1.3.2: the old default moves to Shift + Numpad Enter, once
  const win = new BrowserWindow({
    width: s.width, height: s.height, x: s.x, y: s.y, minWidth: 420, minHeight: 500,
    title: 'The Hunt App', backgroundColor: '#262626', autoHideMenuBar: true, show: !process.argv.includes('--hidden'), // started with Windows: straight to the tray
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  if (process.env.PORTABLE_EXECUTABLE_FILE && process.platform === 'win32') { // pinning the window to the taskbar pins the portable exe, not the copy it unpacks to Temp (that copy is gone or out of date next time)
    const exe = process.env.PORTABLE_EXECUTABLE_FILE; try { win.setAppDetails({ appId: 'com.huntdosmininu.app', relaunchCommand: `"${exe}"`, relaunchDisplayName: 'The Hunt App', appIconPath: exe, appIconIndex: 0 }); } catch (e) { logErr('app details', e); }
  }
  Menu.setApplicationMenu(null);
  if (s.max) win.maximize();
  win.setAlwaysOnTop(!!s.pin);
  const norm = u => { try { return decodeURI(String(u).split(/[?#]/)[0]).toLowerCase(); } catch { return ''; } };
  const home = pathToFileURL(path.join(__dirname, 'app', 'index.html')).href;
  win.loadFile(path.join(__dirname, 'app', 'index.html'));
  const save = () => { try {
    const b = compact ? compact.b : win.getNormalBounds(), cb = compact ? win.getBounds() : prefs.cb;
    fs.writeFileSync(statePath(), JSON.stringify({ ...b, max: compact ? compact.max : win.isMaximized(), pin: compact ? compact.top : win.isAlwaysOnTop(), ...prefs, cb }));
  } catch (e) { logErr('main', e); } };
  let st = 0; const later = () => { clearTimeout(st); st = setTimeout(save, 800); }; // saved while moving too, so a crash doesn't lose it
  win.on('moved', later); win.on('resized', later); win.on('maximize', later); win.on('unmaximize', later);
  setHotkey(win, prefs.hotkey);
  cacheImages();
  win.on('close', e => {
    save();
    if (quitting || !prefs.tray) return;
    e.preventDefault(); win.hide();
    if (!prefs.told) { prefs.told = true; save(); if (Notification.isSupported()) new Notification({ title: 'The Hunt App is still running', body: 'Timers and alerts keep going. Right-click the tray icon to quit.' }).show(); }
  });
  makeTray(win, save);
  watchShots(win);
  watchClip(win);
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (norm(url) !== norm(home)) { e.preventDefault(); if (/^https?:/.test(url)) shell.openExternal(url); } }); // only our own page gets the desk API
  ipcMain.handle('clip:read', () => clipboard.readText());
  ipcMain.handle('clip:write', (_e, t) => { clipboard.writeText(String(t)); return true; });
  ipcMain.handle('pin:toggle', () => { win.setAlwaysOnTop(!win.isAlwaysOnTop()); return win.isAlwaysOnTop(); });
  ipcMain.handle('pin:get', () => win.isAlwaysOnTop());
  ipcMain.handle('hotkey:get', () => ({ key: prefs.hotkey, ok: hotkeyOk }));
  ipcMain.handle('hotkey:set', (_e, k) => { k = String(k || ''); const ok = setHotkey(win, k); if (ok || !k) { prefs.hotkey = k; save(); } else setHotkey(win, prefs.hotkey); return ok; });
  ipcMain.handle('win:compact', (_e, on) => setCompact(win, on, save));
  ipcMain.on('tray:info', (_e, i) => { if (i && typeof i === 'object') { trayInfo = { tip: String(i.tip || '').slice(0, 120), boost: (i.boost || []).slice(0, 3), soon: (i.soon || []).slice(0, 6) }; if (tray) tray.setToolTip(trayInfo.tip || 'The Hunt App'); } });
  ipcMain.handle('notify', (_e, o) => {
    if (!Notification.isSupported() || !o) return false;
    let icon; try { if (o.icon && /^data:image\/png;base64,/.test(o.icon)) icon = nativeImage.createFromDataURL(o.icon); } catch {}
    const n = new Notification({ title: String(o.title || '').slice(0, 120), body: String(o.body || '').slice(0, 300), icon: icon || path.join(__dirname, 'build', 'icon.png'), silent: !!o.silent });
    n.on('click', () => { if (win.isMinimized()) win.restore(); win.show(); win.focus(); if (o.tool) win.webContents.send('app:nav', String(o.tool)); });
    n.show(); return true;
  });
}
app.on('will-quit', () => { if (app.isReady()) globalShortcut.unregisterAll(); npStop(); });
/* sprites and art (TibiaWiki, tibia.com) kept on disk: they show up instantly and offline. Everything else passes straight through. */
const IMG_HOSTS = ['static.wikia.nocookie.net', 'static.tibia.com'];
const sprDir = () => path.join(app.getPath('userData'), 'sprites');
const sniff = b => b[0] === 0x47 && b[1] === 0x49 ? 'image/gif' : b[0] === 0x89 && b[1] === 0x50 ? 'image/png' : b[0] === 0xff && b[1] === 0xd8 ? 'image/jpeg' : b[0] === 0x52 && b[8] === 0x57 ? 'image/webp' : 'application/octet-stream';
let cached = false;
function cacheImages() {
  if (cached) return; cached = true;
  setTimeout(() => fs.promises.readdir(sprDir()).then(n => n.forEach(x => { const f = path.join(sprDir(), x); fs.promises.stat(f).then(st => { if (Date.now() - st.mtimeMs > 90 * 864e5) return fs.promises.unlink(f); }).catch(() => {}); })).catch(() => {}), 60e3); // sprites unused for 90 days go
  const pass = req => net.fetch(req, { bypassCustomProtocolHandlers: true });
  session.defaultSession.protocol.handle('https', async req => {
    let u; try { u = new URL(req.url); } catch { return pass(req); }
    if (req.method !== 'GET' || !IMG_HOSTS.includes(u.hostname)) return pass(req);
    const f = path.join(sprDir(), crypto.createHash('sha1').update(u.href).digest('hex'));
    const hit = await fs.promises.readFile(f).catch(() => null), fresh = hit && Date.now() - fs.statSync(f).mtimeMs < 30 * 864e5;
    const send = b => new Response(b, { status: 200, headers: { 'content-type': sniff(b), 'cache-control': 'max-age=86400' } });
    if (fresh) return send(hit);
    try {
      const r = await net.fetch(u.href, { bypassCustomProtocolHandlers: true, headers: { 'User-Agent': 'HuntDosMininu/1.0 (desktop app)' } });
      if (!r.ok) { if (hit) return send(hit); return new Response(null, { status: r.status }); }
      const b = Buffer.from(await r.arrayBuffer());
      if (b.length && b.length < 2 << 20) fs.promises.mkdir(sprDir(), { recursive: true }).then(() => fs.promises.writeFile(f, b)).catch(() => {});
      return send(b);
    } catch (e) { if (hit) return send(hit); return new Response(null, { status: 502 }); }
  });
}
ipcMain.handle('sprites:size', async () => { try { const d = sprDir(), n = await fs.promises.readdir(d); let t = 0; for (const x of n) t += (await fs.promises.stat(path.join(d, x))).size; return { n: n.length, bytes: t }; } catch { return { n: 0, bytes: 0 }; } });
ipcMain.handle('sprites:clear', async () => { try { await fs.promises.rm(sprDir(), { recursive: true, force: true }); } catch {} return true; });
/* live data: only these hosts, https only, JSON only */
const ALLOW = ['api.tibiadata.com', 'api.tibiamarket.top', 'tibia.fandom.com'];
async function getJson(url) {
  const u = new URL(String(url));
  if (u.protocol !== 'https:' || !ALLOW.includes(u.hostname)) throw new Error('Host not allowed');
  const r = await net.fetch(u.href, { bypassCustomProtocolHandlers: true, headers: { 'User-Agent': 'HuntDosMininu/1.0 (desktop app)', Accept: 'application/json' } });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
}
ipcMain.handle('net:get', (_e, url) => getJson(url));
/* market item list (2.5 MB upstream), slimmed and cached for 7 days */
const itemsPath = () => path.join(app.getPath('userData'), 'market-items-v4.json');
const wikiSprite = n => { if (!n) return ''; const f = n.replace(/ /g, '_') + '.gif', h = crypto.createHash('md5').update(f).digest('hex'); return `${h[0]}/${h.slice(0, 2)}/${encodeURIComponent(f)}`; }; // TibiaWiki image path
ipcMain.handle('market:items', async (_e, force) => {
  try { const st = fs.statSync(itemsPath()); if (!force && Date.now() - st.mtimeMs < 7 * 864e5) return JSON.parse(fs.readFileSync(itemsPath(), 'utf8')); } catch {}
  const a = await getJson('https://api.tibiamarket.top/item_metadata');
  const npcs = (l, dir) => (l || []).filter(n => !n.currency_object_type_id && n.price > 0).sort((p, q) => dir * (q.price - p.price)).map(n => [n.name, n.location, n.price]).filter((n, i, l) => l.findIndex(x => x[0] === n[0] && x[2] === n[2]) === i);
  const slim = a.map(x => { const buy = npcs(x.npc_buy, 1), sell = npcs(x.npc_sell, -1), b = buy[0];
    return [x.id, x.name, x.tier > 0 ? x.tier : 0, b ? b[2] : 0, b ? b[0] + ', ' + b[1] : '', x.category || '', wikiSprite(x.wiki_name), buy.slice(0, 6), sell.slice(0, 4), x.wiki_name || '']; });
  fs.writeFileSync(itemsPath(), JSON.stringify(slim));
  return slim;
});
/* screenshot price reader: Tibia's own screenshot hotkey saves a PNG; we read the Market window off it with Windows OCR.
   Nothing touches the game client. */
const shotDir = () => path.join(process.env.LOCALAPPDATA || '', 'Tibia', 'packages', 'Tibia', 'screenshots');
/* run Windows OCR on a prepared greyscale BGRA bitmap (dark text on white), upscaled K times */
function ocrBitmap(px, w, h, K) {
  return new Promise((resolve, reject) => {
    const big = nativeImage.createFromBitmap(px, { width: w, height: h }).resize({ width: w * K, height: h * K, quality: 'best' });
    const tmp = path.join(os.tmpdir(), `hdm-shot-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}.png`);
    fs.writeFileSync(tmp, big.toPNG());
    execFile('powershell.exe', PS('ocr.ps1'),
      { env: { ...process.env, HDM_IMG: tmp, HDM_SCALE: '1' }, maxBuffer: 64 << 20, timeout: 60000, windowsHide: true }, (err, stdout) => {
        fs.unlink(tmp, () => {});
        if (err) return reject(err);
        try { const j = JSON.parse(String(stdout).replace(/[\u0000-\u001f]/g, ' ')); (j.lines || []).forEach(l => (l.words || []).forEach(wd => { wd.x /= K; wd.y /= K; wd.w /= K; wd.h /= K; })); resolve(j.lines || []); }
        catch (e) { reject(new Error('OCR output unreadable')); }
      });
  });
}
async function ocrFile(file) {
  const img = nativeImage.createFromPath(file); if (img.isEmpty()) throw new Error('Could not open the screenshot');
  const { width: w, height: h } = img.getSize(), src = img.toBitmap(), px = Buffer.from(src);
  // brightest channel (so red and green text reads too), inverted to dark-on-white, then a smooth 3x upscale for Tibia's small font
  for (let i = 0; i < px.length; i += 4) { const v = 255 - Math.max(px[i], px[i + 1], px[i + 2]); px[i] = px[i + 1] = px[i + 2] = v; px[i + 3] = 255; }
  const lines = await ocrBitmap(px, w, h, 3), out = { file: path.basename(file), w, h, lines };
  try { out.sel = await marketSel(src, w, h, lines); } catch {}
  return out;
}
/* Market window: the selected item in the Items list has a lighter row. Its grey-on-grey name is too faint for OCR,
   so that row is re-read with the contrast stretched, and its icon is cut out for matching against TibiaWiki sprites. */
async function marketSel(src, w, h, lines) {
  const ws = lines.flatMap(l => l.words || []), it = ws.find(x => /^items:?$/i.test(x.t)); if (!it) return null;
  const se = ws.find(x => /^search:?$/i.test(x.t) && x.y > it.y && Math.abs(x.x - it.x) < 80);
  const lum = (x, y) => { const i = (y * w + x) * 4; return Math.max(src[i], src[i + 1], src[i + 2]); }; // BGRA, brightest channel
  const x0 = Math.round(it.x + 70), x1 = Math.min(w - 1, Math.round(it.x + 140)), yA = Math.round(it.y + it.h + 4), yB = Math.min(h - 1, Math.round(se ? se.y - 6 : it.y + 340));
  const med = []; for (let y = yA; y < yB; y++) { const v = []; for (let x = x0; x < x1; x += 2) v.push(lum(x, y)); v.sort((a, b) => a - b); med.push(v[v.length >> 1]); }
  if (!med.length) return null;
  const cnt = {}; med.forEach(v => cnt[v] = (cnt[v] || 0) + 1); const base = +Object.entries(cnt).sort((a, b) => b[1] - a[1])[0][0];
  let best = null; for (let i = 0; i < med.length;) { if (med[i] >= base + 12) { let j = i; while (j < med.length && med[j] >= base + 12) j++; if (j - i >= 20 && j - i <= 60 && (!best || j - i > best[1] - best[0])) best = [i, j]; i = j; } else i++; }
  if (!best) return null;
  const y0 = yA + best[0], y1 = yA + best[1], bg = med[best[0] + 3], my = y0 + 3;
  let sx = -1, inRow = false; for (let x = Math.max(0, Math.round(it.x - 12)); x < it.x + 30; x++) { const v = lum(x, my); if (Math.abs(v - bg) <= 5) inRow = true; else if (inRow && bg - v > 18) { sx = x; break; } } // row background first, then the icon slot's dark frame
  if (sx < 0) return null;
  // icon: 38x38 around the 32x32 sprite, original colours, as PNG for the renderer to compare
  const cx = Math.max(0, sx - 2), cy = Math.max(0, y0 - 2), cw = Math.min(38, w - cx), ch = Math.min(38, h - cy);
  const icon = nativeImage.createFromBitmap(Buffer.from(src), { width: w, height: h }).crop({ x: cx, y: cy, width: cw, height: ch }).toDataURL();
  // name: text to the right of the icon, background → white, brightest pixels → black
  const tx = sx + 36, tw = Math.min(w - tx, Math.round(it.x + 150) - tx), th = y1 - y0;
  if (tw < 20) return { icon, text: '', box: [sx, y0, y1] };
  let mx = bg; for (let y = y0; y < y1; y++) for (let x = tx; x < tx + tw; x++) mx = Math.max(mx, lum(x, y));
  const P = Buffer.alloc(tw * th * 4);
  for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) { const v = 255 - Math.round(Math.max(0, Math.min(1, (lum(tx + x, y0 + y) - bg - 4) / Math.max(8, mx - bg - 4))) * 255), i = (y * tw + x) * 4; P[i] = P[i + 1] = P[i + 2] = v; P[i + 3] = 255; }
  const tl = await ocrBitmap(P, tw, th, 4);
  return { icon, text: tl.map(l => l.words.map(x => x.t).join(' ')).join(' ').trim(), box: [sx, y0, y1] };
}
/* item sprites from TibiaWiki as data URLs, so the renderer can compare pixels with the screenshot */
const imgCache = new Map();
ipcMain.handle('net:img', async (_e, url) => {
  const u = new URL(String(url)); if (u.protocol !== 'https:' || u.hostname !== 'static.wikia.nocookie.net') throw new Error('Host not allowed');
  if (imgCache.has(u.href)) return imgCache.get(u.href);
  const r = await net.fetch(u.href); if (!r.ok) throw new Error('HTTP ' + r.status); // via the sprite disk cache
  const b = Buffer.from(await r.arrayBuffer()); if (b.length > 512 << 10) throw new Error('Image too big');
  const d = `data:${(r.headers.get('content-type') || 'image/gif').split(';')[0]};base64,${b.toString('base64')}`; if (imgCache.size > 400) imgCache.clear(); imgCache.set(u.href, d); return d;
});
let shotWatch = null;
function watchShots(win) {
  const dir = shotDir(); if (!fs.existsSync(dir)) { setTimeout(() => watchShots(win), 5 * 6e4); return; } // Tibia not installed (yet): look again later
  const seen = new Set();
  try {
    shotWatch = fs.watch(dir, (_ev, name) => {
      if (!name || !/\.png$/i.test(name) || seen.has(name)) return;
      seen.add(name);
      if (!/_Hotkey\.png$/i.test(name)) { // level-ups, deaths, boss kills…: tell the app; boss kills get read for the boss's name
        const meta = shotMeta(name, Date.now());
        win.webContents.send('shot:event', meta);
        if (/boss/i.test(meta.type)) /* the type (BossDefeated), not the whole name: a character called "Bossy" would match that */ setTimeout(async () => { const f = path.join(dir, name); try { win.webContents.send('shot:boss', { ...meta, ...(await ocrFile(f)) }); } catch {} }, 900);
        return;
      }
      setTimeout(async () => {
        const f = path.join(dir, name); if (!fs.existsSync(f)) return;
        win.webContents.send('shot:start', name);
        try { win.webContents.send('shot:read', await ocrFile(f)); } catch (e) { win.webContents.send('shot:error', { file: name, msg: String(e.message || e) }); }
      }, 900);
    });
  } catch {}
}
const shotMeta = (n, t) => { const m = n.match(/^(\d{4})-(\d{2})-(\d{2})_(\d{2})(\d{2})(\d{2})\d*_(.+)_([A-Za-z]+)\.png$/i); return m ? { file: n, char: m[7], type: m[8], t: new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime() } : { file: n, char: '', type: '', t }; };
ipcMain.handle('shot:list', () => { const d = shotDir(); if (!fs.existsSync(d)) return []; return fs.readdirSync(d).filter(n => /\.png$/i.test(n)).map(n => shotMeta(n, 0)).filter(x => x.type); });
/* clipboard: Tibia's analysers ("Copy to Clipboard") get picked up without pasting */
function watchClip(win) {
  let last = clipboard.readText();
  setInterval(() => { let t = ''; try { t = clipboard.readText(); } catch { return; } if (t === last) return; last = t;
    if (/^\s*Session data:/m.test(t) && /^\s*Session:/m.test(t) && /Balance:/i.test(t)) win.webContents.send('clip:analyser', t); }, 1500);
}
/* start with Windows (the portable build points at the real exe, not its temp unpack folder) */
const exePath = () => process.env.PORTABLE_EXECUTABLE_FILE || process.execPath;
function autoStart(on) {
  if (on != null) app.setLoginItemSettings({ openAtLogin: !!on, path: exePath(), args: ['--hidden'] });
  return app.getLoginItemSettings({ path: exePath(), args: ['--hidden'] }).openAtLogin;
}
ipcMain.handle('app:autostart', (_e, on) => autoStart(on));
ipcMain.handle('app:version', () => app.getVersion());
/* backup: every saved setting/timer/hunt to one JSON file and back */
ipcMain.handle('data:export', async (_e, json) => {
  const r = await dialog.showSaveDialog({ title: 'Save The Hunt App backup', defaultPath: `the-hunt-app-backup-${new Date().toISOString().slice(0, 10)}.json`, filters: [{ name: 'Backup', extensions: ['json'] }] });
  if (r.canceled || !r.filePath) return false; fs.writeFileSync(r.filePath, String(json)); return r.filePath;
});
ipcMain.handle('data:import', async () => {
  const r = await dialog.showOpenDialog({ title: 'Open a backup from The Hunt App', properties: ['openFile'], filters: [{ name: 'Backup', extensions: ['json'] }] });
  if (r.canceled || !r.filePaths[0]) return null; const st = fs.statSync(r.filePaths[0]); if (st.size > 50 << 20) throw new Error('File too big'); return fs.readFileSync(r.filePaths[0], 'utf8');
});
/* weapon proficiency trees, straight from the installed client (bundled copy as fallback) */
ipcMain.handle('prof:data', () => {
  try { const d = path.join(process.env.LOCALAPPDATA || '', 'Tibia', 'packages', 'Tibia', 'assets'); const f = fs.readdirSync(d).filter(n => /^proficiencies-.*\.json$/.test(n)).map(n => ({ n, t: fs.statSync(path.join(d, n)).mtimeMs })).sort((a, b) => b.t - a.t)[0];
    if (f) return { src: 'client', data: JSON.parse(fs.readFileSync(path.join(d, f.n), 'utf8')) }; } catch {}
  return { src: 'bundled', data: JSON.parse(fs.readFileSync(path.join(__dirname, 'app', 'prof-data.json'), 'utf8')) };
});
ipcMain.handle('shot:ocr', async (_e, name) => { // read one of Tibia's own screenshots (level from LevelUp shots)
  const n = String(name); if (!/^[\w .'-]+\.png$/i.test(n) || n !== path.basename(n)) throw new Error('Bad file name');
  const f = path.join(shotDir(), n); if (!fs.existsSync(f)) throw new Error('Screenshot not found');
  const r = await ocrFile(f); return { file: r.file, lines: r.lines };
});
ipcMain.handle('shot:info', () => { const d = shotDir(); return { dir: d, ok: fs.existsSync(d), watching: !!shotWatch }; });
ipcMain.handle('shot:latest', async () => {
  const d = shotDir(); if (!fs.existsSync(d)) throw new Error('Tibia screenshots folder not found');
  const f = fs.readdirSync(d).filter(n => /_Hotkey\.png$/i.test(n)).map(n => ({ n, t: fs.statSync(path.join(d, n)).mtimeMs })).sort((a, b) => b.t - a.t)[0];
  if (!f) throw new Error('No hotkey screenshots yet');
  return ocrFile(path.join(d, f.n));
});
ipcMain.handle('wiki:paths', (_e, names) => Object.fromEntries((Array.isArray(names) ? names : []).slice(0, 600).map(n => [String(n), wikiSprite(String(n))])));
ipcMain.handle('win:focus', () => { const w = BrowserWindow.getAllWindows()[0]; if (w) { if (w.isMinimized()) w.restore(); w.show(); w.focus(); } });
/* system tray: closing the window hides it so timers and alerts keep running */
function makeTray(win, save) {
  const img = nativeImage.createFromPath(path.join(__dirname, 'build', 'icon.png')).resize({ width: 16, height: 16 });
  tray = new Tray(img); tray.setToolTip('The Hunt App');
  const open = () => { if (win.isMinimized()) win.restore(); win.show(); win.focus(); };
  const go = id => () => { open(); win.webContents.send('app:nav', id); };
  const menu = () => Menu.buildFromTemplate([
    { label: 'Open The Hunt App', click: open },
    ...(trayInfo.boost.length ? [{ type: 'separator' }, ...trayInfo.boost.map(b => ({ label: String(b.label).slice(0, 80), click: go(b.tool === 'boss' ? 'boss' : 'boosthunt') }))] : []),
    ...(trayInfo.soon.length ? [{ type: 'separator' }, { label: 'Boss timers', enabled: false }, ...trayInfo.soon.map(b => ({ label: '   ' + String(b).slice(0, 80), click: go('boss') }))] : []),
    { type: 'separator' },
    { label: 'Home', click: go('home') },
    { label: 'Loot split (paste analyser)', click: go('split') },
    { label: 'Search everything…  Ctrl+K', click: () => { open(); win.webContents.send('app:cmd', 'palette'); } },
    { label: 'Compact overlay', type: 'checkbox', checked: !!compact, click: m => { if (m.checked) open(); setCompact(win, m.checked, save); } },
    { type: 'separator' },
    { label: 'Keep on top of Tibia', type: 'checkbox', checked: win.isAlwaysOnTop(), click: m => { win.setAlwaysOnTop(m.checked); save(); } },
    { label: 'Close button hides to tray', type: 'checkbox', checked: prefs.tray, click: m => { prefs.tray = m.checked; save(); } },
    { label: 'Start with Windows (in the tray)', type: 'checkbox', checked: autoStart(), click: m => autoStart(m.checked) },
    { type: 'separator' },
    { label: 'Quit', click: () => { quitting = true; app.quit(); } }
  ]);
  tray.on('click', open); tray.setToolTip(trayInfo.tip || 'The Hunt App');
  tray.on('right-click', () => tray.popUpContextMenu(menu()));
  app.on('second-instance', open);
}
app.setAppUserModelId(app.isPackaged ? 'com.huntdosmininu.app' : 'com.huntdosmininu.dev'); // dev runs (electron.exe) must not claim the real app's identity
/* Windows names a notification's sender from the Start Menu shortcut carrying this app ID; without one it says "Electron".
   The installer makes that shortcut; the portable exe keeps its own pointed at itself (its file name changes each version). */
function portableShortcut() {
  const exe = process.env.PORTABLE_EXECUTABLE_FILE; if (!exe || process.platform !== 'win32') return;
  const lnk = path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'The Hunt App.lnk'), old = path.join(path.dirname(lnk), 'Hunt dos Mininu.lnk');
  try {
    if (fs.existsSync(old) && shell.readShortcutLink(old).appUserModelId === 'com.huntdosmininu.app') fs.unlinkSync(old); // the pre-1.7.0 name
    if (fs.existsSync(lnk)) { const cur = shell.readShortcutLink(lnk); if (cur.target === exe && cur.appUserModelId === 'com.huntdosmininu.app') return; const t = cur.target || ''; if (t && fs.existsSync(t) && !/Portable/i.test(t) && !t.startsWith(app.getPath('temp'))) return; } // leave an installed copy's shortcut alone
    shell.writeShortcutLink(lnk, fs.existsSync(lnk) ? 'replace' : 'create', { target: exe, appUserModelId: 'com.huntdosmininu.app', icon: exe, iconIndex: 0, description: 'The Hunt App: Tibia toolkit' });
  } catch (e) { logErr('shortcut', e); }
}
function taskbarPin() {
  const exe = process.env.PORTABLE_EXECUTABLE_FILE; if (!exe || process.platform !== 'win32') return;
  /* a taskbar pin made before 1.14.1 points at an unpacked Temp copy or an older portable: move it to this one */
  try {
    const pin = path.join(app.getPath('appData'), 'Microsoft', 'Internet Explorer', 'Quick Launch', 'User Pinned', 'TaskBar', 'The Hunt App.lnk');
    if (fs.existsSync(pin)) { const cur = shell.readShortcutLink(pin), t = cur.target || '';
      if (t !== exe && (t.toLowerCase().startsWith(app.getPath('temp').toLowerCase()) || /Portable/i.test(t))) shell.writeShortcutLink(pin, 'replace', { target: exe, args: '', appUserModelId: 'com.huntdosmininu.app', icon: exe, iconIndex: 0, description: 'The Hunt App: Tibia toolkit' }); }
  } catch (e) { logErr('taskbar pin', e); }
}
/* the portable unpacks itself to a random Temp folder and deletes it on a normal quit; a kill or crash leaves ~350 MB behind each time, so clear old copies of this app */
function tempSweep(dir = app.getPath('temp'), self = path.dirname(process.execPath), minAge = 10 * 60e3) {
  const ofs = require('original-fs'), ours = d => {
    if (['The Hunt App.exe', 'Hunt dos Mininu.exe'].some(n => fs.existsSync(path.join(d, n)))) return true;
    try { return JSON.parse(fs.readFileSync(path.join(d, 'resources', 'app.asar', 'package.json'), 'utf8')).name === 'hunt-dos-mininu'; } catch { return false; } // a half-finished unpack with no exe yet
  };
  let n = 0;
  try {
    for (const e of ofs.readdirSync(dir, { withFileTypes: true })) {
      if (!e.isDirectory() || !/^[0-9A-Za-z]{27}$/.test(e.name)) continue;
      const d = path.join(dir, e.name); if (d.toLowerCase() === self.toLowerCase()) continue;
      try { if (Date.now() - ofs.statSync(d).mtimeMs < minAge || !ours(d)) continue; ofs.rmSync(d, { recursive: true, force: true }); n++; } catch (err) { logErr('temp sweep', err); }
    }
  } catch (err) { logErr('temp sweep', err); }
  return n;
}
/* Windows 10/11 also read a notification's sender name and header icon from this per-user registration of the app ID */
function toastIdentity() {
  if (process.platform !== 'win32' || !app.isPackaged) return;
  try {
    const ico = path.join(app.getPath('userData'), 'app-icon.png'); fs.writeFileSync(ico, fs.readFileSync(path.join(__dirname, 'build', 'icon.png')));
    const key = 'HKCU\\Software\\Classes\\AppUserModelId\\com.huntdosmininu.app';
    [['DisplayName', 'The Hunt App'], ['IconUri', ico]].forEach(([v, d]) => execFile('reg', ['add', key, '/v', v, '/t', 'REG_SZ', '/d', d, '/f'], { windowsHide: true }, e => { if (e) logErr('toast id', e); }));
  } catch (e) { logErr('toast id', e); }
}
/* start-with-Windows points at one exe; a new portable version has a new file name, so move the entry along */
function autoStartFollow() {
  if (process.platform !== 'win32' || !process.env.PORTABLE_EXECUTABLE_FILE) return;
  execFile('reg', ['query', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run', '/v', 'com.huntdosmininu.app'], { windowsHide: true }, (e, out) => {
    const m = !e && String(out).match(/REG_SZ\s+"([^"]+)"/); if (m && m[1] !== exePath() && /Portable/i.test(m[1])) autoStart(true);
  });
}
/* ---------- auto-update from the GitHub releases (packaged Windows builds only) ----------
   Checks on start and every 6 hours, downloads the matching build (portable or installer) in the background,
   checks its size and SHA-256 against GitHub's, then installs when the app quits, at once if the window is hidden in the tray,
   or when "Restart now" is clicked. */
const UPD_REPO = 'renancamilo1212/the-hunt-app', UPD_UA = 'HuntDosMininu/1.0 (desktop app)';
let upd = { state: 'idle', cur: app.getVersion() }, updTimer = null;
const vNum = v => String(v).replace(/^v/, '').split('.').map(n => parseInt(n, 10) || 0);
const vNewer = (a, b) => { a = vNum(a); b = vNum(b); for (let i = 0; i < 3; i++) if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) > (b[i] || 0); return false; };
const updSet = o => { upd = { cur: app.getVersion(), ...o }; BrowserWindow.getAllWindows().forEach(w => { try { w.webContents.send('upd:state', updPublic()); } catch {} }); };
const updPublic = () => ({ state: upd.state, cur: upd.cur, v: upd.v, pct: upd.pct, msg: upd.msg, at: upd.at, auto: app.isPackaged && process.platform === 'win32' });
const isPortable = () => !!process.env.PORTABLE_EXECUTABLE_FILE;
// installed "for all users" (Program Files): the installer needs a UAC prompt, so never run it behind the user's back
const needsAdmin = () => !isPortable() && !process.execPath.toLowerCase().startsWith(String(process.env.LOCALAPPDATA || '\0').toLowerCase());
async function updCheck() {
  if (!app.isPackaged || process.platform !== 'win32') return updPublic();
  if (['checking', 'downloading', 'ready', 'installing'].includes(upd.state)) return updPublic();
  updSet({ state: 'checking' });
  try {
    const r = await net.fetch(`https://api.github.com/repos/${UPD_REPO}/releases/latest`, { headers: { 'User-Agent': UPD_UA, Accept: 'application/vnd.github+json' } });
    if (!r.ok) throw new Error('GitHub said HTTP ' + r.status);
    const j = await r.json(), v = String(j.tag_name || '').replace(/^v/, '');
    if (!/^\d+\.\d+\.\d+$/.test(v)) throw new Error('odd release tag ' + j.tag_name);
    if (!vNewer(v, app.getVersion())) { updSet({ state: 'latest', at: Date.now() }); return updPublic(); }
    const want = isPortable() ? `TheHuntApp-Portable-${v}.exe` : `TheHuntApp-Setup-${v}.exe`, a = (j.assets || []).find(x => x.name === want);
    if (!a) throw new Error(`v${v} has no ${want} yet (still building?)`);
    const u = new URL(a.browser_download_url);
    if (u.protocol !== 'https:' || u.hostname !== 'github.com' || !u.pathname.startsWith(`/${UPD_REPO}/releases/download/`)) throw new Error('unexpected download address');
    const dir = path.join(app.getPath('userData'), 'update'), file = path.join(dir, want), sha = String(a.digest || '').replace(/^sha256:/, '').toLowerCase();
    if (!/^[0-9a-f]{64}$/.test(sha)) throw new Error(`GitHub gave no SHA-256 for ${want}, not installing it unchecked`);
    fs.mkdirSync(dir, { recursive: true });
    const hashOf = f => new Promise((res, rej) => { const h = crypto.createHash('sha256'); fs.createReadStream(f).on('data', d => h.update(d)).on('end', () => res(h.digest('hex'))).on('error', rej); });
    const good = async f => fs.existsSync(f) && fs.statSync(f).size === a.size && await hashOf(f) === sha;
    if (!(await good(file))) {
      updSet({ state: 'downloading', v, pct: 0 });
      const d = await net.fetch(u.href, { headers: { 'User-Agent': UPD_UA } });
      if (!d.ok || !d.body) throw new Error('download failed: HTTP ' + d.status);
      const tmp = file + '.part', out = fs.createWriteStream(tmp), rd = d.body.getReader(); let got = 0, last = -1;
      try {
        for (;;) { const { done, value } = await rd.read(); if (done) break; got += value.length;
          if (!out.write(Buffer.from(value))) await new Promise(res => out.once('drain', res));
          const p = Math.floor(got * 100 / (a.size || 1)); if (p !== last) { last = p; updSet({ state: 'downloading', v, pct: p }); } }
      } finally { await new Promise(res => out.end(res)); }
      fs.renameSync(tmp, file);
      if (!(await good(file))) { try { fs.unlinkSync(file); } catch {} throw new Error('the download did not match GitHub\'s size/checksum'); }
    }
    fs.readdirSync(dir).filter(n => n !== want).forEach(n => { try { fs.unlinkSync(path.join(dir, n)); } catch {} }); // older downloads
    upd.file = file; updSet({ state: 'ready', v }); upd.file = file;
    const w = BrowserWindow.getAllWindows()[0];
    if ((!w || !w.isVisible()) && !needsAdmin()) return updInstall(true); // nobody looking: just do it, and come back in the tray
    if (Notification.isSupported()) { const n = new Notification({ title: `The Hunt App ${v} is ready`, body: 'It installs when you quit the app. Click to restart now.', icon: path.join(__dirname, 'build', 'icon.png') }); n.on('click', () => updInstall()); n.show(); }
  } catch (e) { logErr('update', e); updSet({ state: 'error', msg: String(e && e.message || e).slice(0, 200), at: Date.now() }); }
  return updPublic();
}
function updLaunch(hidden) { // start the installer / swap the portable exe once this process has gone; hidden: restart in the tray
  const file = upd.file; if (!file || !fs.existsSync(file)) return false;
  const q = s => "'" + String(s).replace(/'/g, "''") + "'", wait = `Wait-Process -Id ${process.pid} -Timeout 60 -ErrorAction SilentlyContinue; `;
  let ps;
  if (isPortable()) {
    const old = process.env.PORTABLE_EXECUTABLE_FILE, dest = path.join(path.dirname(old), path.basename(file));
    try { if (dest !== old) fs.copyFileSync(file, dest); } catch (e) { logErr('update', e); return false; } // e.g. a read-only folder
    ps = wait + (dest !== old ? `for ($i = 0; $i -lt 30; $i++) { try { Remove-Item -LiteralPath ${q(old)} -Force -ErrorAction Stop; break } catch { Start-Sleep -Milliseconds 700 } }; ` : 'Start-Sleep 2; ') +
      `Start-Process -FilePath ${q(dest)}` + (hidden ? " -ArgumentList '--hidden'" : '');
  } else ps = wait + (hidden // NSIS: silent, same folder; --force-run starts the app afterwards, but can't pass --hidden, so start it ourselves
    ? `Start-Process -FilePath ${q(file)} -ArgumentList '/S' -Wait; Start-Process -FilePath ${q(process.execPath)} -ArgumentList '--hidden'`
    : `Start-Process -FilePath ${q(file)} -ArgumentList '/S','--force-run'`);
  // a helper that outlives this app: Electron kills its own children on quit and a "detached" PowerShell never starts, but one launched via cmd's start does
  try {
    const sc = path.join(path.dirname(file), 'install.ps1'); fs.writeFileSync(sc, '\ufeff' + ps, 'utf8'); // BOM: Windows PowerShell reads it as UTF-8, so accented folder names survive
    spawn('cmd.exe', ['/c', 'start', '""', '/min', 'powershell.exe', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', sc], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
  } catch (e) { logErr('update', e); return false; }
  return true;
}
function updInstall(hidden) {
  if (upd.state !== 'ready') return false;
  if (!updLaunch(hidden === true)) { updSet({ state: 'error', msg: 'Could not start the update. Download it from GitHub instead.' }); return false; }
  upd.state = 'installing'; quitting = true; app.quit(); return true;
}
app.on('before-quit', () => { if (upd.state === 'ready' && updLaunch()) upd.state = 'installing'; }); // quitting with an update waiting: install it
ipcMain.handle('upd:get', () => updPublic());
ipcMain.handle('upd:check', () => updCheck());
ipcMain.handle('upd:install', () => updInstall());
ipcMain.handle('upd:page', () => shell.openExternal(`https://github.com/${UPD_REPO}/releases/latest`));
function updStart() { if (!app.isPackaged || process.platform !== 'win32') return; setTimeout(updCheck, 20e3); updTimer = setInterval(updCheck, 6 * 36e5); }

if (!app.requestSingleInstanceLock()) app.quit();
else app.whenReady().then(() => { portableShortcut(); taskbarPin(); toastIdentity(); autoStartFollow(); createWindow(); updStart(); if (isPortable()) setTimeout(() => tempSweep(), 30e3); });
app.on('before-quit', () => { quitting = true; });
app.on('window-all-closed', () => app.quit());
