const { app, BrowserWindow, ipcMain, clipboard, shell, Menu, net, Tray, nativeImage, Notification, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { execFile } = require('child_process');

const statePath = () => path.join(app.getPath('userData'), 'window.json');
function loadState() { try { return JSON.parse(fs.readFileSync(statePath(), 'utf8')); } catch { return { width: 1280, height: 860 }; } }

let tray = null, quitting = false, prefs = { tray: true, told: false };
function createWindow() {
  const s = loadState(); prefs = { tray: s.tray !== false, told: !!s.told };
  const win = new BrowserWindow({
    width: s.width, height: s.height, x: s.x, y: s.y, minWidth: 420, minHeight: 500,
    title: 'Hunt dos Mininu', backgroundColor: '#262626', autoHideMenuBar: true, show: !process.argv.includes('--hidden'), // started with Windows: straight to the tray
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  Menu.setApplicationMenu(null);
  if (s.max) win.maximize();
  win.setAlwaysOnTop(!!s.pin);
  win.loadFile(path.join(__dirname, 'app', 'index.html'));
  const save = () => { const b = win.getNormalBounds(); fs.writeFileSync(statePath(), JSON.stringify({ ...b, max: win.isMaximized(), pin: win.isAlwaysOnTop(), ...prefs })); };
  win.on('close', e => {
    save();
    if (quitting || !prefs.tray) return;
    e.preventDefault(); win.hide();
    if (!prefs.told) { prefs.told = true; save(); if (Notification.isSupported()) new Notification({ title: 'Hunt dos Mininu is still running', body: 'Timers and alerts keep going. Right-click the tray icon to quit.' }).show(); }
  });
  makeTray(win, save);
  watchShots(win);
  watchClip(win);
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('file:')) { e.preventDefault(); if (/^https?:/.test(url)) shell.openExternal(url); } });
  ipcMain.handle('clip:read', () => clipboard.readText());
  ipcMain.handle('clip:write', (_e, t) => { clipboard.writeText(String(t)); return true; });
  ipcMain.handle('pin:toggle', () => { win.setAlwaysOnTop(!win.isAlwaysOnTop()); return win.isAlwaysOnTop(); });
  ipcMain.handle('pin:get', () => win.isAlwaysOnTop());
}
/* live data: only these hosts, https only, JSON only */
const ALLOW = ['api.tibiadata.com', 'api.tibiamarket.top', 'tibia.fandom.com'];
async function getJson(url) {
  const u = new URL(String(url));
  if (u.protocol !== 'https:' || !ALLOW.includes(u.hostname)) throw new Error('Host not allowed');
  const r = await net.fetch(u.href, { headers: { 'User-Agent': 'HuntDosMininu/1.0 (desktop app)', Accept: 'application/json' } });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
}
ipcMain.handle('net:get', (_e, url) => getJson(url));
/* market item list (2.5 MB upstream), slimmed and cached for 7 days */
const itemsPath = () => path.join(app.getPath('userData'), 'market-items-v4.json');
const crypto = require('crypto');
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
    const script = fs.readFileSync(path.join(__dirname, 'ocr.ps1'), 'utf8');
    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', Buffer.from(script, 'utf16le').toString('base64')],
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
  const r = await net.fetch(u.href, { headers: { 'User-Agent': 'HuntDosMininu/1.0 (desktop app)' } }); if (!r.ok) throw new Error('HTTP ' + r.status);
  const b = Buffer.from(await r.arrayBuffer()); if (b.length > 512 << 10) throw new Error('Image too big');
  const d = `data:${(r.headers.get('content-type') || 'image/gif').split(';')[0]};base64,${b.toString('base64')}`; if (imgCache.size > 400) imgCache.clear(); imgCache.set(u.href, d); return d;
});
let shotWatch = null;
function watchShots(win) {
  const dir = shotDir(); if (!fs.existsSync(dir)) return;
  const seen = new Set();
  try {
    shotWatch = fs.watch(dir, (_ev, name) => {
      if (!name || !/\.png$/i.test(name) || seen.has(name)) return;
      seen.add(name);
      if (!/_Hotkey\.png$/i.test(name)) { // level-ups, deaths, boss kills…: tell the app; boss kills get read for the boss's name
        win.webContents.send('shot:event', shotMeta(name, Date.now()));
        if (/boss/i.test(name)) setTimeout(async () => { const f = path.join(dir, name); try { win.webContents.send('shot:boss', { ...shotMeta(name, Date.now()), ...(await ocrFile(f)) }); } catch {} }, 900);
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
/* backup: every saved setting/timer/hunt to one JSON file and back */
ipcMain.handle('data:export', async (_e, json) => {
  const r = await dialog.showSaveDialog({ title: 'Save Hunt dos Mininu backup', defaultPath: `hunt-dos-mininu-backup-${new Date().toISOString().slice(0, 10)}.json`, filters: [{ name: 'Backup', extensions: ['json'] }] });
  if (r.canceled || !r.filePath) return false; fs.writeFileSync(r.filePath, String(json)); return r.filePath;
});
ipcMain.handle('data:import', async () => {
  const r = await dialog.showOpenDialog({ title: 'Open a Hunt dos Mininu backup', properties: ['openFile'], filters: [{ name: 'Backup', extensions: ['json'] }] });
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
  tray = new Tray(img); tray.setToolTip('Hunt dos Mininu');
  const open = () => { if (win.isMinimized()) win.restore(); win.show(); win.focus(); };
  const menu = () => Menu.buildFromTemplate([
    { label: 'Open Hunt dos Mininu', click: open },
    { label: 'Keep on top of Tibia', type: 'checkbox', checked: win.isAlwaysOnTop(), click: m => { win.setAlwaysOnTop(m.checked); save(); } },
    { label: 'Close button hides to tray', type: 'checkbox', checked: prefs.tray, click: m => { prefs.tray = m.checked; save(); } },
    { label: 'Start with Windows (in the tray)', type: 'checkbox', checked: autoStart(), click: m => autoStart(m.checked) },
    { type: 'separator' },
    { label: 'Quit', click: () => { quitting = true; app.quit(); } }
  ]);
  tray.on('click', open);
  tray.on('right-click', () => tray.popUpContextMenu(menu()));
  app.on('second-instance', open);
}
app.setAppUserModelId('com.huntdosmininu.app');
if (!app.requestSingleInstanceLock()) app.quit();
else app.whenReady().then(createWindow);
app.on('before-quit', () => { quitting = true; });
app.on('window-all-closed', () => app.quit());
